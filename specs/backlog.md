# Histórias de Usuário e Backlog Priorizado

## Histórias de Usuário

* **H1 (Luiz Felipe):** Como estudante, quero enviar arquivos pela interface web para armazená-los com segurança na nuvem simulada.
  * *Fluxo principal:* Seleciona arquivo → clica em Enviar → vê confirmação e arquivo listado como `PENDENTE`.
  * *Fluxo alternativo:* Arquivo > 10 MB ou tipo inválido → exibe alerta de erro sem enviar.
  * *Requisitos:* RF-01, RF-02, RNF-01.
* **H2 (Luiz Felipe):** Como usuário do laboratório, quero que meus arquivos sejam validados em segundo plano via fila para não ficar travado esperando o processamento.
  * *Fluxo principal:* Upload publica na SQS → worker consome mensagem → atualiza status no DynamoDB para `PROCESSADO`.
  * *Fluxo alternativo:* Objeto não encontrado no S3 → worker atualiza status para `ERRO`.
  * *Requisitos:* RF-03, RNF-01, RNF-03.
* **H3 (Gustavo):** Como estudante, quero visualizar todos os meus arquivos enviados e filtrar por status para acompanhar o que já foi processado.
  * *Fluxo principal:* Acessa dashboard → vê tabela de arquivos → seleciona filtro `PROCESSADO`.
  * *Fluxo alternativo:* Nenhum arquivo com o status escolhido → exibe mensagem "Nenhum arquivo encontrado".
  * *Requisitos:* RF-04.
* **H4 (Gustavo):** Como estudante, quero baixar um arquivo já processado para utilizá-lo em meus estudos.
  * *Fluxo principal:* Clica em "Baixar" em um item `PROCESSADO` → download inicia automaticamente.
  * *Fluxo alternativo:* Item ainda `PENDENTE` → botão de download fica desabilitado.
  * *Requisitos:* RF-05.
* **H5 (Samuel):** Como usuário, quero excluir arquivos que não preciso mais para manter meu espaço organizado.
  * *Fluxo principal:* Clica em "Excluir" → confirma modal → arquivo some da lista e é removido do S3 e DynamoDB.
  * *Fluxo alternativo:* Cancela o modal → nada é removido.
  * *Requisitos:* RF-06.
* **H6 (Samuel):** Como desenvolvedor da equipe, quero subir todo o ambiente LocalStack (S3, SQS, DynamoDB) com um único comando Docker para testar o sistema sem configuração manual.
  * *Fluxo principal:* Roda `docker compose up -d` → script de init cria bucket, tabela e fila automaticamente.
  * *Requisitos:* RNF-02, RNF-04.
* **H7 (mudança surpresa — todos):** Como usuário, quero consultar quem criou, editou ou excluiu cada arquivo, quando e o que mudou, para ter rastreabilidade.
  * *Fluxo principal:* Informa o nome → envia, renomeia ou exclui → clica em "Histórico" → vê os eventos com autor, data e valores antigo/novo.
  * *Fluxo alternativo:* Operação recusada (tipo inválido, troca de extensão) → nenhum evento é registrado.
  * *Requisitos:* RF-07, RNF-05, RNF-06. Análise: [docs/mudanca-historico.md](../docs/mudanca-historico.md).

## Backlog Priorizado (conduzido pelo Product Owner)

Atualizado em 2026-12-03 (fim da Sprint 2).

| # | Descrição | Tipo | Sprint | Status | Evidência |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Docker Compose com LocalStack + script de criação de S3, DynamoDB e SQS (H6) | Arquitetura | 1 | Feito | `docker-compose.yml`, `infra/localstack/` |
| 2 | Back-end em camadas com interfaces Adapter para AWS SDK v3 e CI (testes + lint) | Arquitetura | 1 | Feito | `backend/src/adapters/`, `.github/workflows/ci.yml` |
| 3 | Upload para S3 e metadados no DynamoDB (H1) — **TDD** | História | 1 | Feito | `FileService.upload`, `file-service.upload.test.ts` |
| 4 | Publicação na SQS e worker de status (H2) | História | 1 | Feito | `ProcessingService`, `worker.ts` |
| 5 | Dashboard React com listagem e filtro (H3) | História | 1 | Feito | `frontend/src/App.tsx` |
| 6 | Download de arquivos processados (H4) | História | 2 | Feito | `GET /api/files/{id}/download` |
| 7 | Exclusão sincronizada no S3 e DynamoDB (H5) | História | 2 | Feito | `DELETE /api/files/{id}` |
| 8 | README com execução local, variáveis e endpoints | Documentação | 2 | Feito | `README.md` |
| 9 | **Mudança surpresa:** histórico de alterações (H7, RF-07, RNF-05, RNF-06), estimado em 14 pontos e priorizado acima do item 8 | História | 2 | Feito | [docs/mudanca-historico.md](../docs/mudanca-historico.md), ADR-002, `HistoryRecorder`, `GET /history` |
| 10 | Autenticação real do autor (substituir `X-User`) | Débito técnico | Futuro | Não iniciado | Risco R3 |
| 11 | Escrita transacional metadado + histórico (`TransactWriteItems`) | Débito técnico | Futuro | Não iniciado | ADR-002, consequências |

## Riscos
| ID | Risco | Prob. | Impacto | Mitigação |
| :--- | :--- | :--- | :--- | :--- |
| R1 | Imagem do LocalStack passar a exigir token ou mudar de comportamento | Média | Alto | Versão fixada (`localstack/localstack:4.4`); token opcional pelo `.env`, nunca versionado; testes unitários e de API não dependem de Docker. |
| R2 | Agente de IA gerar código que viola o ADR-001 ou testes que só confirmam o código | Alta | Médio | Lint `no-restricted-imports` + passo da CI; agente revisor; revisão humana obrigatória no PR. |
| R3 | Autor do histórico (`X-User`) pode ser falsificado | Alta | Médio | Validação de formato contra injeção; autenticação fora do escopo (item 10). |
| R4 | Escrita de metadado e histórico não transacional | Baixa | Médio | Erro retorna `500`; evolução no item 11. |
| R5 | Participação desigual no histórico Git | Média | Alto | Cada integrante abre ou revisa PRs com a própria conta; divisão de histórias acima. |

## Orçamento de créditos de IA
| Ferramenta | Uso planejado | Orçamento | Consumo registrado |
| :--- | :--- | :--- | :--- |
| GitHub Copilot — completions | Escrita diária | Não consome crédito | — |
| GitHub Copilot — agentes (`.github/agents/`) | Implementador em 1 história por sessão e revisor nos PRs | 100% da cota mensal de AI Credits do plano Copilot Student (3 contas), reservada para a mudança surpresa | 0 crédito usado até 03/12 (ver `docs/registro-ia.md`) |
| Claude Code | Estrutura, infraestrutura, refatoração e revisão profunda | Fora da cota do Copilot | Ver `docs/registro-ia.md` |

## Cobertura dos requisitos
Cada RF e RNF da [spec](requisitos.md) está ligado a pelo menos uma história: RF-01/RF-02 (H1), RF-03 (H2), RF-04 (H3), RF-05 (H4), RF-06 (H5), RNF-01 (H1, H2), RNF-02 e RNF-04 (H6), RNF-03 (H2 e item 2), RF-07, RNF-05 e RNF-06 (H7).
