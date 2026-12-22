import { startServer } from './server.ts';

const { PORT = '3000', HOST = '0.0.0.0', DATABASE_PATH = 'games.sqlite', WEB_URL = 'http://localhost:5173/' } =
  process.env;

const server = await startServer(Number(PORT), HOST, { databasePath: DATABASE_PATH, webUrl: WEB_URL });

const stop = (): void => void server.close();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
