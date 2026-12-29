/**
 * utilitários de engenharia de prompt para higienização e compressão de tokens
 */

// Stop words comuns em português que podem ser removidas sem perda de significado semântico para LLMs
const PT_STOP_WORDS = new Set([
  "o", "a", "os", "as", "um", "uma", "uns", "umas",
  "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas",
  "por", "para", "com", "ao", "aos", "pelo", "pela", "pelos", "pelas",
  "um", "uns", "uma", "umas", "me", "te", "se", "lhe", "nos", "vos",
  "este", "esta", "estes", "estas", "esse", "essa", "esses", "essas",
  "aquele", "aquela", "aqueles", "aquelas", "isto", "isso", "aquilo"
]);

// Stop words comuns em inglês
const EN_STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "of", "for", "by", "with", "at", "from", "to",
  "in", "on", "at", "about", "against", "between", "into", "through", "during", "before", "after",
  "above", "below", "to", "of", "until", "while", "this", "that", "these", "those"
]);

interface RedactedItem {
  original: string;
  placeholder: string;
  fictional: string;
}

export interface SanitizationResult {
  text: string;
  foundItemsCount: number;
  details: { type: string; original: string; replaced: string }[];
}

/**
 * Identifica e higieniza dados sensíveis (CPF, Email, Telefone, Cartão de Crédito, Chaves de API)
 * @param text Texto do prompt original
 * @param mode "placeholder" (ex: [CPF_1]) | "fictional" (ex: 123.456.789-00) | "remove" (apaga)
 */
export function sanitizeSensitiveData(text: string, mode: "placeholder" | "fictional" | "remove"): SanitizationResult {
  let resultText = text;
  const details: { type: string; original: string; replaced: string }[] = [];
  let counter = 1;

  // 1. E-mails
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const emails = text.match(emailRegex) || [];
  const uniqueEmails = Array.from(new Set(emails));
  
  uniqueEmails.forEach((email) => {
    let replacement = "";
    if (mode === "placeholder") {
      replacement = `[EMAIL_${counter++}]`;
    } else if (mode === "fictional") {
      replacement = `usuario_ficticio${counter++}@exemplo.com.br`;
    } else {
      replacement = "";
    }
    resultText = resultText.replaceAll(email, replacement);
    details.push({ type: "E-mail", original: email, replaced: replacement || "[Removido]" });
  });

  // 2. CPFs (com e sem pontuação)
  const cpfRegex = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{11}\b/g;
  const cpfs = text.match(cpfRegex) || [];
  const uniqueCpfs = Array.from(new Set(cpfs)).filter(cpf => {
    // Filtra para evitar que números comuns de 11 dígitos sejam pegos por engano se não parecerem CPF
    if (cpf.length === 11) {
      return /^[0-9]+$/.test(cpf);
    }
    return true;
  });

  uniqueCpfs.forEach((cpf) => {
    let replacement = "";
    if (mode === "placeholder") {
      replacement = `[CPF_${counter++}]`;
    } else if (mode === "fictional") {
      replacement = `123.456.789-00`;
    } else {
      replacement = "";
    }
    resultText = resultText.replaceAll(cpf, replacement);
    details.push({ type: "CPF", original: cpf, replaced: replacement || "[Removido]" });
  });

  // 3. Telefones Brasileiros (Ex: (11) 99999-9999, +55 11 99999-9999, 11999999999)
  const phoneRegex = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-.\s]?\d{4}\b/g;
  const phones = text.match(phoneRegex) || [];
  const uniquePhones = Array.from(new Set(phones)).filter(p => p.replace(/[-.\s()+]/g, "").length >= 8);

  uniquePhones.forEach((phone) => {
    let replacement = "";
    if (mode === "placeholder") {
      replacement = `[TELEFONE_${counter++}]`;
    } else if (mode === "fictional") {
      replacement = `(11) 98765-4321`;
    } else {
      replacement = "";
    }
    resultText = resultText.replaceAll(phone, replacement);
    details.push({ type: "Telefone", original: phone, replaced: replacement || "[Removido]" });
  });

  // 4. Cartões de Crédito
  const creditCardRegex = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;
  const cards = text.match(creditCardRegex) || [];
  const uniqueCards = Array.from(new Set(cards));

  uniqueCards.forEach((card) => {
    let replacement = "";
    if (mode === "placeholder") {
      replacement = `[CARTAO_CREDITO_${counter++}]`;
    } else if (mode === "fictional") {
      replacement = `4000 1234 5678 9010`;
    } else {
      replacement = "";
    }
    resultText = resultText.replaceAll(card, replacement);
    details.push({ type: "Cartão de Crédito", original: card, replaced: replacement || "[Removido]" });
  });

  // 5. API Keys, Senhas ou Tokens Comuns (Ex: api_key="sk-...", senha: 12345)
  const secretRegex = /(?:api_key|apikey|secret|password|senha|token|key)\s*[:=]\s*["']?[a-zA-Z0-9_\-]{12,}["']?/gi;
  const secrets = text.match(secretRegex) || [];
  const uniqueSecrets = Array.from(new Set(secrets));

  uniqueSecrets.forEach((secret) => {
    let replacement = "";
    const labelMatch = secret.match(/(?:api_key|apikey|secret|password|senha|token|key)\s*[:=]\s*/i);
    const label = labelMatch ? labelMatch[0] : "";

    if (mode === "placeholder") {
      replacement = `${label}[CHAVE_OCULTA_${counter++}]`;
    } else if (mode === "fictional") {
      replacement = `${label}"CHAVE_MOCK_XYZ123"`;
    } else {
      replacement = "";
    }
    resultText = resultText.replaceAll(secret, replacement);
    details.push({ type: "Segredo/Chave API", original: secret, replaced: replacement || "[Removido]" });
  });

  return {
    text: resultText,
    foundItemsCount: details.length,
    details
  };
}

