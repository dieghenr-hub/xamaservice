export interface ResultadoFiltroContato {
  bloqueado: boolean;
  motivo?: string;
}

const PADROES_PROIBIDOS: Array<{ regex: RegExp; motivo: string }> = [
  {
    regex: /(?:\D*\d){8,}/,
    motivo: "sequência numérica compatível com telefone",
  },
  {
    regex: /\b(?:\(?0?\d{2}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}\b/,
    motivo: "formato de telefone ou celular",
  },
  {
    regex: /\b(whats?app?|zap|insta(?:gram)?|face(?:book)?|telegram|fone|telefone|celular|numero|número|ligar|chama\s+no|meu\s+zap)\b/i,
    motivo: "menção a contato externo ou rede social",
  },
  {
    regex: /(?:@[a-zA-Z0-9._]{2,}|https?:\/\/|www\.|wa\.me\/|t\.me\/|instagram\.com)/i,
    motivo: "arroba de rede social ou link externo",
  },
];

export function avaliarMensagemChat(texto: string): ResultadoFiltroContato {
  const limpo = texto.trim();
  if (!limpo) {
    return { bloqueado: false };
  }

  const normalizado = limpo
    .replace(/[oO]/g, "0")
    .replace(/[lI|]/g, "1");

  for (const regra of PADROES_PROIBIDOS) {
    if (regra.regex.test(limpo) || regra.regex.test(normalizado)) {
      return { bloqueado: true, motivo: regra.motivo };
    }
  }

  return { bloqueado: false };
}