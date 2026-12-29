import React, { useState, useEffect, lazy, Suspense } from "react";
import { 
  Sparkles, 
  Copy, 
  Check, 
  Trash2, 
  History, 
  Play, 
  Settings2, 
  Lightbulb, 
  Info,
  ArrowRight,
  RefreshCw,
  Zap,
  HelpCircle,
  TrendingUp,
  Download
} from "lucide-react";
import { EnrichmentOptions, PromptHistoryItem } from "./types";
import PromptConfig from "./components/PromptConfig";
import PromptHistory from "./components/PromptHistory";
import PromptOptimizer from "./components/PromptOptimizer";
import ApiKeyPanel from "./components/ApiKeyPanel";
import { apiFetch, ApiError, type PublicConfig } from "./lib/api";
import { motion, AnimatePresence } from "motion/react";
import { downloadMarkdownFile } from "./utils/markdownExporter";

// Carregamento sob demanda: o painel (com recharts) e o sandbox não pesam o primeiro acesso.
const Sandbox = lazy(() => import("./components/Sandbox"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));

const HISTORY_KEY = "prompt_enricher_history";
const MAX_HISTORY = 50;

const INITIAL_OPTIONS: EnrichmentOptions = {
  persona: "expert",
  customPersonaText: "",
  cognitive: true,
  dosAndDonts: true,
  customDos: "",
  customDonts: "",
  format: "markdown",
  fewShot: true,
  tone: "analytical",
  verbosity: "balanced",
  model: "gemini-3.5-flash"
};

