# Registro de Uso de IA — CloudVault

Toda tarefa feita com ajuda de agente de IA ganha uma linha aqui (item 6 da Definição de Pronto). O que importa são as **decisões**: o que foi aceito, rejeitado ou corrigido, e por quê.

| Data | Integrante | Ferramenta / agente | Tarefa (história) | Pedido ao agente | Aceito | Rejeitado ou corrigido, e por quê | Consumo aprox. |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-19 | Luiz Felipe | Claude Code (nuvem) | Revisão da Entrega Parcial 01 | "Revise o repositório, os agentes do Copilot e do Claude e os .md; deixe no máximo duas branches; commits separados" | `.gitignore` (RNF-04); agentes do Copilot iguais aos do Claude; revisor do Copilot só com `read`/`search`; registro de IA; convenção com exceção da branch de entrega | **Rejeitado pelo integrante:** o agente ia publicar uma 3ª branch (`claude/...`). O grupo decidiu manter só `main` + `entrega-parcial-01`, e os commits foram para `entrega-parcial-01`. **Bloqueado pela permissão:** `git reset --hard` para trocar de branch foi negado (risco de perder trabalho); o agente seguiu sem ele. | 1 sessão (~30 min); 0 crédito do Copilot |
| 2026-12-03 | Luiz Felipe | Claude Code (nuvem) | Itens 1–9 (H1–H7, mudança surpresa RF-07) | "Faça as alterações necessárias no repositório conforme a rubrica" (anexo: rubrica do AT) | Estrutura em camadas + Adapter; TDD (testes commitados falhando antes do código); API, worker, front-end, CI, ADR-002, RF-07/RNF-05, plano e resultados de teste | **Corrigido durante a sessão:** (1) `moduleResolution: node` está obsoleto no TypeScript 6, trocado por `node16`; (2) `InMemoryStorageAdapter.put` não seguia a interface; (3) testes do front-end sem `cleanup`; (4) `setState` síncrono no `useEffect` recusado pelo lint; (5) código duplicado e método longo no código do próprio agente, refatorados (ver relatório de smells). **Rejeitado:** colocar os testes de integração na CI. Eles dependem do LocalStack, então ficaram em `npm run test:integration`, documentados no plano. | 1 sessão (~2 h); 0 crédito do Copilot |
| *a preencher* | Revisor humano do PR | — | Revisão do PR da Sprint 2 | — | *O revisor (não o autor) registra aqui o que aprovou* | *O revisor registra o que pediu para mudar e por quê* | — |

## Como preencher
* **Pedido:** o que foi pedido ao agente, em uma frase.
* **Aceito:** o que entrou no repositório.
* **Rejeitado ou corrigido:** o que o grupo (ou o próprio ciclo de teste e lint) recusou ou ajustou, e o motivo. Um registro em que tudo foi aceito sem análise não serve.
* **Consumo aproximado:** sessões, tempo ou créditos (ver orçamento em `specs/backlog.md`).
