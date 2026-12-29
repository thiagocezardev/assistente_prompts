export interface EnrichmentOptions {
  persona: string;
  customPersonaText: string;
  cognitive: boolean;
  dosAndDonts: boolean;
  customDos: string;
  customDonts: string;
  format: string;
  fewShot: boolean;
  tone: string;
  verbosity: string;
  model?: string;
}

export interface PromptHistoryItem {
  id: string;
  originalPrompt: string;
  enrichedPrompt: string;
  explanation: string;
  options: EnrichmentOptions;
  createdAt: string;
}

export const PERSONA_OPTIONS = [
  { value: "expert", label: "Especialista Geral", description: "Injeta sabedoria técnica e autoridade." },
  { value: "writer", label: "Redator Profissional", description: "Foca em clareza, fluxo de leitura e impacto comercial." },
  { value: "developer", label: "Arquiteto de Software", description: "Perfeito para código, depuração e lógica computacional." },
  { value: "critic", label: "Crítico Rigoroso", description: "Questiona premissas, aponta falhas e otimiza falhas de lógica." },
  { value: "teacher", label: "Educador Didático", description: "Explica termos difíceis e divide o assunto em passos intuitivos." },
  { value: "analyst", label: "Analista de Dados", description: "Abordagem estatística, focada em métricas e tomada de decisão estruturada." },
  { value: "custom", label: "Persona Personalizada...", description: "Escreva seu próprio papel e contexto de atuação." }
];

export const COGNITIVE_STRATEGIES = [
  { id: "step-by-step", label: "Passo a Passo", description: "Instrui o modelo a resolver em partes sequenciais para evitar erros lógicos." },
  { id: "deep-breath", label: "Respire Fundo", description: "Utiliza a técnica clássica de assertividade ('Respire fundo e trabalhe com calma')." },
  { id: "chain-of-thought", label: "Cadeia de Pensamento", description: "Exige que o modelo mostre o raciocínio oculto (raciocínio interno) antes da resposta." },
  { id: "first-principles", label: "Primeiros Princípios", description: "Ordena a análise do problema de forma conceitual fundamental." }
];

export const FORMAT_OPTIONS = [
  { value: "markdown", label: "Markdown Rico", description: "Usa títulos, tabelas, blocos de citação e listas para máxima legibilidade." },
  { value: "json", label: "JSON Estruturado", description: "Garante chaves e valores previsíveis ideais para chamadas de API ou integrações." },
  { value: "bullet-list", label: "Tópicos Pontuais", description: "Foca em respostas curtas e fáceis de ler de forma direta." },
  { value: "comparison-table", label: "Tabela Comparativa", description: "Organiza prós/contras, colunas de dados ou classificações em tabelas." },
  { value: "plain-text", label: "Texto Corrido", description: "Parágrafos limpos sem marcação visual excessiva." }
];

export const TONE_OPTIONS = [
  { value: "analytical", label: "Analítico & Neutro", description: "Fatos, dados objetivos e total neutralidade." },
  { value: "creative", label: "Criativo & Inspirador", description: "Pensamento fora da caixa, analogias e metáforas ricas." },
  { value: "empathetic", label: "Empático & Compreensivo", description: "Sensibilidade ao contexto humano, ideal para suporte ou conselhos." },
  { value: "direct", label: "Direto & Objetivo", description: "Sem rodeios, focado em ir direto ao ponto com pragmatismo." },
  { value: "enthusiastic", label: "Entusiasta & Persuasivo", description: "Energia alta, ideal para marketing, discursos e vendas." }
];

export const VERBOSITY_OPTIONS = [
  { value: "concise", label: "Conciso & Sintético", description: "O menor número possível de palavras focando no essencial." },
  { value: "balanced", label: "Equilibrado", description: "O meio-termo ideal com profundidade suficiente e clareza." },
  { value: "detailed", label: "Extenso & Detalhado", description: "Explicações profundas, cobrindo ramificações e cenários alternativos." }
];

export const MODEL_OPTIONS: { value: string; label: string; badge: string; description: string; requiresUserKey?: boolean }[] = [
  { value: "gemini-3.5-flash", label: "Gemini 3.5 Flash", badge: "Padrão", description: "Rápido, inteligente e excelente para a maioria das tarefas." },
  { value: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (Preview)", badge: "Avançado", requiresUserKey: true, description: "Ideal para raciocínio complexo. Disponível com a sua própria chave do Gemini." },
  { value: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite", badge: "Ultra Rápido", description: "Otimizado para baixa latência e velocidade máxima sob alta demanda." }
];

