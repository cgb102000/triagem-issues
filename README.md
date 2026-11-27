# ✅ Triagem de Issues

[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-Triagem%20de%20Issues-2ea44f?logo=github)](https://github.com/marketplace/actions/triagem-de-issues) [![Testes](https://github.com/cgb102000/triagem-issues/actions/workflows/testes.yml/badge.svg)](https://github.com/cgb102000/triagem-issues/actions/workflows/testes.yml)

GitHub Action que faz o primeiro filtro de QA nas issues: quando alguém abre um bug sem **passos para reproduzir**, sem **versão** ou sem **resultado esperado x obtido**, ela comenta pedindo exatamente o que falta e coloca o rótulo `precisa-de-informacao`.

Quando a pessoa edita a issue e completa as informações, o rótulo sai sozinho e o comentário vira um agradecimento.

## Exemplo

> Olá @ana, obrigado por reportar! 👋
>
> Para conseguirmos reproduzir e corrigir mais rápido, edite a issue e inclua:
>
> - [ ] **Passos para reproduzir**: o que fazer, em ordem, para o problema acontecer (1., 2., 3. …)
> - [ ] **Versão**: a versão do projeto (e, se fizer diferença, do navegador, sistema ou app) em que aconteceu
>
> Assim que estiver completa, o rótulo `precisa-de-informacao` sai sozinho.

## Como usar

Crie `.github/workflows/triagem.yml` no seu repositório:

```yaml
name: Triagem de issues

on:
  issues:
    types: [opened, edited, reopened]

permissions:
  issues: write

jobs:
  triagem:
    runs-on: ubuntu-latest
    steps:
      - uses: cgb102000/triagem-issues@v1
```

Não precisa de secret: a Action usa o token automático do próprio workflow.

## Comentar com nome e avatar próprios (opcional)

Por padrão, o comentário sai como **github-actions**. Para ele sair com o nome e o avatar do seu bot, crie um GitHub App e passe o token dele para a Action. Não precisa de servidor:

1. Crie um GitHub App em *Settings → Developer settings → GitHub Apps*, com permissão **Issues: Read and write**, webhook desativado e o avatar que quiser.
2. Gere uma *private key* e instale o App no repositório.
3. No repositório, crie a variável `TRIAGEM_APP_ID` com o App ID e o secret `TRIAGEM_APP_PRIVATE_KEY` com o conteúdo do arquivo `.pem`.
4. Gere o token do App antes da Action:

```yaml
    steps:
      - name: Token do bot
        id: bot
        uses: actions/create-github-app-token@v3
        with:
          app-id: ${{ vars.TRIAGEM_APP_ID }}
          private-key: ${{ secrets.TRIAGEM_APP_PRIVATE_KEY }}

      - uses: cgb102000/triagem-issues@v1
        with:
          token: ${{ steps.bot.outputs.token }}
```

Este repositório usa assim: os comentários aqui saem como **triagem-de-issues-bot**.

## Opções

| Entrada | Padrão | Para que serve |
|---|---|---|
| `rotulo` | `precisa-de-informacao` | Rótulo das issues incompletas (criado automaticamente se não existir) |
| `verificar` | `passos,versao,esperado` | O que exigir |
| `ignorar-rotulos` | `enhancement,feature,question,documentation,duplicate` | Issues com esses rótulos não são analisadas |
| `idioma` | `pt` | `pt` ou `en` |

Exemplo em inglês, exigindo só passos e versão:

```yaml
      - uses: cgb102000/triagem-issues@v1
        with:
          idioma: en
          rotulo: needs-info
          verificar: passos,versao
```

## Como reconhece cada item

| Item | Considera presente quando o texto tem |
|---|---|
| Passos | "Passos para reproduzir", "Como reproduzir", "Steps to reproduce" ou uma lista numerada com 2+ itens |
| Versão | Um número de versão (`1.16.6`, `v2.3`) ou "versão:/version:" seguido de algo |
| Esperado x obtido | Uma menção ao esperado (esperado, deveria, expected, should) **e** ao que acontece (obtido, acontece, actual, instead…) |

Comentários HTML do template (`<!-- ... -->`) são ignorados, para o texto de exemplo do template não contar como preenchido. PRs, bots e issues com rótulos da lista de ignorar ficam de fora. O comentário é sempre o mesmo, editado no lugar, sem acumular mensagens.

## Desenvolvimento

Sem dependências: Node 24 com `fetch` nativo e a API REST do GitHub.

- `src/analise.js`: o que falta e o texto dos comentários (lógica pura, coberta por testes)
- `src/index.js`: lê o evento e comenta/rotula pela API
- `test/`: testes com `node:test`

```bash
npm test
```

## Licença

MIT
