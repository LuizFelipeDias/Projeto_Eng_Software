import { Config } from '../../config';
import { createAwsClients } from './clients';
import { DynamoHistoryRepository } from './dynamo-history-repository';
import { DynamoMetadataRepository } from './dynamo-metadata-repository';
import { S3StorageAdapter } from './s3-storage-adapter';
import { SqsQueueAdapter } from './sqs-queue-adapter';

/** Composição dos adapters reais (LocalStack ou AWS, só muda o ambiente — ADR-001 / RNF-02). */
export function createAwsAdapters(config: Config) {
  const clients = createAwsClients(config);
  return {
    storage: new S3StorageAdapter(clients.s3, config.bucket),
    metadata: new DynamoMetadataRepository(clients.dynamo, config.filesTable),
    history: new DynamoHistoryRepository(clients.dynamo, config.historyTable),
    queue: new SqsQueueAdapter(clients.sqs, config.queueUrl),
  };
}
