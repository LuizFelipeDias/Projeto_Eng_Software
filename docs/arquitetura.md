# Arquitetura do Sistema — CloudVault

Decisões registradas em [ADR-001](adr/ADR-001-arquitetura-camadas-localstack.md) (camadas + Adapter) e [ADR-002](adr/ADR-002-historico-de-alteracoes.md) (histórico de alterações).

## Diagrama de Blocos

```mermaid
flowchart LR
    subgraph Cliente [frontend/ — React + Vite]
        FE[App.tsx<br/>Upload, filtro, download,<br/>exclusão, histórico]
    end

    subgraph Servidor [backend/src — Node.js + Express]
        CTRL[controllers/<br/>file-controller.ts<br/>error-handler.ts]
        SVC[services/<br/>FileService · ProcessingService<br/>HistoryRecorder · validateUpload]
        PORTS[adapters/ — portas<br/>StorageAdapter · MetadataRepository<br/>QueueAdapter · HistoryRepository]
        AWS[adapters/aws/<br/>S3 · DynamoDB · SQS]
        MEM[adapters/in-memory/<br/>usados nos testes]
        WRK[worker.ts<br/>queue-worker.ts]
    end

    subgraph NuvemLocal [Docker: LocalStack]
        S3[(S3<br/>cloudvault-files)]
        DDB[(DynamoDB<br/>cloudvault-files)]
        HIST[(DynamoDB<br/>cloudvault-file-history)]
        SQS[[SQS<br/>cloudvault-processing]]
    end

    FE -->|HTTP REST /api/files<br/>cabeçalho X-User| CTRL
    CTRL --> SVC
    WRK --> SVC
    SVC --> PORTS
    PORTS -.implementa.-> AWS
    PORTS -.implementa.-> MEM
    AWS --> S3
    AWS --> DDB
    AWS --> HIST
    AWS --> SQS
    SQS -->|long polling| WRK
```

| Bloco no diagrama | Pasta no código |
| :--- | :--- |
| Controllers | `backend/src/controllers/` |
| Services | `backend/src/services/` |
| Portas (interfaces Adapter) | `backend/src/adapters/*.ts` |
| Adapters AWS | `backend/src/adapters/aws/` |
| Adapters em memória | `backend/src/adapters/in-memory/` |
| Worker | `backend/src/worker.ts` + `backend/src/services/queue-worker.ts` |
| Infra local | `docker-compose.yml` + `infra/localstack/init-aws.sh` |

## Padrões de projeto aplicados
* **Adapter (GoF):** o problema é que o AWS SDK v3 é verboso e prende a regra de negócio à infraestrutura. As portas em `adapters/*.ts` têm duas implementações, `aws/` e `in-memory/`, e os services só conhecem a porta. Exemplo: `S3StorageAdapter` traduz `stat()` para `HeadObjectCommand` e converte o `404` do S3 em `null`.
* **Injeção de dependência (pelo construtor):** `createApp({ fileService })` e `new FileService({ storage, metadata, queue, history })`. Os testes montam tudo com `InMemory*`; o `server.ts` monta com `createAwsAdapters(config)`.

## Fluxo de upload (RF-01 a RF-03, RF-07)
1. `POST /api/files` → `file-controller` (multer, limite 10 MB) → `FileService.upload`.
2. `validateUpload` recusa tamanho, extensão ou MIME inválido (`400`), sem gravar nada.
3. S3 `put` → DynamoDB `save`. Se o DynamoDB falhar, o objeto é apagado do S3 (rollback) e a API retorna `500`.
4. `HistoryRecorder` grava `CRIACAO` → publica `{ fileId }` na SQS. Se a SQS falhar, o arquivo fica `PENDENTE` → `201`.
5. O worker recebe a mensagem → `ProcessingService.process` compara o tamanho no S3 → `PROCESSADO` ou `ERRO` + evento `EDICAO` (actor `worker`) → `ack`.

## O que o diagrama não diz
Conforme Sommerville (2019, p. 149–150), o diagrama de blocos mostra a estrutura e o fluxo principal, mas não especifica:
* Os contratos de dados (estão em `backend/src/domain/` e nos testes de API).
* O tratamento de falhas (rollback do S3, falha da SQS), descrito no fluxo acima e na [mini-spec](../specs/mini-spec.md).
* Que as duas escritas (metadado + histórico) não são transacionais (ADR-002, consequências).
* Autenticação: não existe. O `X-User` é declarativo.
