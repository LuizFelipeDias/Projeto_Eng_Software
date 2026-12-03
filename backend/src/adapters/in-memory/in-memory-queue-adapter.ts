import { ProcessingMessage, QueueAdapter, ReceivedMessage } from '../queue-adapter';

export class InMemoryQueueAdapter implements QueueAdapter {
  readonly messages: ReceivedMessage[] = [];
  failOnPublish = false;
  private counter = 0;

  async publish(message: ProcessingMessage): Promise<void> {
    if (this.failOnPublish) throw new Error('falha simulada no SQS');
    this.counter += 1;
    this.messages.push({ ...message, receiptHandle: `rh-${this.counter}` });
  }

  async receive(maxMessages: number): Promise<ReceivedMessage[]> {
    return this.messages.slice(0, maxMessages);
  }

  async ack(receiptHandle: string): Promise<void> {
    const i = this.messages.findIndex((m) => m.receiptHandle === receiptHandle);
    if (i >= 0) this.messages.splice(i, 1);
  }
}
