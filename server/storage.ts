import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import crypto from "crypto";
import { Redis } from "@upstash/redis";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "./config.js";

// ---------------------------------------------------------------------------
// Clientes (lazy)
// ---------------------------------------------------------------------------
let redis: Redis | null | undefined;
export function getRedis(): Redis | null {
  if (redis === undefined) {
    redis = config.redis.url && config.redis.token ? new Redis({ url: config.redis.url, token: config.redis.token }) : null;
    console.log(redis ? "[Redis] Upstash configurado." : "[Redis] Não configurado: usando memória local.");
  }
  return redis;
}

let supabase: SupabaseClient | null | undefined;
/** Cliente com service role: só no servidor, nunca exposto ao navegador. */
export function getSupabase(): SupabaseClient | null {
  if (supabase === undefined) {
    supabase =
      config.supabase.url && config.supabase.serviceKey
        ? createClient(config.supabase.url, config.supabase.serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
  }
  return supabase;
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const today = () => new Date().toISOString().slice(0, 10);

/** Anonimiza o IP (LGPD): HMAC com sal secreto, truncado. Não é reversível. */
export function anonymizeIp(ip: string): string {
  return "anon-" + crypto.createHmac("sha256", config.privacy.ipHashSalt).update(ip).digest("hex").slice(0, 12);
}

export function normalizePrompt(prompt: string): string {
  return prompt
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Chave de cache: prompt normalizado + TODAS as opções que alteram a resposta. */
export function cacheKeyFor(prompt: string, options: Record<string, unknown>): string {
  const payload = JSON.stringify([normalizePrompt(prompt), Object.entries(options).sort(([a], [b]) => a.localeCompare(b))]);
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

// ---------------------------------------------------------------------------
// Memória local (fallback) com limpeza periódica, para não crescer sem limite
// ---------------------------------------------------------------------------
type Counter = { count: number; expiresAt: number };
const memCounters = new Map<string, Counter>();
const memCache = new Map<string, { value: string; expiresAt: number }>();
const MAX_MEM_ENTRIES = 50_000;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of memCounters) if (v.expiresAt <= now) memCounters.delete(k);
  for (const [k, v] of memCache) if (v.expiresAt <= now) memCache.delete(k);
}, 60_000).unref();

function memIncr(key: string, ttlSeconds: number): number {
  const now = Date.now();
  const entry = memCounters.get(key);
  if (entry && entry.expiresAt > now) {
    entry.count += 1;
    return entry.count;
  }
  if (memCounters.size >= MAX_MEM_ENTRIES) memCounters.delete(memCounters.keys().next().value!);
  memCounters.set(key, { count: 1, expiresAt: now + ttlSeconds * 1000 });
  return 1;
}

function memDecr(key: string) {
  const entry = memCounters.get(key);
  if (entry && entry.count > 0) entry.count -= 1;
}

/** Incremento atômico com expiração (uma única ida ao Redis via pipeline). */
async function incr(key: string, ttlSeconds: number): Promise<number> {
  const r = getRedis();
  if (r) {
    try {
      const p = r.pipeline();
      p.incr(key);
      p.expire(key, ttlSeconds, "NX");
      const [count] = (await p.exec()) as [number, number];
      return count;
    } catch (e) {
      console.error("[Redis] Falha no contador, usando memória:", (e as Error).message);
    }
  }
  return memIncr(key, ttlSeconds);
}

async function decr(key: string) {
  const r = getRedis();
  if (r) {
    try {
      await r.decr(key);
      return;
    } catch {
      /* cai para memória */
    }
  }
  memDecr(key);
}

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------
export type LimitResult = {
  allowed: boolean;
  reason?: "minute" | "daily" | "global";
  dailyLimit?: number;
  dailyRemaining?: number;
  retryAfterSeconds?: number;
  /** Desfaz a contagem (ex.: resposta veio do cache ou a IA falhou). */
  refund: () => Promise<void>;
};

const noop = async () => {};

/**
 * Aplica limites em camadas:
 * 1) rajada por minuto (sempre, inclusive BYOK, para proteger o servidor);
 * 2) cota diária por IP e 3) teto global diário, só quando a chave do servidor paga a conta.
 */
export async function checkLimits(ipId: string, usingServerKey: boolean): Promise<LimitResult> {
  const minuteBucket = Math.floor(Date.now() / 60_000);
  const minuteLimit = usingServerKey ? config.limits.perMinuteServerKey : config.limits.perMinuteUserKey;
  const minuteKey = `rl:m:${ipId}:${minuteBucket}`;
  const minuteCount = await incr(minuteKey, 70);
  if (minuteLimit > 0 && minuteCount > minuteLimit) {
    return { allowed: false, reason: "minute", retryAfterSeconds: 60 - (Math.floor(Date.now() / 1000) % 60), refund: noop };
  }
  if (!usingServerKey) return { allowed: true, refund: noop };

  const day = today();
  const dailyKey = `rl:d:${ipId}:${day}`;
  const dailyCount = await incr(dailyKey, 90_000);
  const dailyLimit = config.limits.dailyPerIp;
  if (dailyCount > dailyLimit) {
    await decr(dailyKey);
    return { allowed: false, reason: "daily", dailyLimit, dailyRemaining: 0, refund: noop };
  }

  const globalKey = `rl:g:${day}`;
  if (config.limits.globalDaily > 0) {
    const globalCount = await incr(globalKey, 90_000);
    if (globalCount > config.limits.globalDaily) {
      await Promise.all([decr(globalKey), decr(dailyKey)]);
      return { allowed: false, reason: "global", dailyLimit, dailyRemaining: dailyLimit - dailyCount + 1, refund: noop };
    }
  }

  let refunded = false;
  return {
    allowed: true,
    dailyLimit,
    dailyRemaining: Math.max(0, dailyLimit - dailyCount),
    refund: async () => {
      if (refunded) return;
      refunded = true;
      await Promise.all([decr(dailyKey), config.limits.globalDaily > 0 ? decr(globalKey) : noop()]);
    },
  };
}

/** Uso do dia sem incrementar (para exibir no frontend). */
export async function getDailyUsage(ipId: string): Promise<number> {
  const key = `rl:d:${ipId}:${today()}`;
  const r = getRedis();
  if (r) {
    try {
      return Number((await r.get<number>(key)) || 0);
    } catch {
      /* memória */
    }
  }
  const e = memCounters.get(key);
  return e && e.expiresAt > Date.now() ? e.count : 0;
}

/** Login: no máximo N tentativas por IP a cada 15 minutos. */
export async function checkLoginAttempts(ipId: string, max = 5): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 900_000);
  return (await incr(`rl:login:${ipId}:${bucket}`, 960)) <= max;
}

