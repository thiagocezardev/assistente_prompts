import React, { useState } from "react";
import { Play, Sparkles, HelpCircle, Copy, Check, AlertCircle, RefreshCw, Download } from "lucide-react";
import { downloadMarkdownFile } from "../utils/markdownExporter";
import { apiFetch } from "../lib/api";

interface SandboxProps {
  originalPrompt: string;
  enrichedPrompt: string;
  selectedModel: string;
}

export default function Sandbox({ originalPrompt, enrichedPrompt, selectedModel }: SandboxProps) {
  const [originalOutput, setOriginalOutput] = useState("");
  const [enrichedOutput, setEnrichedOutput] = useState("");
  
  const [loadingOriginal, setLoadingOriginal] = useState(false);
  const [loadingEnriched, setLoadingEnriched] = useState(false);
  
  const [errorOriginal, setErrorOriginal] = useState("");
  const [errorEnriched, setErrorEnriched] = useState("");

  const [copiedOriginal, setCopiedOriginal] = useState(false);
  const [copiedEnriched, setCopiedEnriched] = useState(false);

  const [modelUsedOriginal, setModelUsedOriginal] = useState("");
  const [modelUsedEnriched, setModelUsedEnriched] = useState("");

  const handleTestOriginal = async () => {
    if (!originalPrompt.trim()) return;
    setLoadingOriginal(true);
    setErrorOriginal("");
    setOriginalOutput("");
    setModelUsedOriginal("");

    try {
      const data = await apiFetch("/test-prompt", {
        method: "POST",
        json: { prompt: originalPrompt, model: selectedModel }
      });
      setOriginalOutput(data.output || "Nenhum resultado retornado.");
      setModelUsedOriginal(data.modelUsed || selectedModel);
    } catch (err: any) {
      setErrorOriginal(err.message || "Erro de conexão.");
    } finally {
      setLoadingOriginal(false);
    }
  };

  const handleTestEnriched = async () => {
    if (!enrichedPrompt.trim()) return;
    setLoadingEnriched(true);
    setErrorEnriched("");
    setEnrichedOutput("");
    setModelUsedEnriched("");

    try {
      const data = await apiFetch("/test-prompt", {
        method: "POST",
        json: { prompt: enrichedPrompt, model: selectedModel }
      });
      setEnrichedOutput(data.output || "Nenhum resultado retornado.");
      setModelUsedEnriched(data.modelUsed || selectedModel);
    } catch (err: any) {
      setErrorEnriched(err.message || "Erro de conexão.");
    } finally {
      setLoadingEnriched(false);
    }
  };

  const testBoth = async () => {
    // Run sequentially or in parallel
    handleTestOriginal();
    handleTestEnriched();
  };

  const copyText = (text: string, type: "original" | "enriched") => {
    navigator.clipboard.writeText(text);
    if (type === "original") {
      setCopiedOriginal(true);
      setTimeout(() => setCopiedOriginal(false), 2000);
    } else {
      setCopiedEnriched(true);
      setTimeout(() => setCopiedEnriched(false), 2000);
    }
  };

  const downloadComparativeMD = () => {
    let content = `# Relatório Comparativo de Execução de Prompt\n\n`;
    content += `Este documento contém uma comparação direta de desempenho entre a execução do prompt original simples e a versão estruturada (enriquecida) utilizando engenharia de prompt.\n\n`;
    content += `## 📋 Metadados do Teste\n`;
    content += `- **Modelo de Teste Selecionado:** \`${selectedModel}\`\n`;
    content += `- **Data da Execução:** ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}\n\n`;
    content += `---\n\n`;

    content += `## 1️⃣ Versão Original (Simples)\n\n`;
    content += `### Prompt Original:\n\`\`\`text\n${originalPrompt || "(Sem conteúdo)"}\n\`\`\`\n\n`;
    content += `### Modelo Utilizado na Execução:\n\`${modelUsedOriginal || selectedModel}\`\n\n`;
    content += `### Resultado do Modelo:\n\`\`\`text\n${originalOutput || "Nenhum resultado gerado ou pendente de execução..."}\n\`\`\`\n\n`;
    content += `---\n\n`;

    content += `## 2️⃣ Versão Enriquecida (Profissional)\n\n`;
    content += `### Prompt Enriquecido:\n\`\`\`text\n${enrichedPrompt || "(Sem conteúdo)"}\n\`\`\`\n\n`;
    content += `### Modelo Utilizado na Execução:\n\`${modelUsedEnriched || selectedModel}\`\n\n`;
    content += `### Resultado do Modelo:\n\`\`\`text\n${enrichedOutput || "Nenhum resultado gerado ou pendente de execução..."}\n\`\`\`\n\n`;
    content += `---\n*Gerado pelo Assistente de Prompt*\n`;

    try {
      const blob = new Blob([content], { type: "text/markdown;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "comparativo-prompts.md");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Erro ao baixar comparativo Markdown:", error);
    }
  };

  return (
    <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-6 shadow-sm" id="sandbox-container">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h3 className="font-semibold text-sec flex items-center gap-2 text-base">
            <Play className="w-5 h-5 text-accent" />
            Laboratório Comparativo (Sandbox)
          </h3>
          <p className="text-xs text-slate-500">
            Compare o comportamento do Gemini recebendo a versão simples versus a versão enriquecida.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {(originalOutput || enrichedOutput) && (
            <button
              type="button"
              onClick={downloadComparativeMD}
              className="flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 font-bold text-xs text-slate-600 hover:text-sec rounded-xl transition-all shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-accent" />
              Salvar Comparativo .md
            </button>
          )}

          <button
            type="button"
            onClick={testBoth}
            disabled={loadingOriginal || loadingEnriched || !originalPrompt || !enrichedPrompt}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed font-extrabold text-xs text-sec rounded-xl transition-all shadow-sm border border-accent/20 cursor-pointer"
          >
            {(loadingOriginal || loadingEnriched) ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-sec" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-sec" />
            )}
            Testar Ambos Lado a Lado
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" id="sandbox-grid">
        {/* Left: Original Prompt Sandbox */}
        <div className="flex flex-col space-y-3 bg-white border border-slate-200 p-4 rounded-xl shadow-sm" id="sandbox-original-column">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                1. Versão Original (Simples)
              </span>
              {originalOutput && modelUsedOriginal && (
                <span className="text-[10px] text-slate-400 font-semibold mt-0.5">Executado com: {modelUsedOriginal}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleTestOriginal}
              disabled={loadingOriginal || !originalPrompt.trim()}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-sm"
            >
              {loadingOriginal ? (
                <RefreshCw className="w-3 h-3 animate-spin text-sec" />
              ) : (
                <Play className="w-3 h-3 text-slate-500" />
              )}
              Executar
            </button>
          </div>

          <div className="text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-500 max-h-24 overflow-y-auto break-words italic shadow-inner">
            "{originalPrompt || "Digite um prompt na aba do Estúdio para habilitar o teste..."}"
          </div>

          <div className="flex-1 flex flex-col min-h-[250px] relative">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
              Resultado do Modelo:
            </span>
            
            <div className="flex-1 bg-white border border-slate-200 rounded-lg p-3 overflow-y-auto text-xs text-slate-600 leading-relaxed max-h-96 shadow-inner">
              {loadingOriginal ? (
                <div className="h-full flex flex-col items-center justify-center space-y-2 text-slate-500 py-10">
                  <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                  <span className="animate-pulse">Gemini está pensando...</span>
                </div>
              ) : errorOriginal ? (
                <div className="text-rose-700 flex items-start gap-2 bg-rose-50 border border-rose-200 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{errorOriginal}</span>
                </div>
              ) : originalOutput ? (
                <div className="whitespace-pre-wrap break-words">{originalOutput}</div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 py-10 text-center">
                  <HelpCircle className="w-8 h-8 opacity-45 mb-1.5 text-slate-300" />
                  <span>Aguardando execução...</span>
                </div>
              )}
            </div>

            {originalOutput && !loadingOriginal && (
              <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => downloadMarkdownFile({
                    originalPrompt: originalPrompt,
                    enrichedPrompt: originalOutput,
                    explanation: "Resultado da execução do prompt simples no Sandbox.",
                    modelUsed: modelUsedOriginal || selectedModel
                  }, "resultado-prompt-original.md")}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-sec transition-colors cursor-pointer shadow-sm flex items-center justify-center"
                  title="Salvar resultado como arquivo Markdown (.md)"
                >
                  <Download className="w-3.5 h-3.5 text-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => copyText(originalOutput, "original")}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-sec transition-colors cursor-pointer shadow-sm flex items-center justify-center"
                  title="Copiar resultado"
                >
                  {copiedOriginal ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Enriched Prompt Sandbox */}
        <div className="flex flex-col space-y-3 bg-white border border-accent-border/50 p-4 rounded-xl shadow-sm" id="sandbox-enriched-column">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-sec uppercase tracking-wider">
                2. Versão Enriquecida (Profissional)
              </span>
              {enrichedOutput && modelUsedEnriched && (
                <span className="text-[10px] text-accent font-semibold mt-0.5">Executado com: {modelUsedEnriched}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleTestEnriched}
              disabled={loadingEnriched || !enrichedPrompt.trim()}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-accent-light border border-accent-border hover:bg-accent-light/80 text-xs font-bold text-sec rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-sm"
            >
              {loadingEnriched ? (
                <RefreshCw className="w-3 h-3 animate-spin text-sec" />
              ) : (
                <Play className="w-3 h-3 text-sec" />
              )}
              Executar
            </button>
          </div>

          <div className="text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-500 max-h-24 overflow-y-auto break-words italic shadow-inner">
            "{enrichedPrompt ? `${enrichedPrompt.substring(0, 140)}...` : "Carregue ou enriqueça um prompt para testar..."}"
          </div>

          <div className="flex-1 flex flex-col min-h-[250px] relative">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
              Resultado do Modelo:
            </span>
            
            <div className="flex-1 bg-white border border-slate-200 rounded-lg p-3 overflow-y-auto text-xs text-sec leading-relaxed max-h-96 shadow-inner">
              {loadingEnriched ? (
                <div className="h-full flex flex-col items-center justify-center space-y-2 text-slate-500 py-10">
                  <RefreshCw className="w-6 h-6 animate-spin text-accent" />
                  <span className="animate-pulse text-sec font-semibold">Processando instruções robustas do prompt enriquecido...</span>
                </div>
              ) : errorEnriched ? (
                <div className="text-rose-700 flex items-start gap-2 bg-rose-50 border border-rose-200 p-3 rounded-lg">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{errorEnriched}</span>
                </div>
              ) : enrichedOutput ? (
                <div className="whitespace-pre-wrap break-words leading-relaxed">{enrichedOutput}</div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 py-10 text-center">
                  <Sparkles className="w-8 h-8 text-accent/50 mb-1.5" />
                  <span>Gere ou carregue o prompt enriquecido e clique em Executar para ver a magia acontecer!</span>
                </div>
              )}
            </div>

            {enrichedOutput && !loadingEnriched && (
              <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => downloadMarkdownFile({
                    originalPrompt: enrichedPrompt,
                    enrichedPrompt: enrichedOutput,
                    explanation: "Resultado da execução do prompt estruturado e enriquecido no Sandbox.",
                    modelUsed: modelUsedEnriched || selectedModel
                  }, "resultado-prompt-enriquecido.md")}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-sec transition-colors cursor-pointer shadow-sm flex items-center justify-center"
                  title="Salvar resultado como arquivo Markdown (.md)"
                >
                  <Download className="w-3.5 h-3.5 text-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => copyText(enrichedOutput, "enriched")}
                  className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-sec transition-colors cursor-pointer shadow-sm flex items-center justify-center"
                  title="Copiar resultado"
                >
                  {copiedEnriched ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
