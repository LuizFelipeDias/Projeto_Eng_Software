import { QueueAdapter } from '../adapters/queue-adapter';
import { ProcessingService } from './processing-service';

/** Consome um lote da fila. Só confirma (ack) a mensagem depois de processar. */
export async function processQueueOnce(queue: QueueAdapter, processing: ProcessingService, batchSize = 10): Promise<number> {
  const messages = await queue.receive(batchSize);
  for (const msg of messages) {
    await processing.process(msg.fileId);
    await queue.ack(msg.receiptHandle);
  }
  return messages.length;
}
