# Mudança Surpresa — Histórico de Alterações (Exercício B02E05)

**Grupo:** Luiz Felipe Dias de Araujo, Gustavo Mioduski Rodrigues, Samuel da Rocha · **Sistema:** CloudVault

Este documento registra a **decisão** de como o CloudVault absorve a mudança: solicitação → análise de impacto → planejamento → implementação (Sommerville, 2019, Fig. 9.4). Arquivos ligados: spec em [specs/requisitos.md](../specs/requisitos.md) (RF-07, RNF-05, RNF-06), decisão em [ADR-002](adr/ADR-002-historico-de-alteracoes.md), backlog em [specs/backlog.md](../specs/backlog.md).

## A1. Solicitação de mudança
| Campo | Valor |
| :--- | :--- |
| Texto | "Toda criação, edição ou exclusão registra **quem**, **quando** e **o que mudou**, e o histórico pode ser **consultado**." |
| Data | 27/11/2026 (aula B02A05) |
| Tipo (Sommerville, 2019, p. 235) | **Aperfeiçoamento do sistema** |
| Justificativa do tipo | O sistema já funcionava conforme a spec; a mudança acrescenta um requisito novo (rastreabilidade das operações), não corrige defeito nem adapta o software a outra plataforma. |

### Como o grupo interpretou o pedido no CloudVault
| Termo do pedido | No CloudVault |
| :--- | :--- |
| Criação | Upload de arquivo (`POST /api/files`) |
| Edição | Renomear arquivo (`PATCH /api/files/{id}`, operação nova) e mudança de status pelo worker (`PENDENTE` → `PROCESSADO`/`ERRO`) |
| Exclusão | `DELETE /api/files/{id}` |
| Quem | Cabeçalho `X-User` enviado pelo front-end (`anonimo` se ausente); `worker` para o processamento. Não há login no escopo |
| Quando | `timestamp` ISO-8601 em UTC |
| O que mudou | `changes: { campo: { before, after } }` |
| Consultado | `GET /api/files/{id}/history` e botão "Histórico" na tela, inclusive depois da exclusão |

## A2. Análise de impacto pela rastreabilidade
Uma linha por requisito da spec (Pressman e Maxim, 2021, seção 17.4.2). "Novo?" indica se o requisito foi criado pela mudança.

| RF/RNF | O que muda | Testes afetados | Componentes / arquivos | Novo? |
| :--- | :--- | :--- | :--- | :--- |
| RF-01 Upload | Passa a gravar evento `CRIACAO` com autor (`X-User`) e campos criados; upload recusado não gera evento | `file-service.manage.test.ts` (RF-07 criação, upload recusado), `files.api.test.ts` (RF-07 X-User) | `services/file-service.ts` (`upload`), `controllers/file-controller.ts` (`actorFrom`), `frontend/src/App.tsx` (campo "Seu nome") | não |
| RF-02 Metadados | **Não muda.** O histórico fica em tabela própria e o item de `cloudvault-files` mantém os mesmos campos | `file-service.upload.test.ts` continua igual | — | não |
| RF-03 Fila e worker | Mudança de status vira evento `EDICAO` com `actor = worker` e `status.before/after` | `processing-service.test.ts` (RF-07 worker), `aws-adapters.int.test.ts` | `services/processing-service.ts` | não |
| RF-04 Listagem e filtro | **Não muda.** A listagem e o filtro não leem o histórico; o front-end só ganha botões novos na linha | `App.test.tsx` continua igual | `frontend/src/App.tsx` (apenas botões) | não |
| RF-05 Download | **Não muda.** Baixar não altera o arquivo, então não é criação, edição nem exclusão | sem mudança | — | não |
| RF-06 Exclusão | Passa a gravar `EXCLUSAO` com valores anteriores; o histórico **não** é apagado junto | `file-service.manage.test.ts` (RF-07 exclusão), `files.api.test.ts` | `services/file-service.ts` (`delete`) | não |
| RF-07 Histórico | Novo: registro de criação, edição (rename e status) e exclusão + consulta | `file-service.manage.test.ts`, `processing-service.test.ts`, `files.api.test.ts`, `aws-adapters.int.test.ts` | `domain/history.ts`, `adapters/history-repository.ts`, `adapters/in-memory/in-memory-history-repository.ts`, `adapters/aws/dynamo-history-repository.ts`, `services/history-recorder.ts`, `controllers/file-controller.ts` (PATCH, GET history), `frontend/src/App.tsx`, `frontend/src/api.ts` | **sim** |
| RNF-01 Desempenho do upload | O upload ganha mais uma escrita (evento). Medido de novo: continua dentro do limite | `upload-performance.int.test.ts` | `services/file-service.ts` | não |
| RNF-02 Ambiente em 1 comando | O init passa a criar a tabela `cloudvault-file-history`, e o healthcheck espera por ela | **sem teste automatizado** (verificação manual em `docs/resultados-testes.md`) | `infra/localstack/init-aws.sh`, `docker-compose.yml`, `.env.example` | não |
| RNF-03 Desacoplamento | **Não muda a regra**, mas o novo adapter precisa respeitá-la (`@aws-sdk` só em `adapters/aws/`) | lint `no-restricted-imports` + passo da CI | `backend/eslint.config.mjs`, `.github/workflows/ci.yml` | não |
| RNF-04 Sem segredos | **Não muda.** Nenhuma credencial nova; só a variável `DYNAMO_HISTORY_TABLE` | **sem teste automatizado** (varredura manual) | `.env.example` | não |
| RNF-05 Histórico só com acréscimo | Novo: nenhuma operação edita ou apaga eventos; a exclusão do arquivo preserva o histórico | `file-service.manage.test.ts` (consultável após excluir) | `adapters/history-repository.ts` (só `append`/`listByFile`), `adapters/aws/dynamo-history-repository.ts` (`attribute_not_exists`) | **sim** |
| RNF-06 Consulta do histórico em até 2 s | Novo: 1.000 eventos voltam completos com p95 ≤ 2 s | `files.api.test.ts` (RNF-06), `history-query-performance.int.test.ts` | `adapters/aws/dynamo-history-repository.ts` (paginação da `Query`) | **sim** |

