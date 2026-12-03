# ADR-002: Histórico de Alterações em Tabela Própria, Somente Acréscimo

* **Status:** Aceito
* **Data:** 2026-12-03
* **Requisitos:** [RF-07 e RNF-05](../../specs/requisitos.md) · Análise: [mudanca-surpresa.md](../../specs/mudanca-surpresa.md)

## Contexto
A mudança surpresa da Sprint 2 pede que toda criação, edição e exclusão de arquivo registre **quem, quando e o que mudou**, e que esse histórico possa ser consultado. Hoje o estado do arquivo é só o item atual na tabela `cloudvault-files` do DynamoDB, e a exclusão apaga esse item. Por isso, guardar o histórico dentro do próprio item faria o histórico desaparecer junto. A solução precisa respeitar o ADR-001: os services não podem conhecer o SDK, e os testes unitários precisam continuar rodando sem Docker.

## Decisão
1. **Tabela separada `cloudvault-file-history`** no DynamoDB, com chave de partição `fileId` e chave de ordenação `eventId` (`<timestamp ISO>#<uuid>`). A consulta por arquivo já volta em ordem cronológica (`Query` com `ScanIndexForward`).
2. **Somente acréscimo (RNF-05):** a porta `HistoryRepository` só tem `append` e `listByFile`. O adapter grava com `attribute_not_exists(eventId)` e não existe operação de editar ou apagar evento.
3. **Quem registra são os services**, por um único colaborador `HistoryRecorder` (`backend/src/services/history-recorder.ts`), usado pelo `FileService` (upload, rename, delete) e pelo `ProcessingService` (mudança de status). O controller só extrai o autor do cabeçalho `X-User`.
4. **Formato do evento:** `{ eventId, fileId, action: CRIACAO|EDICAO|EXCLUSAO, actor, timestamp, changes: { campo: { before, after } } }`.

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

## Regra para os Agentes de IA
> "Toda operação que cria, edita ou exclui arquivo deve chamar o `HistoryRecorder` no service. Nunca edite nem apague eventos do histórico."
