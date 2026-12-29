import { z } from "zod";
import { config } from "./config.js";
import { DEFAULT_MODEL, MODEL_IDS } from "./models.js";

const shortText = z.string().trim().max(1000).optional().default("");
const model = z.enum(MODEL_IDS).optional().default(DEFAULT_MODEL);

export const enrichSchema = z
  .object({
    prompt: z.string().trim().min(1, "O prompt original é obrigatório.").max(config.limits.maxPromptChars, `O prompt pode ter no máximo ${config.limits.maxPromptChars} caracteres.`),
    persona: z.enum(["expert", "writer", "developer", "critic", "teacher", "analyst", "custom"]).default("expert"),
    customPersonaText: shortText,
    cognitive: z.boolean().default(true),
    dosAndDonts: z.boolean().default(true),
    customDos: shortText,
    customDonts: shortText,
    format: z.enum(["markdown", "json", "bullet-list", "comparison-table", "plain-text"]).default("markdown"),
    fewShot: z.boolean().default(true),
    tone: z.enum(["analytical", "creative", "empathetic", "direct", "enthusiastic"]).default("analytical"),
    verbosity: z.enum(["concise", "balanced", "detailed"]).default("balanced"),
    model,
  })
  .strip();

export type EnrichInput = z.infer<typeof enrichSchema>;

export const testSchema = z
  .object({
    prompt: z.string().trim().min(1, "O prompt para teste é obrigatório.").max(config.limits.maxSandboxChars, `O prompt pode ter no máximo ${config.limits.maxSandboxChars} caracteres.`),
    model,
  })
  .strip();

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

/** Validação básica de formato da chave (rejeita lixo antes de chamar a API). */
export const userKeySchema = z.string().trim().regex(/^[A-Za-z0-9_.-]{30,128}$/, "Formato de chave do Gemini inválido.");
