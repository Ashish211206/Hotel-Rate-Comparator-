import http from 'http';
import { AddressInfo } from 'net';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { bundleWorkflowCode, Worker, WorkflowBundle } from '@temporalio/worker';
import { createApp } from '../app';
import { config } from '../config/env';
import { mockSupplierStore } from '../suppliers/mockSupplierStore';
import { TemporalWorkflowService } from '../temporal/client';
import * as activities from '../temporal/activities/supplierActivities';
import { hotelSearchWorkflow } from '../temporal/workflows/hotelSearchWorkflow';

describe('End-to-End Temporal Workflow + Real Supplier HTTP Activities', () => {
  let server: http.Server;
  let baseUrl: string;
  let testEnv: TestWorkflowEnvironment;
  let workflowBundle: WorkflowBundle;
  const origUrlA = config.supplierAUrl;
  const origUrlB = config.supplierBUrl;

  beforeAll(async () => {
    const app = createApp(new TemporalWorkflowService());
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    config.supplierAUrl = `${baseUrl}/supplierA/hotels`;
    config.supplierBUrl = `${baseUrl}/supplierB/hotels`;

    workflowBundle = await bundleWorkflowCode({
      workflowsPath: require.resolve('../temporal/workflows/hotelSearchWorkflow'),
    });
    testEnv = await TestWorkflowEnvironment.createLocal();
  }, 60000);

  afterAll(async () => {
    config.supplierAUrl = origUrlA;
    config.supplierBUrl = origUrlB;
    await testEnv?.teardown();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  beforeEach(() => {
    mockSupplierStore.reset();
  });

  it('orchestrates real HTTP Supplier A (FAIL_TWICE_THEN_SUCCESS) and Supplier B concurrently', async () => {
    mockSupplierStore.updateConfig({
      supplierA: { mode: 'FAIL_TWICE_THEN_SUCCESS', delayMs: 20 },
      supplierB: { mode: 'SUCCESS', delayMs: 20 },
    });

    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'e2e-hotel-search',
      workflowBundle,
      activities,
    });

    const result = await worker.runUntil(async () => {
      return await testEnv.client.workflow.execute(hotelSearchWorkflow, {
        taskQueue: 'e2e-hotel-search',
        workflowId: `e2e-retry-${Date.now()}`,
        args: [
          {
            city: 'Delhi',
            checkIn: '2027-06-10',
            checkOut: '2027-06-11',
          },
        ],
      });
    });

    expect(result.success).toBe(true);
    expect(result.supplierResults.supplierA.status).toBe('SUCCESS');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
    // In Delhi catalog, Supplier B's B102 is 2950 vs Supplier A's A102 3200
    expect(result.bestHotel?.supplier).toBe('Supplier B');
    expect(result.bestHotel?.hotelId).toBe('B102');
    expect(result.bestHotel?.price).toBe(2950);
  });

  it('aborts slow HTTP Supplier A after 5s deadline while preserving Supplier B result', async () => {
    mockSupplierStore.updateConfig({
      supplierA: { mode: 'TIMEOUT', delayMs: 9000 },
      supplierB: { mode: 'SUCCESS', delayMs: 50 },
    });

    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'e2e-hotel-timeout',
      workflowBundle,
      activities,
    });

    const result = await worker.runUntil(async () => {
      return await testEnv.client.workflow.execute(hotelSearchWorkflow, {
        taskQueue: 'e2e-hotel-timeout',
        workflowId: `e2e-timeout-${Date.now()}`,
        args: [
          {
            city: 'Goa',
            checkIn: '2027-06-10',
            checkOut: '2027-06-11',
            supplierDeadlineMs: 5000,
          },
        ],
      });
    });

    expect(result.success).toBe(true);
    expect(result.supplierResults.supplierA.status).toBe('TIMEOUT');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
    expect(result.bestHotel?.supplier).toBe('Supplier B');
    expect(result.bestHotel?.hotelId).toBe('B502');
  });
});
