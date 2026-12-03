export interface ProcessingMessage {
  fileId: string;
}

export interface ReceivedMessage extends ProcessingMessage {
  receiptHandle: string;
}

/** Porta da fila de processamento (SQS). */
export interface QueueAdapter {
  publish(message: ProcessingMessage): Promise<void>;
  receive(maxMessages: number): Promise<ReceivedMessage[]>;
  ack(receiptHandle: string): Promise<void>;
}
