# Mudança Surpresa da Sprint 2 — Histórico de Alterações

## Pedido
> Toda criação, edição e exclusão deve registrar quem, quando e o que mudou, e o histórico deve poder ser consultado.

Virou o requisito **[RF-07](requisitos.md)** (com critérios de aceitação) e o **RNF-05** (o histórico só aceita novos eventos). A decisão de arquitetura está no **[ADR-002](../docs/adr/ADR-002-historico-de-alteracoes.md)**.

## Ambiguidades resolvidas pelo grupo
| Pergunta | Decisão |
| :--- | :--- |
| O que é "edição" se o sistema só fazia upload e exclusão? | Duas edições: o usuário **renomear** o arquivo (`PATCH /api/files/{id}`, nova funcionalidade) e o worker **mudar o status**. |
| "Quem", se não há login? | Autenticação está fora do escopo. O front-end envia o nome digitado no cabeçalho `X-User`; sem cabeçalho, grava `anonimo`; o worker grava `worker`. Esse risco fica registrado no backlog. |
| O histórico some quando o arquivo é excluído? | Não. Ele continua consultável, porque a exclusão é justamente o que mais precisa de rastro. |

## Análise de impacto
| Camada / artefato | Impacto | Arquivos |
| :--- | :--- | :--- |
| Spec | Novo RF-07 e RNF-05; H7 e item 9 no backlog | `specs/requisitos.md`, `specs/backlog.md` |
| Domínio | Novo tipo `HistoryEntry` (`CRIACAO`/`EDICAO`/`EXCLUSAO`, actor, timestamp, before/after) | `backend/src/domain/history.ts` |
| Adapters | Nova porta `HistoryRepository` + `InMemory` + DynamoDB | `backend/src/adapters/history-repository.ts`, `in-memory/`, `aws/dynamo-history-repository.ts` |
| Services | `FileService` (upload, rename, delete) e `ProcessingService` (status) passam a registrar eventos; novo `rename` | `backend/src/services/*` |
| Controller / API | `PATCH /api/files/{id}`, `GET /api/files/{id}/history`, leitura e validação de `X-User` | `backend/src/controllers/file-controller.ts` |
| Infra | Nova tabela `cloudvault-file-history` (chave `fileId` + `eventId`) | `infra/localstack/init-aws.sh`, `.env.example` |
| Front-end | Campo "Seu nome", botão Renomear, botão e painel de Histórico | `frontend/src/App.tsx`, `frontend/src/api.ts` |
| Testes | Testes unitários do histórico, API e integração | `backend/tests/**`, `frontend/src/App.test.tsx` |
| Riscos | `X-User` pode ser falsificado (sem autenticação); a escrita em duas tabelas não é transacional (ver ADR-002) | `specs/backlog.md` |

Fora do impacto: RF-01 a RF-06 continuam iguais. Só ganham o registro do evento.

## Estimativa
| Tarefa | Pontos |
| :--- | :--- |
| Spec, ADR-002 e análise | 1 |
| Domínio + porta + InMemory + testes | 2 |
| Integração nos services (upload, rename, delete, worker) + testes | 3 |
| API (PATCH, GET history, X-User) + testes | 2 |
| Adapter DynamoDB + tabela no LocalStack | 2 |
| Front-end (nome, renomear, histórico) | 2 |
| **Total** | **12 pontos (≈ 1 dia de dupla)** |
