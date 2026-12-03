# ADR-002: Histórico de Alterações em Ponto Central, Tabela Própria e Somente Acréscimo

* **Status:** Aceito
* **Data:** 2026-12-03
* **Requisitos:** [RF-07, RNF-05 e RNF-06](../../specs/requisitos.md) · Análise de impacto: [docs/mudanca-historico.md](../mudanca-historico.md)

## Contexto
A mudança surpresa da Sprint 2 pede que toda criação, edição e exclusão de arquivo registre **quem, quando e o que mudou**, e que esse histórico possa ser consultado. Hoje o estado do arquivo é só o item atual na tabela `cloudvault-files` do DynamoDB, e a exclusão apaga esse item. Por isso, guardar o histórico dentro do próprio item faria o histórico desaparecer junto. A solução precisa respeitar o ADR-001: os services não podem conhecer o SDK, e os testes unitários precisam continuar rodando sem Docker.

## Decisão
1. **Tabela separada `cloudvault-file-history`** no DynamoDB, com chave de partição `fileId` e chave de ordenação `eventId` (`<timestamp ISO>#<uuid>`). A consulta por arquivo já volta em ordem cronológica (`Query` com `ScanIndexForward`).
2. **Somente acréscimo (RNF-05):** a porta `HistoryRepository` só tem `append` e `listByFile`. O adapter grava com `attribute_not_exists(eventId)` e não existe operação de editar ou apagar evento.
3. **Quem registra são os services**, por um único colaborador `HistoryRecorder` (`backend/src/services/history-recorder.ts`), usado pelo `FileService` (upload, rename, delete) e pelo `ProcessingService` (mudança de status). O controller só extrai o autor do cabeçalho `X-User`.
4. **Formato do evento:** `{ eventId, fileId, action: CRIACAO|EDICAO|EXCLUSAO, actor, timestamp, changes: { campo: { before, after } } }`.

## Ponto central ou espalhado?
**Decisão: ponto central para gravar, chamada explícita em cada operação.**

| Opção | Como seria | Avaliação |
| :--- | :--- | :--- |
| **Espalhado** | Cada método (`upload`, `rename`, `delete`, `process`) monta o `HistoryEntry` e chama o repositório | Foi a **primeira versão gerada pelo agente** (commit `0d33c86`): o mesmo código em 4 lugares. Um formato de evento diferente em um deles quebraria o RF-07 sem nenhum erro aparente. |
| **Central automático** (Decorator ou interceptor no repositório, ou DynamoDB Streams) | Toda escrita em `MetadataRepository` gera evento sozinha | Não esquece operações, mas não sabe **quem** fez nem a **intenção** (renomear × processar). O evento ficaria pobre. |
| **Central com chamada explícita (escolhida)** | `HistoryRecorder` é o único que monta e grava eventos; cada operação do service o chama com autor e mudanças | Formato garantido em um só lugar, e o service, que conhece autor e intenção, decide o conteúdo. Refatoração no commit `d335549`. |

**RNF que pesou:** **RNF-05** (o histórico só aceita acréscimos: um único ponto que só faz `append` é fácil de auditar) e **RNF-03** (o histórico passa pela porta `HistoryRepository`, testável com `InMemory` e sem Docker). O **RNF-06** pesou na escolha da chave (`fileId` + `eventId`): a consulta é uma `Query` por partição, já ordenada, sem `Scan`.

**Custo assumido:** uma operação nova que esqueça de chamar o `HistoryRecorder` não registra nada, e nenhum mecanismo automático pega isso. Mitigação: regra nas instruções dos agentes (`.github/copilot-instructions.md`, `CLAUDE.md`), item no checklist do agente revisor e testes de histórico para cada operação existente.

## Alternativas consideradas
| Alternativa | Por que não foi escolhida |
| :--- | :--- |
| **DynamoDB Streams + Lambda** gravando o histórico | Captura tudo automaticamente, mas o stream não sabe **quem** fez a alteração (só o novo e o antigo item). Também exigiria Lambda no LocalStack e tiraria a regra do alcance dos testes unitários. |
| **Lista de versões dentro do próprio item** (`history: [...]`) | Simples, mas o histórico some com o `DELETE` (viola o critério 3 do RF-07), e o item cresce até o limite de 400 KB do DynamoDB. |
| **Exclusão lógica** (`deletedAt`) em vez de apagar o item | Manteria o rastro, mas muda a semântica do RF-06 ("removido do DynamoDB") e obrigaria todas as consultas a filtrar excluídos. |
| **Log em arquivo / CloudWatch** | Não é consultável pela API nem pela interface, como o requisito pede. |
| **Padrão Decorator** em volta do `MetadataRepository` para registrar sozinho | Elegante, mas o repositório não conhece o **autor** nem a **intenção** (rename × status), então o evento ficaria pobre. |

## Consequências
* **Positivas:** o histórico sobrevive à exclusão; a consulta é uma única `Query` por arquivo; a regra é testada com `InMemoryHistoryRepository` em milissegundos; trocar o armazenamento do histórico mexe só em `adapters/`.
* **Negativas e mitigação:**
  * A gravação do arquivo e a do evento são **duas escritas não transacionais**. Se a do histórico falhar depois de salvar o metadado, o upload retorna `500` e fica sem evento. Aceito nesta fase porque o LocalStack é local. Uma evolução possível é `TransactWriteItems` dentro de um adapter que grave as duas coisas juntas.
  * O **autor não é autenticado** (`X-User` pode ser falsificado). A validação com regex só evita injeção. Login ficou fora do escopo (README) e o risco está registrado no backlog.
  * Mais uma tabela para criar: já incluída em `infra/localstack/init-aws.sh`.
  * Históricos grandes passam de 1 MB, o limite por página da `Query`. O adapter precisa paginar (`LastEvaluatedKey`). Isso faltava e foi encontrado pelo teste do RNF-06 (818 de 1.000 eventos), com a correção no commit `b2a24cd`.

## Regra para os Agentes de IA
> "Toda operação que cria, edita ou exclui arquivo deve chamar o `HistoryRecorder` no service. Nunca edite nem apague eventos do histórico."
