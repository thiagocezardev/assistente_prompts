import React, { useState } from "react";
import { 
  Search, 
  Trash2, 
  Copy, 
  Check, 
  FolderOpen, 
  ChevronRight, 
  ChevronDown,
  Calendar,
  Sparkles,
  Download
} from "lucide-react";
import { PromptHistoryItem } from "../types";
import { downloadMarkdownFile } from "../utils/markdownExporter";

interface PromptHistoryProps {
  history: PromptHistoryItem[];
  onSelect: (item: PromptHistoryItem) => void;
  onDelete: (id: string) => void;
}

export default function PromptHistory({ history, onSelect, onDelete }: PromptHistoryProps) {
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredHistory = history.filter(item => 
    item.originalPrompt.toLowerCase().includes(search.toLowerCase()) ||
    item.enrichedPrompt.toLowerCase().includes(search.toLowerCase()) ||
    item.explanation.toLowerCase().includes(search.toLowerCase())
  );

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "Data indisponível";
    }
  };

  return (
    <div className="bg-slate-50/50 border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm" id="history-panel">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <h3 className="font-semibold text-sec flex items-center gap-2 text-base">
            <FolderOpen className="w-5 h-5 text-accent" />
            Histórico de Prompts ({history.length})
          </h3>
          <p className="text-xs text-slate-500">Recupere, copie ou analise suas criações anteriores.</p>
        </div>

        {history.length > 0 && (
          <div className="relative w-full sm:w-64" id="history-search-container">
            <input
              type="text"
              placeholder="Buscar no histórico..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-sec placeholder-slate-400 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 transition-all"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500" id="empty-history">
          <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center mb-3 shadow-sm">
            <Sparkles className="w-5 h-5 text-accent" />
          </div>
          <p className="text-sm font-semibold text-slate-700">Nenhum prompt salvo ainda</p>
          <p className="text-xs text-slate-500 mt-1 max-w-[280px]">Escreva um prompt no painel principal, enriqueça-o e o histórico será salvo automaticamente.</p>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500" id="empty-search-history">
          Nenhum prompt corresponde à sua busca.
        </div>
      ) : (
        <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1" id="history-list">
          {filteredHistory.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <div 
                key={item.id} 
                className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-all duration-200 shadow-sm"
              >
                {/* Header item */}
                {/* Header item */}
                <div 
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0 w-full">
                    <button 
                      type="button" 
                      className="p-1 hover:bg-slate-100 rounded text-slate-400 mt-0.5 transition-colors flex-shrink-0"
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-sec truncate">
                        {item.originalPrompt}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="text-[9px] bg-accent-light border border-accent-border text-sec px-1.5 py-0.5 rounded font-bold">
                          {item.options.persona === "custom" ? "Custom Persona" : item.options.persona}
                        </span>
                        <span className="text-[9px] bg-slate-100 border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                          Formato: {item.options.format}
                        </span>
                        <span className="text-[9px] bg-slate-100 border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                          Tom: {item.options.tone}
                        </span>
                        <span className="text-[9px] bg-slate-100 border border-slate-200 text-slate-500 px-1.5 py-0.5 rounded flex items-center gap-1">
                          <Calendar className="w-2.5 h-2.5 text-slate-400" />
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-stretch sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 w-full sm:w-auto justify-end" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => downloadMarkdownFile({
                        originalPrompt: item.originalPrompt,
                        enrichedPrompt: item.enrichedPrompt,
                        explanation: item.explanation,
                        modelUsed: item.options.model || "gemini-3.5-flash",
                        persona: item.options.persona,
                        tone: item.options.tone,
                        format: item.options.format
                      }, `prompt-historico-${item.id}.md`)}
                      className="p-1.5 bg-slate-50 hover:bg-accent-light border border-slate-200 hover:border-accent-border rounded-lg text-slate-500 hover:text-sec transition-all cursor-pointer flex-1 sm:flex-initial flex items-center justify-center"
                      title="Salvar como arquivo Markdown (.md)"
                    >
                      <Download className="w-3.5 h-3.5 text-accent" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.enrichedPrompt, item.id)}
                      className="p-1.5 bg-slate-50 hover:bg-accent-light border border-slate-200 hover:border-accent-border rounded-lg text-slate-500 hover:text-sec transition-all cursor-pointer flex-1 sm:flex-initial flex items-center justify-center"
                      title="Copiar prompt enriquecido"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="p-1.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:text-sec transition-all cursor-pointer flex-1 sm:flex-initial text-center"
                      title="Carregar de volta para edição"
                    >
                      Carregar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="p-1.5 bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg text-slate-400 hover:text-rose-600 transition-all cursor-pointer flex-1 sm:flex-initial flex items-center justify-center"
                      title="Remover do histórico"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expanded content */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/50 space-y-3 text-xs">
                    <div>
                      <span className="font-bold text-slate-500 block mb-1 uppercase tracking-wider text-[10px]">Prompt Original:</span>
                      <p className="bg-white p-2.5 rounded-lg border border-slate-200 text-slate-600 break-words whitespace-pre-wrap">
                        {item.originalPrompt}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sec block uppercase tracking-wider text-[10px]">Prompt Enriquecido:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadMarkdownFile({
                              originalPrompt: item.originalPrompt,
                              enrichedPrompt: item.enrichedPrompt,
                              explanation: item.explanation,
                              modelUsed: item.options.model || "gemini-3.5-flash",
                              persona: item.options.persona,
                              tone: item.options.tone,
                              format: item.options.format
                            }, `prompt-historico-${item.id}.md`)}
                            className="text-[10px] text-accent hover:underline flex items-center gap-1 cursor-pointer font-bold"
                          >
                            <Download className="w-3 h-3" />
                            Salvar .md
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(item.enrichedPrompt, item.id + "-exp")}
                            className="text-[10px] text-sec hover:underline flex items-center gap-1 cursor-pointer font-bold"
                          >
                            {copiedId === (item.id + "-exp") ? "Copiado!" : "Copiar Completo"}
                          </button>
                        </div>
                      </div>
                      <p className="bg-white p-3 rounded-lg border border-slate-200 text-sec break-words font-mono text-[11px] leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap">
                        {item.enrichedPrompt}
                      </p>
                    </div>

                    {item.explanation && (
                      <div>
                        <span className="font-bold text-sec block mb-1 uppercase tracking-wider text-[10px]">O que foi melhorado? (Explicação Técnica):</span>
                        <p className="text-slate-600 leading-relaxed bg-accent-light border border-accent-border p-2.5 rounded-lg">
                          {item.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
