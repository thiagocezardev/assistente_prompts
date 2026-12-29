import React, { useState } from "react";
import { 
  ShieldAlert, 
  Cpu, 
  UserX, 
  Check, 
  ArrowRight,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { sanitizeSensitiveData, compressPrompt, SanitizationResult } from "../utils/promptUtils";
import { motion } from "motion/react";

interface PromptOptimizerProps {
  prompt: string;
  onUpdatePrompt: (newPrompt: string) => void;
}

export default function PromptOptimizer({ prompt, onUpdatePrompt }: PromptOptimizerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [anonMode, setAnonMode] = useState<"placeholder" | "fictional" | "remove">("fictional");
  const [compressionIntensity, setCompressionIntensity] = useState<"basic" | "smart" | "ultra">("smart");
  
  // Feedback states
  const [sanitizationReport, setSanitizationReport] = useState<SanitizationResult | null>(null);
  const [compressionReport, setCompressionReport] = useState<{ originalLen: number; finalLen: number; reduction: number } | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

  const handleSanitize = () => {
    if (!prompt.trim()) return;
    
    const result = sanitizeSensitiveData(prompt, anonMode);
    onUpdatePrompt(result.text);
    setSanitizationReport(result);
    setCompressionReport(null);

    if (result.foundItemsCount > 0) {
      setSuccessMsg(`Sucesso! ${result.foundItemsCount} dados sensíveis foram tratados.`);
    } else {
      setSuccessMsg("Nenhum dado sensível (CPF, e-mail, telefone, cartão ou segredos de API) foi detectado.");
    }

    setTimeout(() => setSuccessMsg(""), 4500);
  };

  const handleCompress = () => {
    if (!prompt.trim()) return;

    const originalLen = prompt.length;
    const result = compressPrompt(prompt, compressionIntensity);
    onUpdatePrompt(result.text);
    
    setCompressionReport({
      originalLen,
      finalLen: result.text.length,
      reduction: result.tokenReductionEst
    });
    setSanitizationReport(null);
    setSuccessMsg(`Prompt otimizado! Economia estimada de ~${result.tokenReductionEst}% de tokens.`);

    setTimeout(() => setSuccessMsg(""), 4500);
  };

  return (
    <div className="bg-slate-50/50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm" id="prompt-optimizer-panel">
      {/* Header Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-100/30 transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-accent-light text-sec rounded-lg">
            <ShieldAlert className="w-4.5 h-4.5" />
          </div>
          <div className="text-left">
            <h3 className="font-semibold text-sec text-sm flex items-center gap-2">
              Higienizador & Otimizador de Tokens
              <span className="text-[10px] bg-accent-light text-sec border border-accent-border px-2 py-0.5 rounded-full font-bold">
                Novo!
              </span>
            </h3>
            <p className="text-xs text-slate-500">Anonimize dados sigilosos e reduza custos de tokens de entrada antes de enviar.</p>
          </div>
        </div>
        <div>
          {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </div>
      </button>

      {isOpen && (
        <div className="p-5 border-t border-slate-200 bg-white space-y-5">
          {/* Section 1: Data Masking */}
          <div className="space-y-3" id="anon-module">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                <UserX className="w-4 h-4 text-accent" />
                1. Anonimização de Dados Sigilosos
              </span>
              <span className="text-[10px] text-slate-400">Detecta CPF, E-mail, Telefones e API Keys</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" id="anon-modes">
              <button
                type="button"
                onClick={() => setAnonMode("fictional")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  anonMode === "fictional"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Substituir por Fictício</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Ex: joao@email.com → usuario_ficticio1@exemplo.com</div>
              </button>

              <button
                type="button"
                onClick={() => setAnonMode("placeholder")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  anonMode === "placeholder"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Substituir por Etiqueta</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Ex: CPF → [CPF_1]</div>
              </button>

              <button
                type="button"
                onClick={() => setAnonMode("remove")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  anonMode === "remove"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Apagar Dados</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Apaga ou remove completamente o dado do prompt.</div>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSanitize}
              disabled={!prompt.trim()}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-sec rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" />
              Executar Higienização no Prompt Acima
            </button>
          </div>

          <hr className="border-slate-200" />

          {/* Section 2: Token Compression */}
          <div className="space-y-3" id="token-compression-module">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-accent" />
                2. Algoritmos de Redução de Tokens
              </span>
              <span className="text-[10px] text-slate-400">Comprima a estrutura para baratear a API</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" id="compression-modes">
              <button
                type="button"
                onClick={() => setCompressionIntensity("basic")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  compressionIntensity === "basic"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Básica</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Limpa múltiplos espaços e linhas vazias redundantes.</div>
              </button>

              <button
                type="button"
                onClick={() => setCompressionIntensity("smart")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  compressionIntensity === "smart"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Inteligente</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Remove artigos/conectivos irrelevantes à interpretação da IA.</div>
              </button>

              <button
                type="button"
                onClick={() => setCompressionIntensity("ultra")}
                className={`p-2.5 text-xs text-left border rounded-xl transition-all cursor-pointer ${
                  compressionIntensity === "ultra"
                    ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300 text-slate-500"
                }`}
              >
                <div className="font-bold text-sec">Modo IA Ultra</div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">Remove floreios corteses (Ex: "por favor") para altíssima densidade.</div>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCompress}
              disabled={!prompt.trim()}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-sec rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5" />
              Executar Compressão de Tokens no Prompt Acima
            </button>
          </div>

          {/* Messages & Reports */}
          {successMsg && (
            <div className="p-3 bg-accent-light border border-accent-border text-sec text-xs rounded-xl flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Sanitization Report Details */}
          {sanitizationReport && sanitizationReport.foundItemsCount > 0 && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="text-xs font-bold text-sec uppercase tracking-wider">
                Relatório de Higienização de Dados:
              </div>
              <div className="max-h-24 overflow-y-auto space-y-1.5 pr-1">
                {sanitizationReport.details.map((d, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[10px] text-slate-600 font-mono bg-white p-1.5 rounded border border-slate-200">
                    <span>{d.type}: <span className="text-slate-500 font-semibold">{d.original}</span></span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className="text-sec font-bold">{d.replaced}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Compression Report Details */}
          {compressionReport && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-sec uppercase tracking-wider block mb-0.5">
                  Redução Estrutural Concluída
                </span>
                <span className="text-[10px] text-slate-500 leading-snug">
                  As IAs entendem perfeitamente termos semânticos densos, ignorando preposições normais.
                </span>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-lg font-bold text-sec">-{compressionReport.reduction}%</div>
                <div className="text-[9px] text-slate-400 font-mono">
                  {compressionReport.originalLen} → {compressionReport.finalLen} chars
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
