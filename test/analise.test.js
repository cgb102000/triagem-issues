import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MARCADOR, analisarIssue, decidir, deveIgnorar, lerLista, mensagemCompleta, mensagemFaltando,
} from '../src/analise.js';

const completa = `
## Passos para reproduzir
1. Abrir o cadastro de produtos
2. Clicar em Salvar com o preço vazio

## Resultado esperado
Mensagem pedindo o preço.

## Resultado obtido
O sistema trava.

Versão: 1.16.6
`;

test('issue completa em português não tem pendências', () => {
  assert.deepEqual(analisarIssue({ titulo: 'Trava ao salvar', corpo: completa }), { faltando: [], completa: true });
});

test('issue completa no formato do template do GitHub em inglês', () => {
  const corpo = '### Steps to reproduce\nClick the button\n### What is expected?\nA modal\n### What is actually happening?\nNothing\n| antd | 5.20.3 |';
  assert.equal(analisarIssue({ corpo }).completa, true);
});

test('issue só com "não funciona" pede as três coisas', () => {
  assert.deepEqual(analisarIssue({ titulo: 'Bug', corpo: 'O botão não funciona' }).faltando, ['passos', 'versao', 'esperado']);
});

test('lista numerada conta como passos mesmo sem título', () => {
  const r = analisarIssue({ corpo: '1. abrir\n2. clicar\nDeveria salvar, mas ele trava. v2.3' });
  assert.equal(r.completa, true);
});

test('um item numerado sozinho não conta como passos', () => {
  assert.deepEqual(analisarIssue({ corpo: '1. abrir a tela' }, ['passos']).faltando, ['passos']);
});

test('esperado sem o obtido ainda pendente', () => {
  assert.deepEqual(analisarIssue({ corpo: 'O esperado é salvar.' }, ['esperado']).faltando, ['esperado']);
});

test('texto dentro de comentários HTML do template não conta', () => {
  const corpo = '<!-- Passos para reproduzir: 1. 2. 3. Versão: 1.0 -->\nNão salva';
  assert.deepEqual(analisarIssue({ corpo }, ['passos', 'versao']).faltando, ['passos', 'versao']);
});

test('só verifica o que foi pedido e ignora nomes desconhecidos', () => {
  assert.deepEqual(analisarIssue({ corpo: 'nada' }, ['versao', 'inexistente']).faltando, ['versao']);
});

test('corpo nulo (issue sem descrição) não quebra', () => {
  assert.equal(analisarIssue({ titulo: 'Erro', corpo: null }).completa, false);
});

test('ignora PRs, bots e rótulos da lista sem diferenciar maiúsculas', () => {
  assert.equal(deveIgnorar({ ehPullRequest: true }), true);
  assert.equal(deveIgnorar({ autorEhBot: true }), true);
  assert.equal(deveIgnorar({ rotulos: ['Enhancement'] }, ['enhancement']), true);
  assert.equal(deveIgnorar({ rotulos: ['bug'] }, ['enhancement']), false);
});

test('mensagem de pendência marca o comentário, cita o autor e lista o que falta', () => {
  const m = mensagemFaltando(['passos', 'versao'], { autor: 'ana', rotulo: 'precisa-de-informacao' });
  assert.ok(m.startsWith(MARCADOR));
  assert.match(m, /@ana/);
  assert.match(m, /- \[ \] \*\*Passos para reproduzir\*\*/);
  assert.match(m, /- \[ \] \*\*Versão\*\*/);
  assert.doesNotMatch(m, /esperado x obtido/);
  assert.match(m, /`precisa-de-informacao`/);
});

test('mensagens em inglês', () => {
  assert.match(mensagemFaltando(['versao'], { autor: 'bob', idioma: 'en', rotulo: 'needs-info' }), /Hi @bob[\s\S]*\*\*Version\*\*/);
  assert.match(mensagemCompleta({ idioma: 'en' }), /Thanks!/);
});

test('decidir: pede quando falta, agradece quando completou depois, não faz nada quando já veio completa', () => {
  const incompleta = { completa: false, faltando: ['versao'] };
  const ok = { completa: true, faltando: [] };
  assert.equal(decidir({ analise: incompleta, temRotulo: false, temComentario: false }).acao, 'pedir');
  assert.equal(decidir({ analise: ok, temRotulo: true, temComentario: true }).acao, 'agradecer');
  assert.equal(decidir({ analise: ok, temRotulo: false, temComentario: false }).acao, 'nada');
});

test('lerLista aceita vírgulas e quebras de linha', () => {
  assert.deepEqual(lerLista('passos, versao\nesperado,,'), ['passos', 'versao', 'esperado']);
});
