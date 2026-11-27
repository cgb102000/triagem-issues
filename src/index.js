// Ponto de entrada da Action: lê o evento, analisa a issue e comenta/rotula pela API do GitHub
import { readFile } from 'node:fs/promises';
import {
  MARCADOR, analisarIssue, decidir, deveIgnorar, lerLista, mensagemCompleta, mensagemFaltando,
} from './analise.js';

const entrada = (nome, padrao = '') => (process.env[`INPUT_${nome.toUpperCase()}`] ?? '').trim() || padrao;

const token = entrada('token');
const rotulo = entrada('rotulo', 'precisa-de-informacao');
const verificar = lerLista(entrada('verificar', 'passos,versao,esperado'));
const ignorarRotulos = lerLista(entrada('ignorar-rotulos', 'enhancement,feature,question,documentation,duplicate'));
const idioma = entrada('idioma', 'pt') === 'en' ? 'en' : 'pt';

const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const repo = process.env.GITHUB_REPOSITORY;

async function github(metodo, caminho, corpo) {
  const resposta = await fetch(`${API}/repos/${repo}${caminho}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'triagem-issues',
      ...(corpo ? { 'Content-Type': 'application/json' } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = new Error(`GitHub ${resposta.status} em ${metodo} ${caminho}: ${dados?.message ?? ''}`);
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

async function garantirRotulo() {
  try {
    await github('GET', `/labels/${encodeURIComponent(rotulo)}`);
  } catch (erro) {
    if (erro.status !== 404) throw erro;
    await github('POST', '/labels', {
      name: rotulo,
      color: 'fbca04',
      description: idioma === 'en' ? 'Missing information for triage' : 'Faltam informações para a triagem',
    });
    console.log(`Rótulo "${rotulo}" criado.`);
  }
}

async function main() {
  if (!token) throw new Error('Informe o token (o padrão é ${{ github.token }}).');
  const evento = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const issue = evento.issue;
  if (!issue) {
    console.log('Evento sem issue, nada a fazer.');
    return;
  }

  const rotulos = issue.labels.map((l) => (typeof l === 'string' ? l : l.name));
  if (deveIgnorar({
    ehPullRequest: Boolean(issue.pull_request),
    rotulos: rotulos.filter((r) => r !== rotulo),
    autorEhBot: issue.user?.type === 'Bot',
  }, ignorarRotulos)) {
    console.log(`Issue #${issue.number} ignorada (PR, bot ou rótulo da lista de ignorar).`);
    return;
  }

  const analise = analisarIssue({ titulo: issue.title, corpo: issue.body }, verificar);
  const comentarios = await github('GET', `/issues/${issue.number}/comments?per_page=100`);
  const meu = comentarios.find((c) => c.body?.startsWith(MARCADOR));
  const temRotulo = rotulos.includes(rotulo);
  const { acao, faltando } = decidir({ analise, temRotulo, temComentario: Boolean(meu) });
  console.log(`Issue #${issue.number}: ${acao}${faltando.length ? ` (falta: ${faltando.join(', ')})` : ''}`);

  if (acao === 'pedir') {
    const texto = mensagemFaltando(faltando, { autor: issue.user.login, idioma, rotulo });
    if (meu) {
      if (meu.body !== texto) await github('PATCH', `/issues/comments/${meu.id}`, { body: texto });
    } else {
      await github('POST', `/issues/${issue.number}/comments`, { body: texto });
    }
    if (!temRotulo) {
      await garantirRotulo();
      await github('POST', `/issues/${issue.number}/labels`, { labels: [rotulo] });
    }
  } else if (acao === 'agradecer') {
    if (temRotulo) await github('DELETE', `/issues/${issue.number}/labels/${encodeURIComponent(rotulo)}`);
    const texto = mensagemCompleta({ idioma });
    if (meu && meu.body !== texto) await github('PATCH', `/issues/comments/${meu.id}`, { body: texto });
  }
}

main().catch((erro) => {
  console.log(`::error::${erro.message}`);
  process.exit(1);
});
