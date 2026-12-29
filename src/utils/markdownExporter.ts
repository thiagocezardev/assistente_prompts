/**
 * utilitários para exportar prompts enriquecidos em formato Markdown (.md)
 */

interface ExportPromptParams {
  originalPrompt: string;
  enrichedPrompt: string;
  explanation?: string;
  modelUsed?: string;
  persona?: string;
  tone?: string;
  format?: string;
}

/**
 * Gera o conteúdo do arquivo .md a partir das informações do prompt
 */
export function generateMarkdownContent({
  originalPrompt,
  enrichedPrompt,
  explanation,
  modelUsed,
  persona,
  tone,
  format,
}: ExportPromptParams): string {
  let content = `# Prompt Enriquecido - Engenharia de Prompt\n\n`;

  // Meta information block
  content += `## 📋 Metadados do Enriquecimento\n`;
  if (modelUsed) content += `- **Modelo Utilizado:** \`${modelUsed}\`\n`;
  if (persona) content += `- **Persona Aplicada:** ${persona}\n`;
  if (tone) content += `- **Tom de Voz:** ${tone}\n`;
  if (format) content += `- **Formato de Saída:** ${format}\n`;
  content += `- **Data de Exportação:** ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}\n\n`;

  content += `## 💡 Prompt Original (Antes)\n`;
  content += `\`\`\`text\n${originalPrompt.trim()}\n\`\`\`\n\n`;

  content += `## 🚀 Prompt Enriquecido (Pronto para copiar & colar)\n`;
  content += `> Use este prompt enriquecido na sua ferramenta de preferência (Gemini, ChatGPT, Claude, etc.) para obter resultados de alta performance.\n\n`;
  content += `\`\`\`text\n${enrichedPrompt.trim()}\n\`\`\`\n\n`;

  if (explanation) {
    content += `## 🛠️ Mecânica Aplicada (Análise de Engenharia)\n`;
    content += `${explanation.trim()}\n\n`;
  }

  content += `---\n*Gerado via Otimizador Avançado de Prompts e Engenharia de Prompt (AI Studio)*\n`;

  return content;
}

/**
 * Aciona o download de um arquivo .md no navegador
 */
export function downloadMarkdownFile(params: ExportPromptParams, filename = "prompt-enriquecido.md") {
  try {
    const content = generateMarkdownContent(params);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Erro ao gerar ou baixar arquivo Markdown:", error);
    alert("Falha ao gerar arquivo Markdown para download.");
  }
}
