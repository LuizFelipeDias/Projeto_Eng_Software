import { createAwsAdapters } from './adapters/aws';
import { loadConfig } from './config';
import { ProcessingService } from './services/processing-service';
import { processQueueOnce } from './services/queue-worker';

const adapters = createAwsAdapters(loadConfig());
const processing = new ProcessingService(adapters);
let running = true;
process.on('SIGINT', () => (running = false));
process.on('SIGTERM', () => (running = false));

async function loop() {
  console.log('Worker CloudVault aguardando mensagens na SQS...');
  while (running) {
    try {
      const n = await processQueueOnce(adapters.queue, processing);
      if (n > 0) console.log(`Processadas ${n} mensagem(ns)`);
    } catch (err) {
      console.error('Erro no worker; tentando de novo em 2 s', err);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

void loop();
