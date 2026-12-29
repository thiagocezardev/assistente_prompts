import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Request, Response, NextFunction } from "express";
import { config, adminEnabled } from "./config.js";

const COOKIE = "prompt_assistant_admin";

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (payload: string) => crypto.createHmac("sha256", config.admin.sessionSecret).update(payload).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  // Compara hashes de tamanho fixo para não vazar o tamanho nem o conteúdo por tempo de resposta.
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Token de sessão assinado (stateless): funciona com várias instâncias e expira sozinho. */
function issueToken(sub: string): string {
  const payload = b64(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + config.admin.sessionTtlSeconds }));
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token: string | undefined): { sub: string } | null {
  if (!token || !adminEnabled()) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.exp > Date.now() / 1000 ? { sub: data.sub } : null;
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
}

export function setSessionCookie(res: Response, sub: string) {
  res.cookie(COOKIE, issueToken(sub), {
    httpOnly: true, // inacessível ao JavaScript: XSS não consegue roubar a sessão
    secure: config.isProd,
    sameSite: "strict", // bloqueia CSRF
    maxAge: config.admin.sessionTtlSeconds * 1000,
    path: "/api/admin",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE, { path: "/api/admin", httpOnly: true, secure: config.isProd, sameSite: "strict" });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = verifyToken(readCookie(req, COOKIE));
  if (!session) return res.status(401).json({ error: "Sessão expirada ou não autorizada. Faça login novamente." });
  res.locals.admin = session.sub;
  next();
}

export function currentAdmin(req: Request): string | null {
  return verifyToken(readCookie(req, COOKIE))?.sub ?? null;
}

/**
 * Autentica o admin. Ordem:
 * 1) Supabase Auth, somente se o e-mail estiver em ADMIN_EMAILS (antes, qualquer usuário cadastrado virava admin);
 * 2) usuário/senha locais do .env (sem valores padrão).
 */
export async function authenticate(username: string, password: string): Promise<string | null> {
  const email = username.toLowerCase();
  if (config.supabase.url && config.supabase.anonKey && config.admin.emails.includes(email)) {
    try {
      // Cliente separado com a anon key: login de usuário não deve usar a service role.
      const sb = createClient(config.supabase.url, config.supabase.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (!error && data.user?.email?.toLowerCase() === email) return email;
    } catch (e) {
      console.error("[Auth] Erro no Supabase Auth:", (e as Error).message);
    }
  }
  if (config.admin.user && config.admin.pass.length >= 12) {
    const okUser = safeEqual(username, config.admin.user);
    const okPass = safeEqual(password, config.admin.pass);
    if (okUser && okPass) return config.admin.user;
  }
  return null;
}
