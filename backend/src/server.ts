import { createAwsAdapters } from './adapters/aws';
import { createApp } from './app';
import { loadConfig } from './config';
import { FileService } from './services/file-service';

const config = loadConfig();
const app = createApp({ fileService: new FileService(createAwsAdapters(config)) });
app.listen(config.port, () => {
  console.log(`CloudVault API em http://localhost:${config.port}`);
});
