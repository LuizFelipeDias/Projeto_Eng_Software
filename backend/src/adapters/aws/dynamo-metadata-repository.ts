import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { FileRecord, FileStatus } from '../../domain/file';
import { MetadataRepository } from '../metadata-repository';

export class DynamoMetadataRepository implements MetadataRepository {
  constructor(private readonly db: DynamoDBDocumentClient, private readonly table: string) {}

  async save(record: FileRecord): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.table, Item: record }));
  }

  async findById(id: string): Promise<FileRecord | null> {
    const out = await this.db.send(new GetCommand({ TableName: this.table, Key: { id } }));
    return (out.Item as FileRecord | undefined) ?? null;
  }

  async list(status?: FileStatus): Promise<FileRecord[]> {
    const items: FileRecord[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const out = await this.db.send(
        new ScanCommand({
          TableName: this.table,
          ExclusiveStartKey: startKey,
          ...(status && {
            FilterExpression: '#s = :s',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':s': status },
          }),
        }),
      );
      items.push(...((out.Items ?? []) as FileRecord[]));
      startKey = out.LastEvaluatedKey;
    } while (startKey);
    return items.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }

  async update(id: string, changes: Partial<Omit<FileRecord, 'id'>>): Promise<void> {
    const keys = Object.keys(changes);
    if (keys.length === 0) return;
    await this.db.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { id },
        ConditionExpression: 'attribute_exists(id)',
        UpdateExpression: 'SET ' + keys.map((_, i) => `#k${i} = :v${i}`).join(', '),
        ExpressionAttributeNames: Object.fromEntries(keys.map((k, i) => [`#k${i}`, k])),
        ExpressionAttributeValues: Object.fromEntries(keys.map((k, i) => [`:v${i}`, changes[k as keyof typeof changes]])),
      }),
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.send(new DeleteCommand({ TableName: this.table, Key: { id } }));
  }
}
