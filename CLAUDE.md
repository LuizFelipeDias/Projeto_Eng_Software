# CloudVault — Instruções para o Claude Code

O projeto usa as mesmas regras para o Copilot e para o Claude Code. Fonte única:
@.github/copilot-instructions.md

## Contexto obrigatório antes de implementar
- Requisitos: @specs/requisitos.md
- Histórias e backlog: @specs/backlog.md
- Critérios de aceitação: @docs/plano-de-teste.md
- Decisões de arquitetura: @docs/adr/ADR-001-arquitetura-camadas-localstack.md e @docs/adr/ADR-002-historico-de-alteracoes.md
- Fluxo de branches e PRs: @docs/convencao-versionamento.md

## Regras de trabalho
1. Uma história do backlog por sessão. Se o número da história ou os critérios de aceitação não forem informados, pergunte antes de começar.
2. TDD: escreva o teste, rode `npm test` e mostre que ele falha; só então implemente o mínimo para passar.
3. Nunca importe `@aws-sdk/*` fora de `backend/src/adapters/aws/` (ADR-001, RNF-03). Criação, edição e exclusão de arquivo registram evento no histórico (ADR-002).
4. Credenciais apenas fictícias (`test`/`test`, endpoint `http://localhost:4566`). Nunca leia, exiba nem commite `.env` ou o `LOCALSTACK_AUTH_TOKEN`.
5. Antes de concluir: `npm run lint` e `npm test` passando no pacote alterado.
6. Nunca faça merge, push na `main` ou `git push --force`. Trabalhe na branch da tarefa.
7. Ao terminar: liste os arquivos alterados, os comandos executados e qualquer desvio da spec, para o registro em `docs/registro-ia.md`.

## Claude Code local × sessão na nuvem (claude.ai/code)
- **Local (terminal na sua máquina):** tem Docker; rode também os testes de integração com o LocalStack (`docker compose up -d`).
- **Nuvem:** o container pode não ter Docker. Rode só os testes unitários (`InMemory*`) e registre no relatório que a integração não foi executada.
- A nuvem cria branches `claude/...`. Antes do PR, renomeie para o padrão `feat/<id-historia>-descricao-curta` (`git branch -m`) ou cite a história no título do PR.

## Agentes do projeto (Claude Code)
- `implementador` (`.claude/agents/implementador.md`): implementa uma história com TDD.
- `revisor` (`.claude/agents/revisor.md`): emite parecer sobre o diff, sem editar arquivos.

A decisão de integrar código é sempre de um integrante humano, que responde pelo que entra na `main`.
