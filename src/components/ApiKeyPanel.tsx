import React, { useEffect, useState } from "react";
import { KeyRound, Check, X, RefreshCw, ExternalLink, ShieldCheck } from "lucide-react";
import { apiFetch, clearUserKey, getKeyPersistence, getUserKey, saveUserKey, type KeyPersistence, type PublicConfig } from "../lib/api";

interface Props {
  config: PublicConfig | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Selo no cabeçalho + painel para o usuário trazer a própria chave do Gemini (BYOK). */
export default function ApiKeyPanel({ config, open, onOpenChange }: Props) {
  const [hasKey, setHasKey] = useState(() => Boolean(getUserKey()));
  const [remaining, setRemaining] = useState<number | null>(config?.dailyRemaining ?? null);
  const [draft, setDraft] = useState("");
  const [persistence, setPersistence] = useState<KeyPersistence>(getKeyPersistence());
  const [status, setStatus] = useState<"idle" | "checking" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => setRemaining(config?.dailyRemaining ?? null), [config]);

  useEffect(() => {
    const onKey = () => setHasKey(Boolean(getUserKey()));
    const onUsage = (e: Event) => {
      const v = (e as CustomEvent).detail;
      if (v !== null && v !== undefined && !getUserKey()) setRemaining(Number(v));
    };
    window.addEventListener("prompt-assistant-key-change", onKey);
    window.addEventListener("prompt-assistant-usage", onUsage);
    return () => {
      window.removeEventListener("prompt-assistant-key-change", onKey);
      window.removeEventListener("prompt-assistant-usage", onUsage);
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = draft.trim();
    if (!key) return;
    setStatus("checking");
    setMessage("");
    try {
      await apiFetch("/key/validate", { method: "POST", json: {}, key });
      saveUserKey(key, persistence);
      setDraft("");
      setStatus("idle");
      onOpenChange(false);
    } catch (err: any) {
      setStatus("error");
      setMessage(err.message);
    }
  };

  const badge = hasKey ? (
    <span className="flex items-center gap-1 text-emerald-700"><ShieldCheck className="w-3.5 h-3.5" />Sua chave</span>
  ) : config?.serverKeyAvailable ? (
    <span>{remaining ?? config.dailyRemaining}/{config.dailyLimit} grátis hoje</span>
  ) : (
    <span className="text-amber-700">Adicionar chave</span>
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
        aria-expanded={open}
        id="api-key-button"
      >
        <KeyRound className="w-3.5 h-3.5 text-accent" />
        {badge}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[min(92vw,380px)] bg-white border border-slate-200 rounded-2xl shadow-xl p-5 z-20 space-y-4 text-left">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-sec">Sua chave do Gemini</h3>
              <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                Com a sua chave você usa sem limite diário e libera os modelos Pro. Ela fica salva só neste navegador e é enviada
                apenas ao nosso servidor no momento de cada uso. Não guardamos nem registramos a chave.
              </p>
            </div>
            <button type="button" onClick={() => onOpenChange(false)} className="text-slate-400 hover:text-sec cursor-pointer" aria-label="Fechar">
              <X className="w-4 h-4" />
            </button>
          </div>

          {hasKey ? (
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
              <span className="text-xs text-emerald-800 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> Chave ativa ({getKeyPersistence() === "local" ? "lembrada neste navegador" : "só nesta aba"})
              </span>
              <button type="button" onClick={clearUserKey} className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer">
                Remover
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-3">
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Cole sua chave (AIza...)"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-accent"
              />
              <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                <input type="checkbox" checked={persistence === "local"} onChange={(e) => setPersistence(e.target.checked ? "local" : "session")} />
                Lembrar neste navegador (não use em computador compartilhado)
              </label>
              {status === "error" && <p className="text-xs text-rose-600">{message}</p>}
              <button
                type="submit"
                disabled={!draft.trim() || status === "checking"}
                className="w-full py-2.5 bg-accent hover:bg-accent-hover disabled:bg-slate-100 disabled:text-slate-400 text-xs font-extrabold text-sec rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                {status === "checking" ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Validar e salvar
              </button>
            </form>
          )}

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-slate-500 hover:text-sec flex items-center gap-1"
          >
            Não tem uma? Crie grátis no Google AI Studio <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}
