import { DeleteMessageCommand, ReceiveMessageCommand, SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { ProcessingMessage, QueueAdapter, ReceivedMessage } from '../queue-adapter';

export class SqsQueueAdapter implements QueueAdapter {
  constructor(private readonly sqs: SQSClient, private readonly queueUrl: string, private readonly waitSeconds = 10) {}

  async publish(message: ProcessingMessage): Promise<void> {
    await this.sqs.send(new SendMessageCommand({ QueueUrl: this.queueUrl, MessageBody: JSON.stringify(message) }));
  }

  async receive(maxMessages: number): Promise<ReceivedMessage[]> {
    const out = await this.sqs.send(
      new ReceiveMessageCommand({ QueueUrl: this.queueUrl, MaxNumberOfMessages: Math.min(maxMessages, 10), WaitTimeSeconds: this.waitSeconds }),
    );
    return (out.Messages ?? []).flatMap((m) => {
      try {
        const body = JSON.parse(m.Body ?? '{}') as Partial<ProcessingMessage>;
        return typeof body.fileId === 'string' && m.ReceiptHandle ? [{ fileId: body.fileId, receiptHandle: m.ReceiptHandle }] : [];
      } catch {
        return []; // mensagem malformada: fica na fila até o redrive/expiração
      }
    });
  }

  async ack(receiptHandle: string): Promise<void> {
    await this.sqs.send(new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: receiptHandle }));
  }
}