/**
 * Executa compressão estrutural e linguística do prompt para reduzir os tokens de entrada
 * @param text Texto de entrada
 * @param intensity "basic" (remove espaços/linhas extras) | "smart" (remove stop words básicas) | "ultra" (telegrafado, remove tudo o que é redundante)
 */
export function compressPrompt(text: string, intensity: "basic" | "smart" | "ultra"): { text: string; tokenReductionEst: number } {
  const originalLength = text.length;
  if (!text || !text.trim()) return { text, tokenReductionEst: 0 };

  let processed = text;

  // 1. Sempre limpa espaços e linhas vazias duplicadas (Basic)
  processed = processed.replace(/[ \t]+/g, " "); // compacta espaços múltiplos em um só
  processed = processed.replace(/\n\s*\n+/g, "\n\n"); // compacta quebras de linha triplas em duplas
  processed = processed.trim();

  if (intensity === "basic") {
    const reduction = Math.max(0, Math.round(((originalLength - processed.length) / originalLength) * 100));
    return {
      text: processed,
      tokenReductionEst: reduction > 0 ? reduction : 2
    };
  }

  // 2. Smart (Remove stop-words irrelevantes)
  if (intensity === "smart" || intensity === "ultra") {
    const words = processed.split(/(\s+)/); // Preserva os delimitadores de espaços
    const filteredWords = words.map(part => {
      // Se for espaço em branco, mantém intacto
      if (/^\s+$/.test(part)) return part;
      
      const cleanWord = part.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, "");
      
      // Se a palavra limpa for uma stop-word, removemos do fluxo (retornando vazio)
      if (PT_STOP_WORDS.has(cleanWord) || EN_STOP_WORDS.has(cleanWord)) {
        return "";
      }
      return part;
    });

    processed = filteredWords.join("").replace(/\s+/g, " ").trim();
  }

  // 3. Ultra (Compactação agressiva de sintaxe telegrafada para o modelo)
  if (intensity === "ultra") {
    // Reduz conectivos, preposições restantes, e pronomes
    // Transforma frases explicativas em termos diretos que IAs entendem perfeitamente.
    const aggressiveWords = ["por favor", "escreva um", "gostaria de", "crie um", "preciso de", "ajude-me a", "poderia", "por gentileza"];
    aggressiveWords.forEach(phrase => {
      const regex = new RegExp(phrase, "gi");
      processed = processed.replace(regex, "");
    });
    
    // Compacta espaços finais gerados pela limpeza agressiva
    processed = processed.replace(/[ \t]+/g, " ").trim();
  }

  // Garante pelo menos alguma higienização de quebras de linha
  processed = processed.replace(/\s+/g, " ").trim();

  const finalLength = processed.length;
  const percentageEst = Math.max(5, Math.round(((originalLength - finalLength) / originalLength) * 100));

  return {
    text: processed,
    tokenReductionEst: isNaN(percentageEst) ? 0 : percentageEst
  };
}
