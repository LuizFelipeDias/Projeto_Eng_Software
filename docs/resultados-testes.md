# Resultados de Testes — CloudVault

Execuções de integração (LocalStack 4.4), desempenho e sistema. Os testes de unidade e de API rodam em todo PR na CI (aba *Actions*).

| ID | Cenário testado | Resultado esperado | Resultado obtido | Status | Data |
| :--- | :--- | :--- | :--- | :--- | :--- |
| RF-01, RF-02, RF-03, RF-07 | `aws-adapters.int.test.ts`: upload → S3/DynamoDB → worker → download → exclusão → histórico | Objeto e metadado gravados, `PROCESSADO`, conteúdo idêntico, histórico `CRIACAO, EDICAO, EXCLUSAO` | Conforme esperado | Aprovado | 2026-12-03 |
| RNF-01 | `upload-performance.int.test.ts`: 20 uploads sequenciais de 5 MB | p95 ≤ 1.500 ms | p50 = 145 ms, p95 = 238 ms, máx = 297 ms | Aprovado | 2026-12-03 |
| RNF-06 | `history-query-performance.int.test.ts`: 1.000 eventos (~1,2 MB), 20 consultas | 1.000 eventos ordenados, p95 ≤ 2.000 ms | 1ª execução: **818 de 1.000** (defeito de paginação). Depois da correção `b2a24cd`: 1.000 eventos, p50 = 166 ms, p95 = 293 ms | Reprovado → Aprovado | 2026-12-03 |
| RNF-01 | Nova medição depois da mudança (upload grava também o evento) | p95 ≤ 1.500 ms | p50 = 64 ms, p95 = 116 ms | Aprovado | 2026-12-03 |
| RNF-02 | `docker compose up -d --wait` em container limpo | LocalStack saudável com bucket, 2 tabelas e fila em ≤ 60 s | Saudável; o init imprimiu "bucket, tabelas e fila prontos" (tempo do pull da imagem não contado) | Aprovado | 2026-12-03 |
| RF-01, RF-03, RF-05, RF-06, RF-07 | API + worker reais com `curl`: TXT válido, `.exe`, download, exclusão, histórico | `201 PENDENTE` → `PROCESSADO`; `.exe` → `400`; download idêntico; `DELETE` → `204`; histórico com autor `Luiz`, `worker`, `Samuel` | Conforme esperado | Aprovado | 2026-12-03 |
| RF-04, RF-05, RF-06 | Aceitação manual no navegador pelo PO (filtro, Baixar desabilitado em `PENDENTE`, modal) | Conforme histórias H3–H5 | *A preencher pelo PO (Gustavo)* | Pendente | — |
