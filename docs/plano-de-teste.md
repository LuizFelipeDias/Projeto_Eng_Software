# Plano de Teste — CloudVault

## 1. O que é testado
Upload e validação (`RF-01`), metadados (`RF-02`), fila e worker (`RF-03`), listagem e filtro (`RF-04`), download (`RF-05`), exclusão (`RF-06`), histórico de alterações (`RF-07`, `RNF-05`, `RNF-06`), latência do upload (`RNF-01`) e a regra de arquitetura (`RNF-03`).

## 2. Níveis de teste e onde estão
| Nível | Ferramenta | Arquivos | Roda na CI? |
| :--- | :--- | :--- | :--- |
| Unidade (services com `InMemory*`) | Jest | `backend/tests/unit/` | Sim |
| Sistema (API completa, sem Docker) | Jest + Supertest | `backend/tests/api/` | Sim |
| Componente (front-end) | Vitest + Testing Library | `frontend/src/*.test.ts(x)` | Sim |
| Integração (adapters reais) + desempenho | Jest contra LocalStack | `backend/tests/integration/` (`npm run test:integration`) | Não: exige o container; rodar antes do PR que mexer em `adapters/aws/` |
| Arquitetura (`RNF-03`) | ESLint `no-restricted-imports` + `grep` | `backend/eslint.config.mjs`, `.github/workflows/ci.yml` | Sim |
| Aceitação | Manual pelo PO no navegador | Roteiro na tabela abaixo | — |

## 3. TDD
Item #3 (H1) obrigatório. Evidência no histórico Git: os testes foram commitados falhando antes do código (`28c9bfe` antes de `0d33c86`; `files.api.test.ts` antes do controller). Pior candidato a TDD: o dashboard (#5), testado depois.

## 4. Critérios de aceitação × testes
| Req. | Critério | Teste automatizado |
| :--- | :--- | :--- |
| RF-01 | PDF de 2 MB → `201`, grava S3, metadados `PENDENTE` | `file-service.upload.test.ts`, `files.api.test.ts` |
| RF-01 | `.exe`, > 10 MB, MIME incompatível ou vazio → `400` sem gravar nada | idem + `validation.test.ts`, `App.test.tsx` (alerta no front) |
| RF-01 | Rollback do S3 se o DynamoDB falhar; SQS fora do ar mantém `PENDENTE` | `file-service.upload.test.ts` |
| RF-02 | Metadados completos consultáveis pelo id | `file-service.upload.test.ts`, `aws-adapters.int.test.ts` |
| RF-03 | Objeto íntegro → `PROCESSADO`; ausente ou tamanho diferente → `ERRO`; worker confirma a mensagem | `processing-service.test.ts`, `files.api.test.ts` |
| RF-04 | Lista nome, tamanho e status; filtro `PROCESSADO`; vazio → "Nenhum arquivo encontrado"; status inválido → `400` | `file-service.manage.test.ts`, `files.api.test.ts`, `App.test.tsx` |
| RF-05 | Download idêntico ao original; `PENDENTE` → `409` e botão desabilitado | `file-service.manage.test.ts`, `files.api.test.ts`, `App.test.tsx` |
| RF-06 | Exclui do S3 e do DynamoDB, depois `404`; cancelar o modal não exclui | `file-service.manage.test.ts`, `files.api.test.ts`, `App.test.tsx` |
| RF-07 | Criação, edição (rename e status) e exclusão com quem/quando/antes/depois; consultável após excluir; recusas não geram evento; `X-User` inválido → `400` | `file-service.manage.test.ts`, `processing-service.test.ts`, `files.api.test.ts` |
| RNF-01 | 20 uploads de 5 MB, p95 ≤ 1.500 ms | `upload-performance.int.test.ts` |
| RNF-06 | Histórico com 1.000 eventos volta completo, em ordem, p95 ≤ 2.000 ms | `files.api.test.ts` (completude, na CI), `history-query-performance.int.test.ts` (tempo) |
| RNF-03 | Nenhum `@aws-sdk` fora de `adapters/aws/` | lint + passo da CI |

## 5. Registro dos resultados
Execuções de integração, desempenho e aceitação: [docs/resultados-testes.md](resultados-testes.md) (ID do requisito, cenário, esperado, status e data).

Documento revisado por Samuel (versão da Entrega Parcial 01); atualizado na Sprint 2 para corresponder aos testes existentes.

"Linha do RNF-06 revisada por samuel em 03/12/26"