// ---------------------------------------------------------------------------
// Cache de respostas para padrões frequentes
// ---------------------------------------------------------------------------
export type CachedEnrichment = { enrichedPrompt: string; explanation: string };

export async function getCached(key: string): Promise<{ hit: CachedEnrichment | null; frequent: boolean }> {
  const freqCount = await incr(`freq:${key}`, 172_800);
  const frequent = freqCount >= config.cache.patternThreshold;
  const r = getRedis();
  if (r) {
    try {
      const v = await r.get<CachedEnrichment | string>(`cache:${key}`);
      if (v) return { hit: typeof v === "string" ? JSON.parse(v) : v, frequent: true };
      return { hit: null, frequent };
    } catch {
      /* memória */
    }
  }
  const m = memCache.get(key);
  if (m && m.expiresAt > Date.now()) return { hit: JSON.parse(m.value), frequent: true };
  return { hit: null, frequent };
}

export async function setCached(key: string, value: CachedEnrichment) {
  const r = getRedis();
  const json = JSON.stringify(value);
  if (r) {
    try {
      await r.set(`cache:${key}`, json, { ex: config.cache.ttlSeconds });
      return;
    } catch {
      /* memória */
    }
  }
  if (memCache.size >= 2_000) memCache.delete(memCache.keys().next().value!);
  memCache.set(key, { value: json, expiresAt: Date.now() + config.cache.ttlSeconds * 1000 });
}

