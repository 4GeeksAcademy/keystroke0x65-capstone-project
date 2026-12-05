// npm start: serves the backoffice page and the sync API on one port.
import { fileURLToPath } from 'node:url';
import { sampleDataset } from '../data/sample-data.ts';
import { startSyncHub } from './sync-hub.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';

try {
  const hub = await startSyncHub({ root, dataset: sampleDataset, port, host });
  const browserHost = host === '127.0.0.1' || host === '0.0.0.0' ? 'localhost' : host;
  console.log(`TrackFlow backoffice running at http://${browserHost}:${port}`);
  console.log('Open it in a browser. In another terminal, run "npm run cli": both stay in sync.');
  console.log('Press Ctrl+C to stop.');

  const stop = async (): Promise<void> => {
    await hub.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (error) {
  const code = (error as NodeJS.ErrnoException).code;
  console.error(code === 'EADDRINUSE'
    ? `Port ${port} is already in use. Stop the other process or run with PORT=<another port> npm start.`
    : `Could not start the backoffice: ${(error as Error).message}`);
  process.exit(1);
}
