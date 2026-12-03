import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { SQSClient } from '@aws-sdk/client-sqs';
import { Config } from '../../config';

/** Credenciais vêm da cadeia padrão do SDK (variáveis de ambiente). No LocalStack: test/test. */
export function createAwsClients(config: Config) {
  const base = { region: config.region, endpoint: config.endpoint };
  return {
    s3: new S3Client({ ...base, forcePathStyle: true }),
    dynamo: DynamoDBDocumentClient.from(new DynamoDBClient(base), { marshallOptions: { removeUndefinedValues: true } }),
    sqs: new SQSClient(base),
  };
}