### Métrica de rastreabilidade
* Requisitos na spec depois da mudança: **13** (RF-01 a RF-07, RNF-01 a RNF-06).
* Rastreados até **teste automatizado e código**: **11 de 13 (85%)**.
* **Não rastreados até teste:** RNF-02 (o tempo de 60 s depende do pull da imagem; verificado à mão) e RNF-04 (varredura de segredos manual). Próximo passo: um passo de *secret scanning* na CI para o RNF-04.

### O que a análise encontrou
Escrever o teste do RNF-06 antes de declarar o requisito atendido revelou um **defeito real**: `DynamoHistoryRepository.listByFile` não paginava a `Query`, e um histórico com mais de 1 MB voltava truncado (**818 de 1.000 eventos**). Ou seja, o critério de **consulta** do RF-07 falhava em históricos grandes. O teste falhando está no commit `61ce7e0` e a correção no `b2a24cd`.

## A3. Spec atualizada
Em [specs/requisitos.md](../specs/requisitos.md):
* **RF-07** com critérios separados para **criação, edição, exclusão e consulta**, todos verificáveis por teste.
* **RNF-05** (o histórico só aceita acréscimos), verificável pela interface do repositório e por teste.
* **RNF-06** (quantitativo): `GET /api/files/{id}/history` com 1.000 eventos retorna os 1.000, em ordem, com **p95 ≤ 2.000 ms** em 20 consultas no LocalStack. Medido: p50 = 166 ms, p95 = 293 ms.

## A4. ADR da mudança
[ADR-002 — Histórico de alterações em ponto central, somente acréscimo](adr/ADR-002-historico-de-alteracoes.md). Resumo da pergunta central:
* **Ponto central × espalhado:** a gravação é **central**. Um único componente, `HistoryRecorder`, monta e grava todo evento. A **chamada** fica em cada operação de service, porque só o service sabe quem fez e qual foi a intenção (renomear ou processar).
* **RNF que pesou:** RNF-05 (integridade: um único lugar que só faz `append`) e RNF-03 (o histórico tem que passar por uma porta Adapter testável sem Docker).
* **Custo assumido:** quem criar uma operação nova precisa lembrar de chamar o `HistoryRecorder` (há regra nas instruções dos agentes e no checklist do revisor), e as duas escritas não são transacionais.

## A5. Estimativa e encaixe no Sprint 2
**Estimativa** em pontos, o formato do backlog:

| Tarefa | Pontos estimados |
| :--- | :--- |
| Análise, spec e ADR-002 | 1 |
| Domínio, porta e `InMemory` + testes | 2 |
| Integração nos services (upload, rename, delete, worker) + testes | 3 |
| API (PATCH, GET history, X-User) + testes | 2 |
| Adapter DynamoDB + tabela no LocalStack | 2 |
| Front-end (nome, renomear, histórico) | 2 |
| RNF-06: teste de desempenho + correção da paginação | 2 |
| **Total** | **14 pontos** (12 na estimativa inicial + 2 do RNF-06, acrescentado nesta análise) |

**Efeito no backlog** ([specs/backlog.md](../specs/backlog.md)):
* **Entra:** item 9 (H7: histórico de alterações, RF-07, RNF-05 e RNF-06) no Sprint 2, como prioridade acima do item 8 (README), porque vale nota de produto e foi pedido pelo cliente (professor).
* **Sai ou é adiado:** itens 10 (autenticação real do autor) e 11 (escrita transacional metadado + histórico) viram débito técnico, fora do Sprint 2. Os itens 6, 7 e 8 foram mantidos.
* **Quem decidiu:** a decisão cabe ao Product Owner (Gustavo). Nesta entrega, o PO não revisou o PR a tempo, e a priorização foi registrada por Luiz Felipe (Arquiteto Técnico) em 03/12/2026. O PO pode confirmá-la ou revertê-la numa revisão posterior ou no próximo planejamento.

**Créditos do agente:**
* **Plano:** GitHub Copilot **Student** (gratuito pelo GitHub Education). Desde junho de 2026, o Copilot cobra por uso: cada plano tem uma cota mensal de *GitHub AI Credits*, e o plano Student dá acesso aos modelos por seleção automática. O saldo exato aparece em *GitHub → Settings → Copilot* na conta de cada integrante.
* **Reservado para a mudança:** 100% da cota mensal do Copilot Student dos 3 integrantes. O grupo decidiu não gastar créditos do Copilot nas Sprints 1 e 2 e deixar a cota para a mudança surpresa.
* **Usado na mudança:** **0 crédito do Copilot.** A cota de dezembro continua inteira para ajustes depois da prova.
* A implementação e esta análise foram feitas com o **Claude Code**, fora da cota do Copilot, conforme registrado em [docs/registro-ia.md](registro-ia.md).
