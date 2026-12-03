# Instruções do Agente — CloudVault

## Objetivo do Projeto
Sistema web de upload, processamento assíncrono e gerenciamento de arquivos simulando AWS (S3, DynamoDB, SQS) localmente via LocalStack, com back-end em Node.js (TypeScript/Express) e front-end em React. Specs em `specs/`, decisões em `docs/adr/`.

## Regra de Arquitetura (ADR-001)
* **Arquitetura em camadas:** `backend/src/controllers/` (HTTP) → `backend/src/services/` (regras de negócio) → `backend/src/adapters/` (portas) → `backend/src/adapters/aws/` (LocalStack/AWS). Testes usam `backend/src/adapters/in-memory/`.
* **Restrição rígida:** É PROIBIDO importar `@aws-sdk/*` fora de `backend/src/adapters/aws/`. O lint (`no-restricted-imports`) e a CI falham se isso acontecer.
* **Histórico (ADR-002, RF-07):** toda criação, edição ou exclusão de arquivo chama o `HistoryRecorder` no service. Nunca edite nem apague eventos do histórico.

## Comandos de Build, Teste e Lint
* Back-end: `cd backend && npm run lint && npm test` (integração com LocalStack: `npm run test:integration`)
* Front-end: `cd frontend && npm run lint && npm test && npm run build` (testes com Vitest)
* Infraestrutura local: `docker compose up -d`

## Convenções e Proibições
* **TDD:** Escreva o teste falhando antes de implementar a funcionalidade.
* **Nomes:** Arquivos em `kebab-case` (ex.: `file-service.ts`), classes/interfaces em `PascalCase`, variáveis/funções em `camelCase`.
* **Rastreabilidade:** cite o ID do requisito (`RF-01`, `RNF-01`...) no nome do teste e na mensagem do commit.
* **Padrão de projeto:** Adapter para toda integração com AWS; implementações `InMemory*` para testes unitários.
* **Proibido:** Commitar segredos/chaves reais da AWS, alterar código sem testes passando ou ignorar erros de lint com `eslint-disable` sem justificativa.

## Responsabilidade
Todo código gerado por agentes de IA só é integrado após revisão humana; o revisor humano que aprova e integra o PR responde pelo código integrado na `main`.