// ---------------------------------------------------------------------------
// Submissões (painel analítico)
// Um único destino principal: Supabase > Redis > arquivo local. Gravação fora do caminho crítico.
// ---------------------------------------------------------------------------
export type Submission = {
  id: string;
  timestamp: string;
  ip: string; // já anonimizado
  originalPrompt: string;
  enrichedPrompt: string;
  explanation: string;
  options: Record<string, unknown>;
  wasCached: boolean;
  cachedPattern: boolean;
  byok: boolean;
};

const DATA_FILE = path.join(process.cwd(), "data", "submissions.json");
const MAX_LOCAL = 1000;
let local: Submission[] | null = null;
let flushTimer: NodeJS.Timeout | null = null;

function loadLocal(): Submission[] {
  if (local) return local;
  try {
    local = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")) : [];
  } catch (e) {
    console.error("[Storage] Arquivo local corrompido, iniciando vazio:", (e as Error).message);
    local = [];
  }
  return local!;
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(async () => {
    flushTimer = null;
    try {
      await fsp.mkdir(path.dirname(DATA_FILE), { recursive: true });
      const tmp = DATA_FILE + ".tmp";
      await fsp.writeFile(tmp, JSON.stringify(local), { encoding: "utf-8", mode: 0o600 });
      await fsp.rename(tmp, DATA_FILE);
    } catch (e) {
      console.error("[Storage] Falha ao salvar arquivo local:", (e as Error).message);
    }
  }, 2000);
}

export function storageBackend(): "supabase" | "redis" | "local" {
  return getSupabase() ? "supabase" : getRedis() ? "redis" : "local";
}

export async function recordSubmission(data: Omit<Submission, "id" | "timestamp">): Promise<void> {
  if (!config.privacy.collectSubmissions) return;
  const sub: Submission = { id: crypto.randomUUID(), timestamp: new Date().toISOString(), ...data };
  const backend = storageBackend();
  try {
    if (backend === "supabase") {
      const { error } = await getSupabase()!.from("prompt_submissions").insert({
        id: sub.id,
        timestamp: sub.timestamp,
        ip: sub.ip,
        original_prompt: sub.originalPrompt,
        enriched_prompt: sub.enrichedPrompt,
        explanation: sub.explanation,
        options: { ...sub.options, byok: sub.byok },
        was_cached: sub.wasCached,
        cached_pattern: sub.cachedPattern,
      });
      if (error) throw new Error(error.message);
      return;
    }
    if (backend === "redis") {
      const p = getRedis()!.pipeline();
      p.lpush("submissions_list", JSON.stringify(sub));
      p.ltrim("submissions_list", 0, MAX_LOCAL - 1);
      await p.exec();
      return;
    }
  } catch (e) {
    console.error(`[Storage] Falha ao gravar no ${backend}, usando arquivo local:`, (e as Error).message);
  }
  const list = loadLocal();
  list.unshift(sub);
  if (list.length > MAX_LOCAL) list.length = MAX_LOCAL;
  scheduleFlush();
}

export async function getSubmissions(limit = MAX_LOCAL): Promise<Submission[]> {
  const backend = storageBackend();
  try {
    if (backend === "supabase") {
      const { data, error } = await getSupabase()!
        .from("prompt_submissions")
        .select("id,timestamp,ip,original_prompt,enriched_prompt,explanation,options,was_cached,cached_pattern")
        .order("timestamp", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return (data || []).map((i: any) => ({
        id: i.id,
        timestamp: i.timestamp,
        ip: i.ip,
        originalPrompt: i.original_prompt,
        enrichedPrompt: i.enriched_prompt,
        explanation: i.explanation,
        options: i.options || {},
        wasCached: i.was_cached,
        cachedPattern: i.cached_pattern,
        byok: Boolean(i.options?.byok),
      }));
    }
    if (backend === "redis") {
      const items = await getRedis()!.lrange("submissions_list", 0, limit - 1);
      return items.map((i: any) => (typeof i === "string" ? JSON.parse(i) : i));
    }
  } catch (e) {
    console.error(`[Storage] Falha ao ler do ${backend}:`, (e as Error).message);
  }
  return loadLocal().slice(0, limit);
}
