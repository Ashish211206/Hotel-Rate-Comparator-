import { ApplicationFailure, CancelledFailure, Context } from '@temporalio/activity';
import { WorkflowFailedError } from '@temporalio/client';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { bundleWorkflowCode, Worker, WorkflowBundle } from '@temporalio/worker';
import { compareHotelRatesActivity } from '../temporal/activities/supplierActivities';
import { HotelSearchResult, SupplierActivityInput } from '../temporal/types';
import { hotelSearchWorkflow } from '../temporal/workflows/hotelSearchWorkflow';

function sleepWithHeartbeat(ms: number): Promise<void> {
  const ctx = Context.current();
  const interval = setInterval(() => {
    try {
      ctx.heartbeat();
    } catch {
      // Ignore if activity already closed
    }
  }, 100);

  return ctx.sleep(ms).finally(() => clearInterval(interval));
}

describe('hotelSearchWorkflow (Temporal Workflow Testing SDK)', () => {
  let testEnv: TestWorkflowEnvironment;
  let workflowBundle: WorkflowBundle;

  beforeAll(async () => {
    workflowBundle = await bundleWorkflowCode({
      workflowsPath: require.resolve('../temporal/workflows/hotelSearchWorkflow'),
    });
    testEnv = await TestWorkflowEnvironment.createTimeSkipping();
  }, 60000);

  afterAll(async () => {
    await testEnv?.teardown();
  });

  async function runWithActivities(
    customActivities: Partial<{
      supplierAActivity: (input: SupplierActivityInput) => Promise<any>;
      supplierBActivity: (input: SupplierActivityInput) => Promise<any>;
    }>,
    workflowId: string,
    deadlineMs?: number
  ): Promise<HotelSearchResult> {
    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'test-hotel-search',
      workflowBundle,
      activities: {
        supplierAActivity:
          customActivities.supplierAActivity ??
          (async () => ({
            supplier: 'Supplier A',
            hotels: [
              { hotelId: 'A101', name: 'Hotel Alpha', price: 4500, currency: 'INR' },
            ],
            durationMs: 50,
          })),
        supplierBActivity:
          customActivities.supplierBActivity ??
          (async () => ({
            supplier: 'Supplier B',
            hotels: [
              { hotelId: 'B101', name: 'Hotel Alpha', price: 4000, currency: 'INR' },
            ],
            durationMs: 50,
          })),
        compareHotelRatesActivity,
      },
    });

    return await worker.runUntil(async () => {
      return await testEnv.client.workflow.execute(hotelSearchWorkflow, {
        taskQueue: 'test-hotel-search',
        workflowId,
        args: [
          {
            city: 'Delhi',
            checkIn: '2026-12-20',
            checkOut: '2026-12-23',
            supplierDeadlineMs: deadlineMs,
          },
        ],
      });
    });
  }

  it('Test 1: selects Supplier A when Supplier A is cheaper', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => ({
          supplier: 'Supplier A',
          hotels: [
            { hotelId: 'A101', name: 'The Grand Hotel', price: 2800, currency: 'INR' },
            { hotelId: 'A102', name: 'City Comfort', price: 3600, currency: 'INR' },
          ],
          durationMs: 40,
        }),
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B101', name: 'The Grand Hotel', price: 3200, currency: 'INR' },
            { hotelId: 'B102', name: 'City Comfort', price: 4000, currency: 'INR' },
          ],
          durationMs: 60,
        }),
      },
      'wf-test-1-a-cheaper'
    );

    expect(result.success).toBe(true);
    expect(result.bestHotel).toEqual({
      hotelId: 'A101',
      name: 'The Grand Hotel',
      price: 2800,
      currency: 'INR',
      supplier: 'Supplier A',
      city: 'Delhi',
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
    });
    expect(result.supplierResults.supplierA.status).toBe('SUCCESS');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
  });

  it('Test 2: selects Supplier B when Supplier B is cheaper', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => ({
          supplier: 'Supplier A',
          hotels: [
            { hotelId: 'A101', name: 'Hotel Alpha', price: 4500, currency: 'INR' },
            { hotelId: 'A102', name: 'Hotel Beta', price: 3500, currency: 'INR' },
          ],
          durationMs: 40,
        }),
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B101', name: 'Hotel Alpha', price: 4000, currency: 'INR' },
            { hotelId: 'B102', name: 'Hotel Beta', price: 3000, currency: 'INR' },
          ],
          durationMs: 50,
        }),
      },
      'wf-test-2-b-cheaper'
    );

    expect(result.success).toBe(true);
    expect(result.bestHotel).toMatchObject({
      hotelId: 'B102',
      name: 'Hotel Beta',
      price: 3000,
      currency: 'INR',
      supplier: 'Supplier B',
    });
  });

  it('Test 3: selects Supplier A when both suppliers return the exact same price', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => ({
          supplier: 'Supplier A',
          hotels: [
            { hotelId: 'A101', name: 'Parity Plaza', price: 3200, currency: 'INR' },
          ],
          durationMs: 40,
        }),
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B101', name: 'Parity Plaza', price: 3200, currency: 'INR' },
          ],
          durationMs: 40,
        }),
      },
      'wf-test-3-tie-breaker'
    );

    expect(result.success).toBe(true);
    expect(result.bestHotel?.supplier).toBe('Supplier A');
    expect(result.bestHotel?.hotelId).toBe('A101');
    expect(result.bestHotel?.price).toBe(3200);
  });

  it('Test 4: succeeds using surviving supplier when one supplier fails after retries', async () => {
    let attemptsA = 0;
    const result = await runWithActivities(
      {
        supplierAActivity: async () => {
          attemptsA += 1;
          throw ApplicationFailure.retryable('Supplier A HTTP 500', 'SupplierTransientError');
        },
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B201', name: 'Surviving Suites', price: 3100, currency: 'INR' },
          ],
          durationMs: 45,
        }),
      },
      'wf-test-4-one-fails'
    );

    expect(attemptsA).toBe(3); // maximumAttempts: 3
    expect(result.success).toBe(true);
    expect(result.bestHotel?.supplier).toBe('Supplier B');
    expect(result.bestHotel?.price).toBe(3100);
    expect(result.supplierResults.supplierA.status).toBe('FAILED');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
  });

  it('Test 5: returns ALL_SUPPLIERS_FAILED when both suppliers fail', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => {
          throw ApplicationFailure.retryable('Supplier A down', 'SupplierTransientError');
        },
        supplierBActivity: async () => {
          throw ApplicationFailure.retryable('Supplier B down', 'SupplierTransientError');
        },
      },
      'wf-test-5-both-fail'
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('ALL_SUPPLIERS_FAILED');
    expect(result.supplierResults.supplierA.status).toBe('FAILED');
    expect(result.supplierResults.supplierB.status).toBe('FAILED');
    expect(result.bestHotel).toBeUndefined();
  });

  it('Test 6: returns "No hotels found" when both suppliers return empty lists', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => ({
          supplier: 'Supplier A',
          hotels: [],
          durationMs: 30,
        }),
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [],
          durationMs: 30,
        }),
      },
      'wf-test-6-both-empty'
    );

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe('NO_HOTELS_FOUND');
    expect(result.error).toBe('No hotels found');
    expect(result.supplierResults.supplierA.status).toBe('EMPTY');
    expect(result.supplierResults.supplierB.status).toBe('EMPTY');
  });

  it('Test 7: ignores empty supplier list and picks cheapest from non-empty supplier', async () => {
    const result = await runWithActivities(
      {
        supplierAActivity: async () => ({
          supplier: 'Supplier A',
          hotels: [],
          durationMs: 25,
        }),
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B501', name: 'Only Available Inn', price: 3450, currency: 'INR' },
          ],
          durationMs: 35,
        }),
      },
      'wf-test-7-one-empty'
    );

    expect(result.success).toBe(true);
    expect(result.bestHotel?.supplier).toBe('Supplier B');
    expect(result.supplierResults.supplierA.status).toBe('EMPTY');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
  });

  it('Test 8: retries Supplier A twice (FAIL_TWICE_THEN_SUCCESS) and succeeds on 3rd attempt', async () => {
    let attemptCount = 0;
    const result = await runWithActivities(
      {
        supplierAActivity: async () => {
          attemptCount += 1;
          if (attemptCount <= 2) {
            throw ApplicationFailure.retryable(
              `Transient failure attempt ${attemptCount}`,
              'SupplierTransientError'
            );
          }
          return {
            supplier: 'Supplier A',
            hotels: [
              { hotelId: 'A777', name: 'Resilient Grand', price: 2500, currency: 'INR' },
            ],
            durationMs: 20,
          };
        },
        supplierBActivity: async () => ({
          supplier: 'Supplier B',
          hotels: [
            { hotelId: 'B777', name: 'Backup Hotel', price: 4200, currency: 'INR' },
          ],
          durationMs: 20,
        }),
      },
      'wf-test-8-retry-twice-succeed'
    );

    expect(attemptCount).toBe(3);
    expect(result.success).toBe(true);
    expect(result.bestHotel?.supplier).toBe('Supplier A');
    expect(result.bestHotel?.hotelId).toBe('A777');
    expect(result.bestHotel?.price).toBe(2500);
  });

  it('Test 9: cancels slow Supplier A activity after 5s deadline while preserving Supplier B result', async () => {
    let supplierACancelled = false;

    const result = await runWithActivities(
      {
        supplierAActivity: async () => {
          const ctx = Context.current();
          try {
            await sleepWithHeartbeat(12000);
            return {
              supplier: 'Supplier A',
              hotels: [
                { hotelId: 'A999', name: 'Too Slow Hotel', price: 1000, currency: 'INR' },
              ],
              durationMs: 12000,
            };
          } catch (err) {
            if (ctx.cancellationSignal.aborted) {
              supplierACancelled = true;
            }
            throw err;
          }
        },
        supplierBActivity: async () => {
          await sleepWithHeartbeat(150);
          return {
            supplier: 'Supplier B',
            hotels: [
              { hotelId: 'B303', name: 'Fast Reliable Stay', price: 3300, currency: 'INR' },
            ],
            durationMs: 150,
          };
        },
      },
      'wf-test-9-5s-deadline',
      5000
    );

    expect(supplierACancelled).toBe(true);
    expect(result.success).toBe(true);
    expect(result.supplierResults.supplierA.status).toBe('TIMEOUT');
    expect(result.supplierResults.supplierB.status).toBe('SUCCESS');
    expect(result.bestHotel?.supplier).toBe('Supplier B');
    expect(result.bestHotel?.hotelId).toBe('B303');
  });

  it('Test 10: executes Supplier A and Supplier B activities concurrently in parallel', async () => {
    const events: string[] = [];

    const result = await runWithActivities(
      {
        supplierAActivity: async () => {
          events.push('A:start');
          await sleepWithHeartbeat(500);
          events.push('A:end');
          return {
            supplier: 'Supplier A',
            hotels: [{ hotelId: 'A1', name: 'Hotel A', price: 3100, currency: 'INR' }],
            durationMs: 500,
          };
        },
        supplierBActivity: async () => {
          events.push('B:start');
          await sleepWithHeartbeat(500);
          events.push('B:end');
          return {
            supplier: 'Supplier B',
            hotels: [{ hotelId: 'B1', name: 'Hotel B', price: 3300, currency: 'INR' }],
            durationMs: 500,
          };
        },
      },
      'wf-test-10-parallel'
    );

    expect(result.success).toBe(true);
    const firstEndIdx = Math.min(
      events.indexOf('A:end'),
      events.indexOf('B:end')
    );
    expect(events.indexOf('A:start')).toBeLessThan(firstEndIdx);
    expect(events.indexOf('B:start')).toBeLessThan(firstEndIdx);
  });

  it('Test 11: propagates workflow cancellation to activities and never returns a hotel result', async () => {
    let cancelledA = false;
    let cancelledB = false;
    let bothStartedResolve: (() => void) | null = null;
    let startedCount = 0;

    const bothStarted = new Promise<void>((resolve) => {
      bothStartedResolve = resolve;
    });

    const markStarted = () => {
      startedCount += 1;
      if (startedCount >= 2 && bothStartedResolve) {
        bothStartedResolve();
      }
    };

    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'test-hotel-cancel',
      workflowBundle,
      activities: {
        supplierAActivity: async () => {
          const ctx = Context.current();
          markStarted();
          try {
            await sleepWithHeartbeat(10000);
            return {
              supplier: 'Supplier A',
              hotels: [{ hotelId: 'A1', name: 'Should Not Return', price: 2000, currency: 'INR' }],
              durationMs: 10000,
            };
          } catch {
            if (ctx.cancellationSignal.aborted) {
              cancelledA = true;
            }
            throw new CancelledFailure('Cancelled A');
          }
        },
        supplierBActivity: async () => {
          const ctx = Context.current();
          markStarted();
          try {
            await sleepWithHeartbeat(10000);
            return {
              supplier: 'Supplier B',
              hotels: [{ hotelId: 'B1', name: 'Should Not Return', price: 2100, currency: 'INR' }],
              durationMs: 10000,
            };
          } catch {
            if (ctx.cancellationSignal.aborted) {
              cancelledB = true;
            }
            throw new CancelledFailure('Cancelled B');
          }
        },
        compareHotelRatesActivity,
      },
    });

    await worker.runUntil(async () => {
      const handle = await testEnv.client.workflow.start(hotelSearchWorkflow, {
        taskQueue: 'test-hotel-cancel',
        workflowId: 'wf-test-11-cancel',
        args: [
          {
            city: 'Mumbai',
            checkIn: '2026-12-20',
            checkOut: '2026-12-23',
          },
        ],
      });

      await bothStarted;
      await handle.cancel();

      await expect(handle.result()).rejects.toThrow(WorkflowFailedError);

      const desc = await handle.describe();
      expect(desc.status.name).toBe('CANCELLED');
    });

    expect(cancelledA).toBe(true);
    expect(cancelledB).toBe(true);
  });
});
