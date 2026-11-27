import { app } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './db/connect.js';
import { initScheduler } from './jobs/scheduler.js';
import { loadAndValidateCatalog } from './services/catalogService.js';

async function bootstrap() {
  try {
    // Validate service and plan catalog at startup
    loadAndValidateCatalog();
    console.log('[Catalog] Service and plan catalog validated successfully.');

    // Connect to MongoDB
    await connectDB();
    console.log('[Database] Connected to MongoDB successfully.');

    // Initialize automatic background reminder scheduler if enabled
    const schedulerTask = initScheduler();

    // Start Express listener
    const server = app.listen(env.PORT, () => {
      console.log(`[Server] SubSaver API running on port ${env.PORT} (${env.NODE_ENV})`);
      console.log(`[CORS] Allowed origin: ${env.CLIENT_ORIGIN}`);
    });

    // Graceful shutdown signals
    const handleShutdown = async (signal: string) => {
      console.log(`[Server] Received ${signal}. Closing HTTP server and database connection...`);
      if (schedulerTask) {
        schedulerTask.stop();
      }
      server.close(async () => {
        try {
          await disconnectDB();
          console.log('[Server] Graceful shutdown completed.');
          process.exit(0);
        } catch (err) {
          console.error('[Server] Error during disconnect:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', () => handleShutdown('SIGINT'));
    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  } catch (err) {
    console.error('[Server] Failed to initialize server:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

bootstrap();

