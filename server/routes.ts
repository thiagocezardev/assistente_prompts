import { Router, type Request, type Response } from "express";
import { ZodError } from "zod";
import { config, adminEnabled } from "./config.js";
import { MODELS, type ModelId } from "./models.js";
import { enrichSchema, testSchema, loginSchema, userKeySchema } from "./schemas.js";
import { SYSTEM_INSTRUCTION, buildEnrichPrompt } from "./prompts.js";
import { generate, validateUserKey, AiError } from "./gemini.js";
import {
  anonymizeIp, cacheKeyFor, checkLimits, checkLoginAttempts, getCached, setCached,
  getDailyUsage, getSubmissions, recordSubmission, storageBackend, getRedis, getSupabase, type LimitResult,
} from "./storage.js";
import { authenticate, clearSessionCookie, currentAdmin, requireAdmin, setSessionCookie } from "./auth.js";

export const api = Router();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
/** IP real do cliente. Depende de app.set("trust proxy") estar correto: X-Forwarded-For não é lido manualmente. */
const clientId = (req: Request) => anonymizeIp(req.ip || req.socket.remoteAddress || "unknown");

/** Lê a chave do usuário do cabeçalho. Retorna null quando ausente. */
function readUserKey(req: Request): string | null {
  const raw = req.get("x-gemini-key");
  if (!raw) return null;
  const parsed = userKeySchema.safeParse(raw);
  if (!parsed.success) throw new AiError(400, "Formato de chave do Gemini inválido.", "BAD_USER_KEY_FORMAT");
  return parsed.data;
}

function resolveAccess(req: Request, model: ModelId): { userKey: string | null } {
  const userKey = readUserKey(req);
  if (!userKey) {
    if (config.requireUserKey || !config.geminiApiKey) {
      throw new AiError(401, "Informe a sua chave do Gemini para usar o assistente.", "USER_KEY_REQUIRED");
    }
    if (MODELS[model].tier === "pro" && !config.allowProOnServerKey) {
      throw new AiError(403, "Modelos Pro estão disponíveis apenas com a sua própria chave do Gemini.", "PRO_REQUIRES_USER_KEY");
    }
  }
  return { userKey };
}

function applyLimitHeaders(res: Response, limit: LimitResult) {
  if (limit.dailyLimit !== undefined) {
    res.setHeader("X-RateLimit-Limit", limit.dailyLimit);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, limit.dailyRemaining ?? 0));
  }
}

function rejectLimit(res: Response, limit: LimitResult) {
  applyLimitHeaders(res, limit);
  if (limit.retryAfterSeconds) res.setHeader("Retry-After", limit.retryAfterSeconds);
  const messages = {
    minute: "Muitas requisições em sequência. Aguarde alguns segundos e tente novamente.",
    daily: `Você atingiu o limite diário gratuito (${limit.dailyLimit} usos). Use a sua própria chave do Gemini para continuar sem limites.`,
    global: "A cota gratuita de hoje se esgotou. Use a sua própria chave do Gemini para continuar.",
  } as const;
  return res.status(429).json({ error: messages[limit.reason!], code: `LIMIT_${limit.reason!.toUpperCase()}` });
}

function handleError(res: Response, err: unknown, context: string) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path.join(".") || "dados";
    const message = issue?.code === "invalid_enum_value" || issue?.code === "invalid_type" ? `Valor inválido para "${field}".` : issue?.message || "Dados inválidos.";
    return res.status(400).json({ error: message, code: "VALIDATION" });
  }
  if (err instanceof AiError) return res.status(err.status).json({ error: err.publicMessage, code: err.code });
  console.error(`[${context}]`, err);
  return res.status(500).json({ error: "Erro interno do servidor.", code: "INTERNAL" });
}

// ---------------------------------------------------------------------------
// Público
// ---------------------------------------------------------------------------
api.get("/health", (_req, res) => res.json({ ok: true }));

/** O frontend usa para saber se há cota gratuita ou se a chave própria é obrigatória. */
api.get("/config", async (req, res) => {
  const serverKeyAvailable = Boolean(config.geminiApiKey) && !config.requireUserKey;
  const used = serverKeyAvailable ? await getDailyUsage(clientId(req)) : 0;
  res.setHeader("Cache-Control", "no-store");
  res.json({
    serverKeyAvailable,
    allowProOnServerKey: config.allowProOnServerKey,
    dailyLimit: config.limits.dailyPerIp,
    dailyRemaining: Math.max(0, config.limits.dailyPerIp - used),
    maxPromptChars: config.limits.maxPromptChars,
    maxSandboxChars: config.limits.maxSandboxChars,
    collectsSubmissions: config.privacy.collectSubmissions,
  });
});

api.post("/key/validate", async (req, res) => {
  try {
    const limit = await checkLimits(clientId(req), false);
    if (!limit.allowed) return rejectLimit(res, limit);
    const key = readUserKey(req);
    if (!key) return res.status(400).json({ error: "Envie a chave no cabeçalho X-Gemini-Key.", code: "NO_KEY" });
    await validateUserKey(key);
    res.json({ valid: true });
  } catch (err) {
    handleError(res, err, "key/validate");
  }
});