const PRESET_TEMPLATES = [
  {
    title: "Análise de Código",
    prompt: "me ajuda a achar bug nesse codigo js",
    options: {
      ...INITIAL_OPTIONS,
      persona: "developer",
      format: "markdown",
      tone: "analytical"
    }
  },
  {
    title: "E-mail Comercial",
    prompt: "escreve email cobrando cliente atrasado",
    options: {
      ...INITIAL_OPTIONS,
      persona: "writer",
      format: "plain-text",
      tone: "empathetic",
      verbosity: "concise"
    }
  },
  {
    title: "Plano de Aula",
    prompt: "faz um plano de aula sobre iluminismo 8 ano",
    options: {
      ...INITIAL_OPTIONS,
      persona: "teacher",
      format: "markdown",
      tone: "creative",
      verbosity: "detailed"
    }
  },
  {
    title: "Métricas Financeiras",
    prompt: "como calcula ebitda e pra q serve",
    options: {
      ...INITIAL_OPTIONS,
      persona: "analyst",
      format: "comparison-table",
      tone: "analytical"
    }
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<"builder" | "sandbox" | "history" | "admin">("builder");
  const [promptInput, setPromptInput] = useState("");
  const [options, setOptions] = useState<EnrichmentOptions>(INITIAL_OPTIONS);
  
  const [enrichedPrompt, setEnrichedPrompt] = useState("");
  const [explanation, setExplanation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [modelUsed, setModelUsed] = useState("");

  const [publicConfig, setPublicConfig] = useState<PublicConfig | null>(null);
  const [keyPanelOpen, setKeyPanelOpen] = useState(false);

  // Histórico local (apenas no navegador do usuário), limitado para não estourar o localStorage
  const [history, setHistory] = useState<PromptHistoryItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(saved) ? saved.slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    apiFetch<PublicConfig>("/config", { withKey: false }).then(setPublicConfig).catch(() => setPublicConfig(null));
  }, []);

  const saveHistory = (newHistory: PromptHistoryItem[]) => {
    const capped = newHistory.slice(0, MAX_HISTORY);
    setHistory(capped);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(capped));
    } catch {
      /* armazenamento cheio ou bloqueado: mantém só em memória */
    }
  };

  const handleEnrich = async () => {
    if (!promptInput.trim()) {
      setError("Por favor, digite um prompt simples primeiro.");
      return;
    }

    setLoading(true);
    setError("");
    setEnrichedPrompt("");
    setExplanation("");

    try {
      const data = await apiFetch("/enrich", {
        method: "POST",
        json: { prompt: promptInput, ...options }
      });
      setEnrichedPrompt(data.enrichedPrompt);
      setExplanation(data.explanation);
      setModelUsed(data.modelUsed || options.model || "gemini-3.5-flash");

      // Add to history
      const newItem: PromptHistoryItem = {
        id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
        originalPrompt: promptInput,
        enrichedPrompt: data.enrichedPrompt,
        explanation: data.explanation,
        options: { ...options },
        createdAt: new Date().toISOString()
      };

      saveHistory([newItem, ...history]);
    } catch (err: any) {
      setError(err.message || "Erro desconhecido ao tentar se comunicar com o servidor.");
      // Sem cota ou sem chave: abre o painel para o usuário informar a própria chave
      if (err instanceof ApiError && ["USER_KEY_REQUIRED", "LIMIT_DAILY", "LIMIT_GLOBAL", "PRO_REQUIRES_USER_KEY", "INVALID_USER_KEY"].includes(err.code || "")) {
        setKeyPanelOpen(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPreset = (preset: typeof PRESET_TEMPLATES[0]) => {
    setPromptInput(preset.prompt);
    setOptions(preset.options);
    setModelUsed("");
  };

  const handleLoadFromHistory = (item: PromptHistoryItem) => {
    setPromptInput(item.originalPrompt);
    setOptions(item.options);
    setEnrichedPrompt(item.enrichedPrompt);
    setExplanation(item.explanation);
    setModelUsed(item.options.model || "gemini-3.5-flash");
    setActiveTab("builder");
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = history.filter(item => item.id !== id);
    saveHistory(updated);
  };

  const handleCopy = () => {
    if (!enrichedPrompt) return;
    navigator.clipboard.writeText(enrichedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-white text-sec flex flex-col font-sans selection:bg-accent/30 selection:text-sec" id="app-root">
      {/* Upper ambient background glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-accent/3 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-slate-100 rounded-full blur-[120px] pointer-events-none" />

      {/* Navigation Header */}
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-4" id="app-header">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shadow-lg shadow-accent/20">
              <Sparkles className="w-5 h-5 text-sec animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-sec flex items-center gap-2">
                Assistente de Prompt
              </h1>
              <p className="text-xs text-slate-500">Engenharia de Prompt automatizada com Gemini</p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
          <ApiKeyPanel config={publicConfig} open={keyPanelOpen} onOpenChange={setKeyPanelOpen} />
          {/* Tab buttons */}
          <div className="flex overflow-x-auto whitespace-nowrap bg-slate-100 border border-slate-200 p-1 rounded-xl max-w-full scrollbar-none" id="tab-nav">
            <button
              onClick={() => setActiveTab("builder")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex-shrink-0 ${
                activeTab === "builder" 
                  ? "bg-sec text-white shadow-sm" 
                  : "text-slate-500 hover:text-sec hover:bg-slate-50"
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Estúdio de Criação
            </button>
            <button
              onClick={() => setActiveTab("sandbox")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex-shrink-0 ${
                activeTab === "sandbox" 
                  ? "bg-sec text-white shadow-sm" 
                  : "text-slate-500 hover:text-sec hover:bg-slate-50"
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              Laboratório (Sandbox)
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all relative flex-shrink-0 ${
                activeTab === "history" 
                  ? "bg-sec text-white shadow-sm" 
                  : "text-slate-500 hover:text-sec hover:bg-slate-50"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Histórico
              {history.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-accent text-sec text-[9px] w-4.5 h-4.5 flex items-center justify-center rounded-full border border-white font-bold scale-90">
                  {history.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("admin")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex-shrink-0 ${
                activeTab === "admin" 
                  ? "bg-sec text-white shadow-sm" 
                  : "text-slate-500 hover:text-sec hover:bg-slate-50"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Painel Analítico
            </button>
          </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6" id="app-main">
        <Suspense fallback={<div className="py-20 flex justify-center"><RefreshCw className="w-6 h-6 animate-spin text-accent" /></div>}>
        <AnimatePresence mode="wait">
          {activeTab === "builder" && (
            <motion.div
              key="builder"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
              id="builder-grid"
            >
              {/* Left Column: Input and Configuration options */}
              <div className="lg:col-span-7 space-y-6" id="builder-left">
                {/* Prompt input card */}
                <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-sec flex items-center gap-2">
                      <Zap className="w-4 h-4 text-accent" />
                      Seu Prompt Original (Rascunho simples)
                    </label>
                    <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                      Escrito à pressa
                    </span>
                  </div>

                  {/* Anonymous Data Collection Alert */}
                  <div className="bg-amber-500/5 border border-amber-500/20 p-3 rounded-xl text-amber-600 text-xs flex gap-2.5 items-start">
                    <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
                    <div>
                      <span className="font-semibold block text-amber-700 mb-0.5">Coleta de Dados Anônima</span>
                      <span className="text-[11px] leading-relaxed block text-slate-600">
                        Os prompts enviados podem ser coletados de forma anônima para melhorar a experiência e orientar a evolução da ferramenta.
                      </span>
                    </div>
                  </div>

                  <div className="relative">
                    <textarea
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      placeholder="Ex: escreve uma rotina matinal saudável de 5 passos para quem trabalha de casa..."
                      maxLength={publicConfig?.maxPromptChars || 6000}
                      className="w-full h-32 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sec text-sm placeholder-slate-400 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 resize-none transition-colors"
                      id="original-prompt-textarea"
                    />
                    {promptInput && (
                      <button
                        type="button"
                        onClick={() => setPromptInput("")}
                        className="absolute right-3 bottom-3 text-xs text-slate-500 hover:text-sec px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded-md border border-slate-200 transition-colors cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>

                  {/* Preset Templates */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                      <Lightbulb className="w-3.5 h-3.5 text-accent" />
                      Não sabe por onde começar? Teste um modelo rápido:
                    </span>
                    <div className="flex flex-wrap gap-2" id="preset-container">
                      {PRESET_TEMPLATES.map((preset, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="px-2.5 py-1.5 bg-white hover:bg-accent-light hover:border-accent-border border border-slate-200 hover:text-sec text-[11px] font-medium rounded-lg text-slate-600 transition-all cursor-pointer"
                        >
                          {preset.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Higienização & Otimização de Tokens */}
                <PromptOptimizer prompt={promptInput} onUpdatePrompt={setPromptInput} />

                {/* Configuration Panel */}
                <PromptConfig options={options} onChange={setOptions} />

                {/* Action CTA Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleEnrich}
                    disabled={loading || !promptInput.trim()}
                    className="w-full py-4 bg-accent hover:bg-accent-hover disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed font-extrabold text-sm text-sec rounded-2xl transition-all shadow-lg shadow-accent/10 hover:shadow-accent/25 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer border border-accent/20"
                    id="enrich-action-button"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-sec" />
                        <span>Reestruturando e aplicando engenharia de prompt...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-sec" />
                        <span>Enriquecer Meu Prompt Agora</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Column: Output / Enriched Result */}
              <div className="lg:col-span-5 flex flex-col h-full" id="builder-right">
                <div className="bg-slate-50/50 border border-slate-200 shadow-sm rounded-2xl p-5 flex flex-col h-full min-h-[500px] lg:sticky lg:top-24" id="output-panel">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold text-sec flex items-center gap-2 text-sm uppercase tracking-wider">
                          Prompt Enriquecido
                        </h2>
                        {enrichedPrompt && modelUsed && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-accent-light border border-accent-border text-sec rounded animate-fade-in uppercase tracking-wide">
                            {modelUsed}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">Pronto para uso em qualquer IA (Gemini, ChatGPT, Claude).</p>
                    </div>

                    {enrichedPrompt && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => downloadMarkdownFile({
                            originalPrompt: promptInput,
                            enrichedPrompt,
                            explanation,
                            modelUsed: modelUsed || options.model || "gemini-3.5-flash",
                            persona: options.persona,
                            tone: options.tone,
                            format: options.format
                          })}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:text-sec transition-colors cursor-pointer"
                          id="download-md-btn"
                          title="Salvar como arquivo Markdown (.md)"
                        >
                          <Download className="w-3.5 h-3.5 text-accent" />
                          <span>Salvar .md</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopy}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:text-sec transition-colors cursor-pointer"
                          id="copy-enriched-btn"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-600">Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col justify-between py-4 space-y-4">
                    {loading ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-20">
                        <div className="relative">
                          <div className="w-12 h-12 rounded-full border-4 border-accent/10 border-t-accent animate-spin" />
                          <Sparkles className="w-5 h-5 text-accent absolute top-3.5 left-3.5 animate-pulse" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-700">Aplicando heurísticas avançadas...</p>
                          <p className="text-xs text-slate-500 max-w-[280px]">Formatando regras, inserindo estratégias de raciocínio lógico e estruturando o contexto.</p>
                        </div>
                      </div>
                    ) : error ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center py-20 px-4 space-y-3 bg-rose-50 border border-rose-200 rounded-xl">
                        <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                          <Info className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-rose-700">Falha ao Enriquecer</p>
                          <p className="text-xs text-rose-500 max-w-[280px]">{error}</p>
                        </div>
                      </div>
                    ) : enrichedPrompt ? (
                      <div className="space-y-4 flex flex-col flex-1" id="enriched-content-success">
                        <div className="flex-1 flex flex-col">
                          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mb-2">Código do Prompt Enriquecido:</span>
                          <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-4 font-mono text-xs text-sec leading-relaxed overflow-y-auto break-words whitespace-pre-wrap max-h-[350px]">
                            {enrichedPrompt}
                          </div>
                        </div>

                        {explanation && (
                          <div className="bg-slate-100 border border-slate-200 p-4 rounded-xl space-y-1.5">
                            <span className="text-[10px] text-sec uppercase tracking-wider font-bold block">
                              Mecânica Aplicada (Análise de Engenharia):
                            </span>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {explanation}
                            </p>
                          </div>
                        )}

                        <div className="pt-2 flex items-center justify-between text-xs text-sec bg-accent-light px-4 py-3 rounded-xl border border-accent-border">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Play className="w-3.5 h-3.5 text-sec" />
                            Quer testar a resposta antes?
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveTab("sandbox")}
                            className="text-xs font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            Ir para o Sandbox <ArrowRight className="w-3 h-3 text-sec" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center py-20 text-slate-500" id="output-placeholder">
                        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center mb-3 shadow-sm">
                          <HelpCircle className="w-5 h-5 text-slate-400" />
                        </div>
                        <p className="text-sm font-medium text-slate-700">Aguardando seu prompt</p>
                        <p className="text-xs text-slate-500 mt-1 max-w-[280px]">Digite um prompt simples na esquerda, escolha as diretrizes e clique em Enriquecer.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "sandbox" && (
            <motion.div
              key="sandbox"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <Sandbox originalPrompt={promptInput} enrichedPrompt={enrichedPrompt} selectedModel={options.model || "gemini-3.5-flash"} />
            </motion.div>
          )}

          {activeTab === "history" && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <PromptHistory 
                history={history} 
                onSelect={handleLoadFromHistory} 
                onDelete={handleDeleteHistoryItem} 
              />
            </motion.div>
          )}

          {activeTab === "admin" && (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <AdminDashboard onClose={() => setActiveTab("builder")} />
            </motion.div>
          )}
        </AnimatePresence>
        </Suspense>
      </main>

      {/* Elegant, clean Footer with NO tech indicators */}
      <footer className="mt-12 border-t border-slate-100 bg-slate-50 py-6 px-6 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 Assistente de Prompt. Engenharia de prompts estruturada de ponta a ponta.</p>
          <div className="flex gap-4 items-center">
            <span className="hover:text-slate-800 cursor-help" title="Injeta contextualização de expertises selecionadas">Personificação</span>
            <span className="hover:text-slate-800 cursor-help" title="Insere barreiras explícitas para evitar alucinações e respostas vazias">Do's & Don'ts</span>
            <span className="hover:text-slate-800 cursor-help" title="Injeta comandos cognitivos como 'pense passo a passo' para clareza lógica">Lógica Cognitiva</span>
            <span className="text-slate-300">|</span>
            <button 
              onClick={() => setActiveTab("admin")} 
              className="text-sec hover:underline font-bold cursor-pointer"
            >
              Painel de Controle
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
