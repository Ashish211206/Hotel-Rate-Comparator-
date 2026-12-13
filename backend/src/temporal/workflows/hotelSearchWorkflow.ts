import {
  ActivityCancellationType,
  CancellationScope,
  defineQuery,
  isCancellation,
  proxyActivities,
  setHandler,
  workflowInfo,
} from '@temporalio/workflow';
import type * as activities from '../activities/supplierActivities';
import {
  HotelOffer,
  HotelSearchInput,
  HotelSearchResult,
  SearchProgress,
  SupplierActivityOutput,
  SupplierStatusDetail,
} from '../types';

export const DEFAULT_SUPPLIER_DEADLINE_MS = 5000;

export const getSearchProgressQuery = defineQuery<SearchProgress>('getSearchProgress');

function getActivities(input: HotelSearchInput) {
  const retry = input.retryPolicy ?? {
    initialInterval: '1s',
    backoffCoefficient: 2,
    maximumAttempts: 3,
  };

  return proxyActivities<typeof activities>({
    startToCloseTimeout: '15s',
    heartbeatTimeout: '2s',
    cancellationType: ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,
    retry: {
      initialInterval: retry.initialInterval as `${number}s` | `${number}ms`,
      backoffCoefficient: retry.backoffCoefficient,
      maximumAttempts: retry.maximumAttempts,
    },
  });
}

async function executeSupplierWithDeadline(
  runActivity: () => Promise<SupplierActivityOutput>,
  deadlineMs: number,
  onUpdate: (detail: SupplierStatusDetail) => void
): Promise<SupplierStatusDetail & { hotels: HotelOffer[] }> {
  try {
    const output = await CancellationScope.withTimeout(deadlineMs, async () => {
      return await runActivity();
    });

    const cheapestPrice =
      output.hotels.length > 0
        ? Math.min(...output.hotels.map((hotel) => hotel.price))
        : undefined;

    const detail: SupplierStatusDetail & { hotels: HotelOffer[] } = {
      status: output.hotels.length > 0 ? 'SUCCESS' : 'EMPTY',
      hotelsCount: output.hotels.length,
      cheapestPrice,
      hotels: output.hotels,
      durationMs: output.durationMs,
    };
    onUpdate(detail);
    return detail;
  } catch (err) {
    // Propagate workflow-level cancellation immediately so no stale result is returned
    if (CancellationScope.current().consideredCancelled) {
      const cancelledDetail: SupplierStatusDetail & { hotels: HotelOffer[] } = {
        status: 'CANCELLED',
        hotelsCount: 0,
        hotels: [],
        error: 'Search cancelled by user',
      };
      onUpdate(cancelledDetail);
      throw err;
    }

    // Cancellation triggered by the local 5-second timeout scope
    if (isCancellation(err)) {
      const timeoutDetail: SupplierStatusDetail & { hotels: HotelOffer[] } = {
        status: 'TIMEOUT',
        hotelsCount: 0,
        hotels: [],
        error: `Supplier timed out after ${deadlineMs}ms`,
      };
      onUpdate(timeoutDetail);
      return timeoutDetail;
    }

    const message = err instanceof Error ? err.message : 'Supplier request failed';
    const failedDetail: SupplierStatusDetail & { hotels: HotelOffer[] } = {
      status: 'FAILED',
      hotelsCount: 0,
      hotels: [],
      error: message,
    };
    onUpdate(failedDetail);
    return failedDetail;
  }
}

export async function hotelSearchWorkflow(
  input: HotelSearchInput
): Promise<HotelSearchResult> {
  const deadlineMs = input.supplierDeadlineMs ?? DEFAULT_SUPPLIER_DEADLINE_MS;
  const { workflowId } = workflowInfo();
  const { supplierAActivity, supplierBActivity, compareHotelRatesActivity } =
    getActivities(input);

  const progress: SearchProgress = {
    phase: 'STARTING',
    supplierA: { status: 'PENDING', hotelsCount: 0 },
    supplierB: { status: 'PENDING', hotelsCount: 0 },
  };

  setHandler(getSearchProgressQuery, () => progress);

  progress.phase = 'FETCHING_SUPPLIERS';
  progress.supplierA = { status: 'RUNNING', hotelsCount: 0 };
  progress.supplierB = { status: 'RUNNING', hotelsCount: 0 };

  const activityInput = {
    city: input.city,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
  };

  const [settledA, settledB] = await Promise.allSettled([
    executeSupplierWithDeadline(
      () => supplierAActivity(activityInput),
      deadlineMs,
      (detail) => {
        progress.supplierA = detail;
      }
    ),
    executeSupplierWithDeadline(
      () => supplierBActivity(activityInput),
      deadlineMs,
      (detail) => {
        progress.supplierB = detail;
      }
    ),
  ]);

  if (CancellationScope.current().consideredCancelled) {
    progress.phase = 'CANCELLED';
    const cancelErr =
      settledA.status === 'rejected'
        ? settledA.reason
        : settledB.status === 'rejected'
          ? settledB.reason
          : new Error('Workflow cancelled');
    throw cancelErr;
  }

  const supplierAResult =
    settledA.status === 'fulfilled'
      ? settledA.value
      : {
          status: 'FAILED' as const,
          hotelsCount: 0,
          hotels: [] as HotelOffer[],
          error:
            settledA.reason instanceof Error
              ? settledA.reason.message
              : 'Supplier A failed',
        };

  const supplierBResult =
    settledB.status === 'fulfilled'
      ? settledB.value
      : {
          status: 'FAILED' as const,
          hotelsCount: 0,
          hotels: [] as HotelOffer[],
          error:
            settledB.reason instanceof Error
              ? settledB.reason.message
              : 'Supplier B failed',
        };

  progress.phase = 'COMPARING_RATES';

  const result = await compareHotelRatesActivity({
    city: input.city,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    supplierAResult,
    supplierBResult,
  });

  progress.phase = result.success ? 'COMPLETED' : 'FAILED';

  return {
    ...result,
    workflowId,
  };
}