api.post("/enrich", async (req, res) => {
  let limit: LimitResult | null = null;
  try {
    const input = enrichSchema.parse(req.body);
    const { userKey } = resolveAccess(req, input.model);
    const ip = clientId(req);

    limit = await checkLimits(ip, !userKey);
    if (!limit.allowed) return rejectLimit(res, limit);

    const { prompt, model, ...opts } = input;
    const cacheKey = cacheKeyFor(prompt, { ...opts, model });
    const cache = await getCached(cacheKey);

    if (cache.hit) {
      await limit.refund(); // resposta do cache não custa nada: não consome a cota
      applyLimitHeaders(res, { ...limit, dailyRemaining: (limit.dailyRemaining ?? 0) + 1 });
      void recordSubmission({ ip, originalPrompt: prompt, ...cache.hit, options: { ...opts, model, modelUsed: "cache" }, wasCached: true, cachedPattern: true, byok: Boolean(userKey) });
      return res.json({ ...cache.hit, cached: true, cachedPattern: true, modelUsed: "cache" });
    }

    const { text, modelUsed } = await generate({ userKey, model, contents: buildEnrichPrompt(input), systemInstruction: SYSTEM_INSTRUCTION, json: true });

    let data: { enrichedPrompt: string; explanation: string };
    try {
      const parsed = JSON.parse(text.trim());
      data = { enrichedPrompt: String(parsed.enrichedPrompt || ""), explanation: String(parsed.explanation || "") };
      if (!data.enrichedPrompt) throw new Error("vazio");
    } catch {
      throw new AiError(502, "O modelo retornou uma resposta em formato inesperado. Tente novamente.", "BAD_MODEL_OUTPUT");
    }

    if (cache.frequent) void setCached(cacheKey, data);
    void recordSubmission({ ip, originalPrompt: prompt, ...data, options: { ...opts, model, modelUsed }, wasCached: false, cachedPattern: cache.frequent, byok: Boolean(userKey) });

    applyLimitHeaders(res, limit);
    res.json({ ...data, cached: false, cachedPattern: cache.frequent, modelUsed });
  } catch (err) {
    // Se a IA falhou, devolve a cota ao usuário.
    if (limit?.allowed && err instanceof AiError) await limit.refund();
    handleError(res, err, "enrich");
  }
});

api.post("/test-prompt", async (req, res) => {
  let limit: LimitResult | null = null;
  try {
    const { prompt, model } = testSchema.parse(req.body);
    const { userKey } = resolveAccess(req, model);
    limit = await checkLimits(clientId(req), !userKey);
    if (!limit.allowed) return rejectLimit(res, limit);

    const { text, modelUsed } = await generate({ userKey, model, contents: prompt });
    applyLimitHeaders(res, limit);
    res.json({ output: text, modelUsed });
  } catch (err) {
    if (limit?.allowed && err instanceof AiError) await limit.refund();
    handleError(res, err, "test-prompt");
  }
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
api.post("/admin/login", async (req, res) => {
  try {
    if (!adminEnabled()) {
      return res.status(503).json({ error: "Painel administrativo desativado: configure SESSION_SECRET e as credenciais de admin no servidor.", code: "ADMIN_DISABLED" });
    }
    if (!(await checkLoginAttempts(clientId(req)))) {
      return res.status(429).json({ error: "Muitas tentativas de login. Aguarde 15 minutos.", code: "LOGIN_LIMIT" });
    }
    const { username, password } = loginSchema.parse(req.body);
    const sub = await authenticate(username, password);
    if (!sub) return res.status(401).json({ error: "Credenciais incorretas.", code: "BAD_CREDENTIALS" });
    setSessionCookie(res, sub);
    res.json({ success: true, user: sub });
  } catch (err) {
    handleError(res, err, "admin/login");
  }
});

api.post("/admin/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

api.get("/admin/me", (req, res) => {
  const user = currentAdmin(req);
  res.setHeader("Cache-Control", "no-store");
  res.json({ enabled: adminEnabled(), authenticated: Boolean(user), user });
});

api.get("/admin/submissions", requireAdmin, async (_req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json(await getSubmissions());
  } catch (err) {
    handleError(res, err, "admin/submissions");
  }
});

api.get("/admin/stats", requireAdmin, async (_req, res) => {
  try {
    const submissions = await getSubmissions();
    const count = (pick: (s: (typeof submissions)[number]) => string) =>
      submissions.reduce<Record<string, number>>((acc, s) => {
        const k = pick(s);
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {});

    const daily = new Map<string, { count: number; cached: number }>();
    for (const s of submissions) {
      const d = s.timestamp?.slice(0, 10);
      if (!d) continue;
      const e = daily.get(d) ?? { count: 0, cached: 0 };
      e.count++;
      if (s.wasCached) e.cached++;
      daily.set(d, e);
    }

    const total = submissions.length;
    const cacheHits = submissions.filter((s) => s.wasCached).length;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      totalSubmissions: total,
      cacheHits,
      cacheHitRate: total ? Number(((cacheHits / total) * 100).toFixed(1)) : 0,
      frequentPatternsCount: submissions.filter((s) => s.cachedPattern).length,
      byokCount: submissions.filter((s) => s.byok).length,
      uniqueIPs: new Set(submissions.map((s) => s.ip)).size,
      personaCounts: count((s) => String(s.options?.persona || "expert")),
      toneCounts: count((s) => String(s.options?.tone || "analytical")),
      formatCounts: count((s) => String(s.options?.format || "markdown")),
      dailyActivity: [...daily].map(([date, d]) => ({ date, ...d })).sort((a, b) => a.date.localeCompare(b.date)),
      isUpstashConfigured: Boolean(getRedis()),
      isSupabaseConfigured: Boolean(getSupabase()),
      storageBackend: storageBackend(),
      rateLimitConfigured: config.limits.dailyPerIp,
      globalDailyLimit: config.limits.globalDaily,
    });
  } catch (err) {
    handleError(res, err, "admin/stats");
  }
});

api.use((_req, res) => res.status(404).json({ error: "Rota não encontrada.", code: "NOT_FOUND" }));
