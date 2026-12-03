# CloudVault — Plataforma de Armazenamento e Processamento em Nuvem Local

## Tema e Escopo
- **Para quem:** estudantes e laboratórios acadêmicos que precisam armazenar, validar e gerenciar arquivos digitais.
- **Qual problema:** centralizar uploads com processamento assíncrono e rastreabilidade de metadados em uma arquitetura de nuvem simulada localmente com LocalStack (AWS S3, SQS e DynamoDB), sem custos de nuvem real.
- **O que não entra:** cobrança/faturamento, edição online do conteúdo dos arquivos, autenticação de usuários e deploy em conta AWS paga.

**Linguagem principal:** Node.js (back-end em TypeScript/Express + AWS SDK v3), com front-end em React.

## Equipe

| Nome completo | GitHub | Papel | O que cobre bem | Justificativa do papel |
| :--- | :--- | :--- | :--- | :--- |
| Luiz Felipe Dias de Araujo | [@LuizFelipeDias](https://github.com/LuizFelipeDias) | Arquiteto Técnico / Dev | Programar, arquitetura, infraestrutura | Possui experiência prévia com Node.js, React, Docker e arquitetura de sistemas. |
| Gustavo Mioduski Rodrigues | [@gustavomioduski11](https://github.com/gustavomioduski11) | Product Owner / QA | Negociar, documentar, testar | Facilidade em estruturar requisitos, priorizar valor e validar critérios de aceitação. |
| Samuel da Rocha | [@Samuelsdr](https://github.com/Samuelsdr) | Scrum Master / Dev | Programar, testar, facilitar processo | Boa organização de fluxo de trabalho, versionamento e remoção de impedimentos. |

*Cobertura de perfis:* o grupo cobre os quatro perfis recomendados (negociar, programar, testar e documentar). Como somos 3 integrantes, os testes e a documentação são compartilhados entre PO e Scrum Master, enquanto o desenvolvimento é dividido entre Arquiteto e Scrum Master.

## Definição de Pronto (DoD)
Uma história ou tarefa só é considerada pronta quando atender a todos os critérios abaixo:
1. Todos os critérios de aceitação definidos na história foram verificados e atendidos.
2. Os testes automatizados de unidade e de API passam na CI; se a tarefa altera `backend/src/adapters/aws/`, `npm run test:integration` também passa contra o LocalStack.
3. O código passa sem erros nas regras de lint configuradas no repositório.
4. O Pull Request foi revisado e aprovado por pelo menos um integrante humano diferente do autor.
5. Nenhuma regra arquitetural do `ADR-001` e do `ADR-002` foi violada (verificado pelo agente revisor e pelo revisor humano).
6. O uso de agentes de IA na tarefa foi registrado em `docs/registro-ia.md`.

## Como executar

**Pré-requisitos:** Docker com Docker Compose e Node.js 22.

```bash
# 1. Infraestrutura (LocalStack com bucket S3, tabelas DynamoDB e fila SQS)
cp .env.example .env
docker compose up -d --wait

# 2. API (terminal 1) — porta 3000
cd backend
npm ci
set -a; . ../.env; set +a
npm run dev

# 3. Worker da fila (terminal 2)
cd backend
set -a; . ../.env; set +a
npm run worker

# 4. Front-end (terminal 3) — http://localhost:5173
cd frontend
npm ci
npm run dev
```

No Windows (PowerShell), em vez de `set -a; . ../.env; set +a`, rode `$env:AWS_ACCESS_KEY_ID="test"; $env:AWS_SECRET_ACCESS_KEY="test"; $env:AWS_ENDPOINT_URL="http://localhost:4566"`.

### Testes e lint
| Pacote | Comando | Precisa de Docker? |
| :--- | :--- | :--- |
| Back-end (unidade + API) | `cd backend && npm run lint && npm test` | Não |
| Back-end (integração + desempenho RNF-01) | `cd backend && npm run test:integration` | Sim (`docker compose up -d`) |
| Front-end | `cd frontend && npm run lint && npm test && npm run build` | Não |

A CI (`.github/workflows/ci.yml`) roda lint, testes e build em todo PR.

### Endpoints
| Método e rota | Descrição | Respostas |
| :--- | :--- | :--- |
| `POST /api/files` (multipart, campo `file`) | Upload (RF-01/02/03) | `201`, `400` |
| `GET /api/files?status=TODOS\|PENDENTE\|PROCESSADO\|ERRO` | Listagem e filtro (RF-04) | `200`, `400` |
| `GET /api/files/{id}` | Metadados | `200`, `404` |
| `GET /api/files/{id}/download` | Download (RF-05) | `200`, `404`, `409` (não processado) |
| `PATCH /api/files/{id}` `{ "originalName": "novo.pdf" }` | Renomear (edição do RF-07) | `200`, `400`, `404` |
| `DELETE /api/files/{id}` | Exclusão (RF-06) | `204`, `404` |
| `GET /api/files/{id}/history` | Histórico de alterações (RF-07) | `200`, `404` |
| `GET /health` | Saúde da API | `200` |

O cabeçalho opcional `X-User` identifica o autor de criações, edições e exclusões no histórico (sem cabeçalho: `anonimo`).

## Navegação
- Índice da Entrega Parcial 01: [ENTREGAPARCIAL01.md](ENTREGAPARCIAL01.md)
- Requisitos e backlog: [specs/](specs/)
- Arquitetura e ADR: [docs/arquitetura.md](docs/arquitetura.md), [docs/adr/](docs/adr/)
- Mudança surpresa (histórico de alterações): [docs/mudanca-historico.md](docs/mudanca-historico.md) e [ADR-002](docs/adr/ADR-002-historico-de-alteracoes.md)
- Testes: [plano](docs/plano-de-teste.md) e [resultados](docs/resultados-testes.md)
- Relatório de smells: [docs/relatorio-smells.md](docs/relatorio-smells.md)
- Agentes de IA: Copilot em [.github/agents/](.github/agents/) e Claude Code em [.claude/agents/](.claude/agents/) e [CLAUDE.md](CLAUDE.md)
- Registro de uso de IA: [docs/registro-ia.md](docs/registro-ia.md)
