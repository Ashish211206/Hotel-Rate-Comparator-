import { NativeConnection, Worker } from '@temporalio/worker';
import { config } from './config/env';
import * as activities from './temporal/activities/supplierActivities';

async function runWorker(): Promise<void> {
  console.log(`[StayCompare Worker] Connecting to Temporal at ${config.temporalAddress}...`);
  const connection = await NativeConnection.connect({
    address: config.temporalAddress,
  });

  const worker = await Worker.create({
    connection,
    namespace: config.temporalNamespace,
    taskQueue: config.temporalTaskQueue,
    workflowsPath: require.resolve('./temporal/workflows/hotelSearchWorkflow'),
    activities,
  });

  const shutdown = async (signal: string) => {
    console.log(`[StayCompare Worker] Received ${signal}, shutting down gracefully...`);
    worker.shutdown();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  console.log(
    `[StayCompare Worker] Running on task queue "${config.temporalTaskQueue}" (namespace: "${config.temporalNamespace}")`
  );
  await worker.run();
}

runWorker().catch((err) => {
  console.error('[StayCompare Worker] Fatal error:', err);
  process.exit(1);
});
