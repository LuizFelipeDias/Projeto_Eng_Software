import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { HistoryEntry } from '../../domain/history';
import { HistoryRepository } from '../history-repository';

/** RF-07 / ADR-002: tabela separada, chave (fileId, eventId), somente acréscimo. */
export class DynamoHistoryRepository implements HistoryRepository {
  constructor(private readonly db: DynamoDBDocumentClient, private readonly table: string) {}

  async append(entry: HistoryEntry): Promise<void> {
    await this.db.send(
      new PutCommand({ TableName: this.table, Item: entry, ConditionExpression: 'attribute_not_exists(eventId)' }),
    );
  }

  async listByFile(fileId: string): Promise<HistoryEntry[]> {
    const out = await this.db.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: 'fileId = :f',
        ExpressionAttributeValues: { ':f': fileId },
        ScanIndexForward: true,
      }),
    );
    return (out.Items ?? []) as HistoryEntry[];
  }
}
