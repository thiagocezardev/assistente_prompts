import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config({ path: [".env.local", ".env"], quiet: true } as any);

const num = (name: string, fallback: number) => {
  const raw = process.env[name];
  const n = raw === undefined || raw === "" ? fallback : Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Variável ${name} inválida: ${raw}`);
  return n;
};
const bool = (name: string, fallback: boolean) => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return ["1", "true", "yes", "sim"].includes(raw.toLowerCase());
};
const list = (name: string) =>
  (process.env[name] || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const isProd = process.env.NODE_ENV === "production";

/** trust proxy: número de saltos (ex.: 1 no Cloud Run/Render/Fly), "false" ou lista de IPs/sub-redes. */
function parseTrustProxy(): boolean | number | string {
  const raw = process.env.TRUST_PROXY;
  if (raw === undefined || raw === "") return isProd ? 1 : false;
  if (raw === "false") return false;
  if (raw === "true") return true; // não recomendado: aceita X-Forwarded-For de qualquer origem
  const n = Number(raw);
  return Number.isInteger(n) ? n : raw;
}

// Em desenvolvimento, gera um segredo aleatório por execução se nenhum for definido.
const sessionSecret =
  process.env.SESSION_SECRET || (isProd ? "" : crypto.randomBytes(32).toString("hex"));
if (sessionSecret.length < 32) {
  console.warn("[Config] SESSION_SECRET ausente ou curto (<32 chars). O painel administrativo ficará desativado.");
}

export const config = {
  isProd,
  port: num("PORT", 3000),
  trustProxy: parseTrustProxy(),

  /** Chave do servidor (opcional). Sem ela, o app funciona só com chave própria do usuário (BYOK). */
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  /** Força todos a usarem a própria chave, mesmo se houver chave do servidor. */
  requireUserKey: bool("REQUIRE_USER_KEY", false),
  /** Permite modelos "Pro" (mais caros) usando a chave do servidor. Com BYOK eles sempre ficam liberados. */
  allowProOnServerKey: bool("ALLOW_PRO_ON_SERVER_KEY", false),

  limits: {
    /** Cota diária por IP usando a chave do servidor. */
    dailyPerIp: num("DAILY_LIMIT_PER_IP", 30),
    /** Rajada por minuto por IP (chave do servidor). */
    perMinuteServerKey: num("PER_MINUTE_LIMIT", 6),
    /** Rajada por minuto por IP com chave própria (proteção anti-abuso do seu servidor). */
    perMinuteUserKey: num("PER_MINUTE_LIMIT_BYOK", 30),
    /** Teto global diário de chamadas pagas pela sua chave (todas as pessoas somadas). 0 = sem teto. */
    globalDaily: num("GLOBAL_DAILY_LIMIT", 1000),
    maxPromptChars: num("MAX_PROMPT_CHARS", 6000),
    maxSandboxChars: num("MAX_SANDBOX_CHARS", 16000),
    maxOutputTokens: num("MAX_OUTPUT_TOKENS", 4096),
    requestTimeoutMs: num("AI_TIMEOUT_MS", 60000),
  },

  cache: {
    patternThreshold: num("PATTERN_THRESHOLD", 2),
    ttlSeconds: num("CACHE_TTL", 86400),
  },

  admin: {
    user: process.env.ADMIN_USER || "",
    pass: process.env.ADMIN_PASS || "",
    /** E-mails do Supabase Auth autorizados como admin. Sem lista, login via Supabase fica desativado. */
    emails: list("ADMIN_EMAILS"),
    sessionSecret,
    sessionTtlSeconds: num("ADMIN_SESSION_TTL", 8 * 3600),
  },

  privacy: {
    /** Grava prompts para o painel analítico. */
    collectSubmissions: bool("COLLECT_SUBMISSIONS", true),
    /** Sal para anonimizar IPs (LGPD). Se vazio, deriva do SESSION_SECRET. */
    ipHashSalt: process.env.IP_HASH_SALT || sessionSecret || "prompt-assistant-dev-salt",
  },

  redis: {
    url: process.env.UPSTASH_REDIS_REST_URL || "",
    token: process.env.UPSTASH_REDIS_REST_TOKEN || "",
  },
  supabase: {
    url: process.env.SUPABASE_URL || "",
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    anonKey: process.env.SUPABASE_ANON_KEY || "",
  },
} as const;

export const adminEnabled = () =>
  config.admin.sessionSecret.length >= 32 &&
  Boolean(
    (config.admin.user && config.admin.pass.length >= 12) ||
      (config.supabase.url && config.supabase.anonKey && config.admin.emails.length > 0),
  );
