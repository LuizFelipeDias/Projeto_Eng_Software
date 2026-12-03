# Relatório de Code Smells — CloudVault

Análise do código gerado pelo agente (Claude Code) na Sprint 2, segundo Sommerville (2019, p. 254) e Fowler. Cada refatoração foi feita **sem mudar comportamento**, com a suíte rodando antes e depois.

## Refatorações aplicadas

### 1. Código duplicado + método longo nos services (RF-07)
* **Onde (antes):** commit `0d33c86`, `backend/src/services/file-service.ts` (`upload`, `rename`, `delete`) e `backend/src/services/processing-service.ts` (`process`).
* **Smell:**
  * *Código duplicado:* os 4 métodos montavam o `HistoryEntry` à mão (`eventId = timestamp#uuid`, `timestamp`, `append`). Mudar o formato do evento exigiria editar 4 lugares, e esquecer um quebraria o RF-07 em silêncio.
  * *Método longo:* `upload` tinha cerca de 50 linhas com 5 responsabilidades (validar, montar registro, gravar com rollback, registrar histórico, publicar na fila).
* **Refatoração (commit `d335549`):**
  * *Extract Class:* `HistoryRecorder` (`services/history-recorder.ts`) passou a ser o único lugar que monta e grava eventos. Isso também virou regra do ADR-002 nas instruções dos agentes.
  * *Extract Function:* `validateUpload` (`services/upload-validation.ts`).
  * *Extract Method:* `newRecord`, `storeWithRollback`, `enqueueForProcessing`. `upload` ficou com 12 linhas que leem como o fluxo da mini-spec.
* **Testes:** `npm test` → 30 passed antes e 30 passed depois.

### 2. Código duplicado no controller
* **Onde (antes):** commit `7e242a2`, `backend/src/controllers/file-controller.ts`.
* **Smell:** as 7 rotas repetiam `try { ... } catch (err) { next(err); }`. Uma rota nova sem o bloco deixaria a promessa rejeitada sem resposta.
* **Refatoração (commit `f7f3d3a`):** wrapper `handle()`, que encaminha qualquer rejeição ao `errorHandler`.
* **Testes:** `npm test` → 42 passed antes e 42 passed depois.

## Smells identificados e não refatorados (decisão do grupo)
| Smell | Onde | Por que ficou |
| :--- | :--- | :--- |
| Componente grande (*God component*) | `frontend/src/App.tsx` (~190 linhas: upload, tabela, modal, histórico) | Funciona e está testado. Dividir em `UploadForm`, `FileTable` e `HistoryPanel` é o próximo passo se a tela crescer. |
| `Scan` na listagem | `adapters/aws/dynamo-metadata-repository.ts` | Fica isolado no adapter. Com volume real, trocar por GSI em `status` sem tocar nos services (é o ganho do ADR-001). |
| Escrita não transacional (metadado + histórico) | `FileService.upload` | Registrado como consequência no ADR-002 e como item 11 do backlog. |

## Problemas que o agente gerou e foram corrigidos antes do commit
Registrados também em [registro-ia.md](registro-ia.md):
* `InMemoryStorageAdapter.put` sem o parâmetro `contentType` da interface (o teste do worker não compilava).
* Testes do front-end sem `cleanup` entre casos (elementos duplicados no DOM).
* `setState` síncrono dentro de `useEffect`, recusado pelo lint do `react-hooks`.
