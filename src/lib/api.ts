/**
 * Cliente HTTP do frontend. Nenhum segredo do servidor vive aqui.
 * A chave do usuário (BYOK) fica só no navegador dele e vai no cabeçalho X-Gemini-Key,
 * apenas para o nosso próprio backend (mesma origem, HTTPS). O servidor não a armazena.
 */
const KEY_STORAGE = "prompt_assistant_gemini_key";

export type KeyPersistence = "session" | "local";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function getUserKey(): string {
  return safe(() => sessionStorage.getItem(KEY_STORAGE) || localStorage.getItem(KEY_STORAGE) || "", "");
}

export function getKeyPersistence(): KeyPersistence {
  return safe(() => (localStorage.getItem(KEY_STORAGE) ? "local" : "session"), "session");
}

export function saveUserKey(key: string, persistence: KeyPersistence) {
  clearUserKey();
  safe(() => (persistence === "local" ? localStorage : sessionStorage).setItem(KEY_STORAGE, key.trim()), undefined);
  window.dispatchEvent(new Event("prompt-assistant-key-change"));
}

export function clearUserKey() {
  safe(() => {
    sessionStorage.removeItem(KEY_STORAGE);
    localStorage.removeItem(KEY_STORAGE);
  }, undefined);
  window.dispatchEvent(new Event("prompt-assistant-key-change"));
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function apiFetch<T = any>(path: string, init: RequestInit & { json?: unknown; withKey?: boolean; key?: string } = {}): Promise<T> {
  const { json, withKey = true, key, headers, ...rest } = init;
  const h = new Headers(headers);
  if (json !== undefined) h.set("Content-Type", "application/json");
  const userKey = key ?? (withKey ? getUserKey() : "");
  if (userKey) h.set("X-Gemini-Key", userKey);

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...rest,
      headers: h,
      credentials: "same-origin",
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.", 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Erro ${res.status}`, res.status, data.code);
  window.dispatchEvent(new CustomEvent("prompt-assistant-usage", { detail: res.headers.get("X-RateLimit-Remaining") }));
  return data as T;
}

export type PublicConfig = {
  serverKeyAvailable: boolean;
  allowProOnServerKey: boolean;
  dailyLimit: number;
  dailyRemaining: number;
  maxPromptChars: number;
  maxSandboxChars: number;
  collectsSubmissions: boolean;
};
