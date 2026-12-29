import { GoogleGenAI, Type } from "@google/genai";
import { config } from "./config.js";
import { fallbackChain, type ModelId } from "./models.js";

export class AiError extends Error {
  constructor(
    public status: number,
    public publicMessage: string,
    public code: string,
  ) {
    super(publicMessage);
  }
}

let serverClient: GoogleGenAI | null = null;
function getServerClient(): GoogleGenAI {
  if (!config.geminiApiKey) throw new AiError(503, "Este servidor não tem chave própria configurada. Informe a sua chave do Gemini.", "NO_SERVER_KEY");
  serverClient ??= new GoogleGenAI({ apiKey: config.geminiApiKey });
  return serverClient;
}

/** Cliente por requisição para BYOK. A chave nunca é guardada, logada nem cacheada. */
export function clientFor(userKey: string | null): GoogleGenAI {
  return userKey ? new GoogleGenAI({ apiKey: userKey }) : getServerClient();
}

function statusOf(err: unknown): number {
  const s = (err as any)?.status ?? (err as any)?.code;
  return typeof s === "number" ? s : 0;
}

/** Erros que valem tentar com outro modelo (sobrecarga/indisponibilidade). */
const isRetryable = (s: number) => s === 429 || s === 500 || s === 503 || s === 504 || s === 0;

function toPublicError(err: unknown, byok: boolean): AiError {
  if (err instanceof AiError) return err;
  const s = statusOf(err);
  const msg = String((err as any)?.message || "");
  if ((s === 400 && /api key/i.test(msg)) || s === 401 || s === 403) {
    return byok
      ? new AiError(401, "Sua chave do Gemini foi recusada. Confira se ela está correta e ativa.", "INVALID_USER_KEY")
      : new AiError(502, "O serviço de IA está indisponível no momento.", "UPSTREAM_AUTH");
  }
  if (s === 429) {
    return byok
      ? new AiError(429, "A cota da sua chave do Gemini acabou. Verifique seu plano no Google AI Studio.", "USER_KEY_QUOTA")
      : new AiError(503, "O serviço de IA está sob alta demanda. Tente novamente em instantes.", "UPSTREAM_QUOTA");
  }
  if ((err as any)?.name === "TimeoutError" || (err as any)?.name === "AbortError") {
    return new AiError(504, "A IA demorou demais para responder. Tente novamente.", "TIMEOUT");
  }
  if (s === 400) return new AiError(400, "A requisição foi recusada pelo modelo. Revise o conteúdo do prompt.", "UPSTREAM_BAD_REQUEST");
  return new AiError(502, "Falha ao se comunicar com a IA. Tente novamente.", "UPSTREAM_ERROR");
}

type GenerateArgs = {
  userKey: string | null;
  model: ModelId;
  contents: string;
  systemInstruction?: string;
  json?: boolean;
  temperature?: number;
};

export async function generate({ userKey, model, contents, systemInstruction, json, temperature = 0.7 }: GenerateArgs) {
  const ai = clientFor(userKey);
  // No máximo 2 tentativas, e só para modelos iguais ou mais baratos (evita triplicar custo).
  const chain = fallbackChain(model).slice(0, 2);
  let lastErr: unknown;

  for (const candidate of chain) {
    try {
      const res = await ai.models.generateContent({
        model: candidate,
        contents,
        config: {
          systemInstruction,
          temperature,
          maxOutputTokens: config.limits.maxOutputTokens,
          abortSignal: AbortSignal.timeout(config.limits.requestTimeoutMs),
          ...(json && {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                enrichedPrompt: { type: Type.STRING, description: "O prompt final enriquecido, pronto para copiar." },
                explanation: { type: Type.STRING, description: "Explicação curta das técnicas aplicadas." },
              },
              required: ["enrichedPrompt", "explanation"],
            },
          }),
        },
      });
      const text = res.text;
      if (!text) throw new AiError(502, "O modelo não retornou conteúdo.", "EMPTY_RESPONSE");
      return { text, modelUsed: candidate };
    } catch (err) {
      lastErr = err;
      const s = statusOf(err);
      console.warn(`[IA] Falha com ${candidate} (status ${s || "?"}, ${userKey ? "BYOK" : "chave do servidor"})`);
      if (err instanceof AiError || !isRetryable(s)) break;
    }
  }
  throw toPublicError(lastErr, Boolean(userKey));
}

/** Valida a chave do usuário com uma chamada gratuita (countTokens). */
export async function validateUserKey(userKey: string): Promise<void> {
  try {
    await new GoogleGenAI({ apiKey: userKey }).models.countTokens({
      model: "gemini-3.1-flash-lite",
      contents: "ok",
      config: { abortSignal: AbortSignal.timeout(10_000) },
    });
  } catch (err) {
    throw toPublicError(err, true);
  }
}
