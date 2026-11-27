// Lógica pura da triagem: lê o texto da issue e diz o que está faltando.
// Sem rede e sem GitHub, por isso é coberta por testes.

export const MARCADOR = '<!-- triagem-issues -->';

// Cada verificação: como reconhecer no texto e como pedir quando falta
export const VERIFICACOES = {
  passos: {
    presente(texto) {
      const titulo = /passos?\s+(para|de|pra)\s+reproduzir|como\s+reproduzir|reprodu[çc][ãa]o|steps?\s+to\s+reproduce|to\s+reproduce|reproduction|repro\s+steps/i;
      const itensNumerados = texto.match(/^\s*\d+\s*[.)-]\s+\S/gm) ?? [];
      return titulo.test(texto) || itensNumerados.length >= 2;
    },
    pt: '**Passos para reproduzir**: o que fazer, em ordem, para o problema acontecer (1., 2., 3. …)',
    en: '**Steps to reproduce**: what to do, in order, to make the problem happen (1., 2., 3. …)',
  },
  versao: {
    presente(texto) {
      return /\bv?\d+\.\d+(\.\d+)?\b/.test(texto) || /\b(vers[ãa]o|version)\s*[:=]?\s*\S+/i.test(texto);
    },
    pt: '**Versão**: a versão do projeto (e, se fizer diferença, do navegador, sistema ou app) em que aconteceu',
    en: '**Version**: the project version (and browser, OS or app version if relevant) where it happened',
  },
  esperado: {
    presente(texto) {
      const esperado = /esperad[oa]|expected|deveria|should/i.test(texto);
      const obtido = /obtid[oa]|actual|atualmente|acontece|happens?|instead|em vez|ao inv[ée]s|but\s+it|mas\s+(ele|ela|o|a)?/i.test(texto);
      return esperado && obtido;
    },
    pt: '**Resultado esperado x obtido**: o que deveria acontecer e o que acontece de fato',
    en: '**Expected vs. actual result**: what should happen and what actually happens',
  },
};

export function lerLista(texto) {
  return String(texto || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function analisarIssue({ titulo = '', corpo = '' }, verificar = Object.keys(VERIFICACOES)) {
  const texto = `${titulo}\n${corpo || ''}`.replace(/<!--[\s\S]*?-->/g, '');
  const faltando = verificar.filter((nome) => VERIFICACOES[nome] && !VERIFICACOES[nome].presente(texto));
  return { faltando, completa: faltando.length === 0 };
}

export function deveIgnorar({ ehPullRequest, rotulos = [], autorEhBot }, ignorarRotulos = []) {
  if (ehPullRequest || autorEhBot) return true;
  const ignorar = new Set(ignorarRotulos.map((r) => r.toLowerCase()));
  return rotulos.some((r) => ignorar.has(r.toLowerCase()));
}

export function mensagemFaltando(faltando, { autor, idioma = 'pt', rotulo }) {
  const itens = faltando.map((nome) => `- [ ] ${VERIFICACOES[nome][idioma] ?? VERIFICACOES[nome].pt}`).join('\n');
  if (idioma === 'en') {
    return `${MARCADOR}
Hi @${autor}, thanks for the report! 👋

To help us reproduce and fix it faster, please edit the issue and add:

${itens}

Once it's there, the \`${rotulo}\` label is removed automatically.`;
  }
  return `${MARCADOR}
Olá @${autor}, obrigado por reportar! 👋

Para conseguirmos reproduzir e corrigir mais rápido, edite a issue e inclua:

${itens}

Assim que estiver completa, o rótulo \`${rotulo}\` sai sozinho.`;
}

export function mensagemCompleta({ idioma = 'pt' }) {
  return idioma === 'en'
    ? `${MARCADOR}\n✅ Thanks! The issue now has everything needed for triage.`
    : `${MARCADOR}\n✅ Obrigado! A issue agora tem tudo o que é preciso para a triagem.`;
}

/**
 * Decide o que fazer, sem executar nada.
 * @returns {{ acao: 'ignorar'|'pedir'|'agradecer'|'nada', faltando: string[] }}
 */
export function decidir({ analise, temRotulo, temComentario }) {
  if (!analise.completa) return { acao: 'pedir', faltando: analise.faltando };
  if (temRotulo || temComentario) return { acao: 'agradecer', faltando: [] };
  return { acao: 'nada', faltando: [] };
}
