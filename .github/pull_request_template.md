## História e requisitos
- História / item do backlog: <!-- ex.: H1, item #3 -->
- Requisitos ligados: <!-- ex.: RF-01, RF-02, RNF-01 -->

## O que mudou
<!-- Resumo objetivo. -->

## Como foi testado
- [ ] Teste escrito antes da implementação (TDD) — commit do teste falhando: <!-- hash -->
- [ ] `npm run lint` e `npm test` passando no pacote alterado (CI verde)
- [ ] Casos de recusa cobertos (não só o caminho feliz)

## Checklist da Definição de Pronto
- [ ] Critérios de aceitação da história atendidos
- [ ] Nenhum `@aws-sdk/*` fora de `backend/src/adapters/aws/` (ADR-001)
- [ ] Nenhum segredo ou `.env` no diff
- [ ] Uso de IA registrado em `docs/registro-ia.md` (aceito / rejeitado / corrigido e por quê)
- [ ] Revisão de um integrante que não é o autor
