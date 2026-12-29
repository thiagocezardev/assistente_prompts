import React from "react";
import { 
  UserCheck, 
  Brain, 
  ListChecks, 
  FileText, 
  Smile, 
  Gauge, 
  Sparkles,
  Check,
  Info,
  Cpu
} from "lucide-react";
import { 
  EnrichmentOptions, 
  PERSONA_OPTIONS, 
  FORMAT_OPTIONS, 
  TONE_OPTIONS, 
  VERBOSITY_OPTIONS,
  MODEL_OPTIONS
} from "../types";
import { motion } from "motion/react";

interface PromptConfigProps {
  options: EnrichmentOptions;
  onChange: (options: EnrichmentOptions) => void;
}

export default function PromptConfig({ options, onChange }: PromptConfigProps) {
  const updateOption = <K extends keyof EnrichmentOptions>(key: K, value: EnrichmentOptions[K]) => {
    onChange({
      ...options,
      [key]: value
    });
  };

  return (
    <div className="space-y-6" id="prompt-config-panel">
      {/* 0. Model Select */}
      <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm" id="model-section">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-accent-light text-sec rounded-lg">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sec flex items-center gap-2">
              Modelo de Inteligência Artificial (LLM)
            </h3>
            <p className="text-xs text-slate-500">Selecione o modelo desejado. Se o modelo estiver sob alta demanda, o sistema tenta automaticamente um modelo mais leve.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" id="model-grid">
          {MODEL_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => updateOption("model", item.value)}
              className={`flex flex-col text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer h-full relative overflow-hidden ${
                (options.model || "gemini-3.5-flash") === item.value
                  ? "bg-accent-light border-accent/50 shadow-sm ring-1 ring-accent/30"
                  : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between w-full gap-2">
                <span className="font-bold text-xs text-sec truncate">{item.label}</span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider flex-shrink-0 ${
                  item.badge === "Padrão" 
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                    : item.badge === "Avançado"
                      ? "bg-purple-50 text-purple-700 border border-purple-200"
                      : "bg-blue-50 text-blue-700 border border-blue-200"
                }`}>
                  {item.badge}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 mt-2 leading-relaxed flex-1">{item.description}</span>
              {item.requiresUserKey && (
                <span className="text-[9px] text-amber-700 font-semibold mt-1.5">Requer sua chave</span>
              )}
              {(options.model || "gemini-3.5-flash") === item.value && (
                <div className="absolute right-0 bottom-0 w-6 h-6 bg-accent text-sec flex items-center justify-center rounded-tl-xl">
                  <Check className="w-3.5 h-3.5 text-white" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Persona Select */}
      <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm" id="persona-section">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-accent-light text-sec rounded-lg">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sec flex items-center gap-2">
              Personificação (Persona)
            </h3>
            <p className="text-xs text-slate-500">Define o papel especializado do modelo de IA.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" id="persona-grid">
          {PERSONA_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => updateOption("persona", item.value)}
              className={`flex flex-col text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                options.persona === item.value
                  ? "bg-accent-light border-accent/50 shadow-sm"
                  : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span className="font-bold text-sm text-sec flex items-center justify-between w-full">
                {item.label}
                {options.persona === item.value && (
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                )}
              </span>
              <span className="text-[11px] text-slate-500 mt-1 leading-snug">{item.description}</span>
            </button>
          ))}
        </div>

        {options.persona === "custom" && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="pt-2"
            id="custom-persona-input"
          >
            <label className="block text-xs font-semibold text-sec mb-1.5">
              Descreva sua própria Persona:
            </label>
            <textarea
              value={options.customPersonaText}
              onChange={(e) => updateOption("customPersonaText", e.target.value)}
              placeholder="Ex: Um sommelier com 20 anos de experiência focado em vinhos de entrada..."
              className="w-full h-20 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sec text-sm placeholder-slate-400 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 resize-none transition-colors"
            />
          </motion.div>
        )}
      </div>

      {/* 2. Format Select */}
      <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm" id="format-section">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-accent-light text-sec rounded-lg">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sec flex items-center gap-2">
              Formato de Saída
            </h3>
            <p className="text-xs text-slate-500">Estrutura o resultado de forma visualmente previsível.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" id="format-grid">
          {FORMAT_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => updateOption("format", item.value)}
              className={`flex flex-col text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                options.format === item.value
                  ? "bg-accent-light border-accent/50 shadow-sm"
                  : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span className="font-bold text-sm text-sec flex items-center justify-between w-full">
                {item.label}
                {options.format === item.value && (
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                )}
              </span>
              <span className="text-[11px] text-slate-500 mt-1 leading-snug">{item.description}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Tone & Verbosity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="tone-verbosity-section">
        {/* Tone */}
        <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-3 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-accent-light text-sec rounded-lg">
                <Smile className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sec">Tom de Voz</h3>
                <p className="text-xs text-slate-500">A personalidade da resposta.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-2" id="tone-badges">
              {TONE_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => updateOption("tone", item.value)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                    options.tone === item.value
                      ? "bg-sec border-sec text-white shadow-sm"
                      : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                  }`}
                  title={item.description}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Escolha o tom que melhor se adapta ao seu público.</span>
          </div>
        </div>

        {/* Verbosity */}
        <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-3 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-accent-light text-sec rounded-lg">
                <Gauge className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sec">Tamanho & Extensão</h3>
                <p className="text-xs text-slate-500">A quantidade de detalhes na resposta.</p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 mt-2" id="verbosity-radios">
              {VERBOSITY_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => updateOption("verbosity", item.value)}
                  className={`flex items-center justify-between p-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    options.verbosity === item.value
                      ? "bg-accent-light border-accent/40 text-sec shadow-sm"
                      : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                  }`}
                >
                  <span className="flex flex-col text-left">
                    <span className="font-bold text-sec">{item.label}</span>
                    <span className="text-[10px] text-slate-500 font-normal leading-none mt-0.5">{item.description}</span>
                  </span>
                  {options.verbosity === item.value && (
                    <Check className="w-4 h-4 text-sec flex-shrink-0 font-extrabold" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Do's & Don'ts */}
      <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm" id="dos-donts-section">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent-light text-sec rounded-lg">
              <ListChecks className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sec flex items-center gap-2">
                O que Fazer & O que Não Fazer
              </h3>
              <p className="text-xs text-slate-500">Estabelece limites claros e regras rígidas de qualidade.</p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              checked={options.dosAndDonts} 
              onChange={(e) => updateOption("dosAndDonts", e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-10 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent peer-checked:after:bg-white shadow-inner"></div>
          </label>
        </div>

        {options.dosAndDonts && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="space-y-3 pt-2"
            id="dos-donts-inputs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-sec mb-1">
                  Regras Adicionais: O que FAZER (Opcional):
                </label>
                <textarea
                  value={options.customDos}
                  onChange={(e) => updateOption("customDos", e.target.value)}
                  placeholder="Ex: Use jargões de startups; cite fontes..."
                  className="w-full h-20 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sec text-xs placeholder-slate-400 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 resize-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-rose-600 mb-1">
                  Regras Adicionais: O que NÃO FAZER (Opcional):
                </label>
                <textarea
                  value={options.customDonts}
                  onChange={(e) => updateOption("customDonts", e.target.value)}
                  placeholder="Ex: Evite metáforas infantis; não cite concorrentes..."
                  className="w-full h-20 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sec text-xs placeholder-slate-400 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20 resize-none transition-colors"
                />
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* 5. Cognitive Strategies & Few Shot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="cognitive-fewshot-section">
        {/* Cognitive */}
        <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-3">
              <div className="p-2 bg-accent-light text-sec rounded-lg h-9 w-9 flex items-center justify-center flex-shrink-0">
                <Brain className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sec text-sm">Assertividade Cognitiva</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">Injeta técnicas como "pense passo a passo" para destravar raciocínio de alta qualidade.</p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input 
                type="checkbox" 
                checked={options.cognitive} 
                onChange={(e) => updateOption("cognitive", e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent peer-checked:after:bg-white shadow-inner"></div>
            </label>
          </div>
        </div>

        {/* Few Shot Examples */}
        <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-3">
              <div className="p-2 bg-accent-light text-sec rounded-lg h-9 w-9 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sec text-sm">Exemplo Ilustrativo (Few-Shot)</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">Injeta um bloco de exemplo prático de Entrada/Saída no prompt para guiar o resultado.</p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input 
                type="checkbox" 
                checked={options.fewShot} 
                onChange={(e) => updateOption("fewShot", e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent peer-checked:after:bg-white shadow-inner"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
