/** Lê a configuração do ambiente (RNF-04: nada de credencial no código; veja .env.example). */
export interface Config {
  region: string;
  endpoint?: string;
  bucket: string;
  filesTable: string;
  historyTable: string;
  queueUrl: string;
  port: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    region: env.AWS_REGION ?? 'us-east-1',
    endpoint: env.AWS_ENDPOINT_URL || undefined,
    bucket: env.S3_BUCKET ?? 'cloudvault-files',
    filesTable: env.DYNAMO_FILES_TABLE ?? 'cloudvault-files',
    historyTable: env.DYNAMO_HISTORY_TABLE ?? 'cloudvault-file-history',
    queueUrl: env.SQS_QUEUE_URL ?? 'http://localhost:4566/000000000000/cloudvault-processing',
    port: Number(env.PORT ?? 3000),
  };
}
