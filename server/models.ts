/** Lista branca de modelos. Qualquer outro valor vindo do cliente é rejeitado. */
export const MODELS = {
  "gemini-3.5-flash": { tier: "standard" },
  "gemini-3.1-flash-lite": { tier: "lite" },
  "gemini-3.1-pro-preview": { tier: "pro" },
} as const;

export type ModelId = keyof typeof MODELS;
export const MODEL_IDS = Object.keys(MODELS) as [ModelId, ...ModelId[]];
export const DEFAULT_MODEL: ModelId = "gemini-3.5-flash";

/** Failover só para modelos iguais ou mais baratos, nunca para mais caros. */
export function fallbackChain(requested: ModelId): ModelId[] {
  const chain: ModelId[] = [requested];
  if (requested === "gemini-3.1-pro-preview") chain.push("gemini-3.5-flash");
  if (requested !== "gemini-3.1-flash-lite") chain.push("gemini-3.1-flash-lite");
  return chain;
}
