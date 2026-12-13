import axios, { AxiosError } from 'axios';
import {
  ApplicationFailure,
  CancelledFailure,
  Context,
} from '@temporalio/activity';
import { config } from '../../config/env';
import {
  CompareRatesInput,
  HotelOffer,
  HotelSearchResult,
  RankedHotelOffer,
  SupplierActivityInput,
  SupplierActivityOutput,
  SupplierName,
} from '../types';

interface SupplierApiResponse {
  supplier: string;
  hotels: unknown;
}

function validateSupplierOffers(value: unknown, supplier: SupplierName): HotelOffer[] {
  if (!Array.isArray(value)) {
    throw ApplicationFailure.nonRetryable(
      `${supplier} returned an invalid hotels payload`,
      'SupplierInvalidResponse'
    );
  }

  const valid = value.every((offer): offer is HotelOffer => {
    if (!offer || typeof offer !== 'object') return false;
    const item = offer as Record<string, unknown>;
    return (
      typeof item.hotelId === 'string' && item.hotelId.length > 0 &&
      typeof item.name === 'string' && item.name.length > 0 &&
      typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0 &&
      typeof item.currency === 'string' && /^[A-Z]{3}$/.test(item.currency)
    );
  });

  if (!valid) {
    throw ApplicationFailure.nonRetryable(
      `${supplier} returned one or more invalid hotel offers`,
      'SupplierInvalidResponse'
    );
  }
  return value;
}

export function compareHotelRates(input: CompareRatesInput): HotelSearchResult {
  const { city, checkIn, checkOut, supplierAResult, supplierBResult } = input;

  const offersA: RankedHotelOffer[] = (supplierAResult.hotels || []).map((h) => ({
    ...h,
    supplier: 'Supplier A',
  }));
  const offersB: RankedHotelOffer[] = (supplierBResult.hotels || []).map((h) => ({
    ...h,
    supplier: 'Supplier B',
  }));

  const allOffers = [...offersA, ...offersB].sort((a, b) => {
    if (a.price !== b.price) {
      return a.price - b.price;
    }
    // Deterministic tie-breaker: prefer Supplier A when prices match
    if (a.supplier !== b.supplier) {
      return a.supplier === 'Supplier A' ? -1 : 1;
    }
    return a.hotelId.localeCompare(b.hotelId);
  });

  const supplierResults = {
    supplierA: {
      status: supplierAResult.status,
      hotelsCount: supplierAResult.hotelsCount,
      cheapestPrice: supplierAResult.cheapestPrice,
      hotels: supplierAResult.hotels,
      error: supplierAResult.error,
      durationMs: supplierAResult.durationMs,
    },
    supplierB: {
      status: supplierBResult.status,
      hotelsCount: supplierBResult.hotelsCount,
      cheapestPrice: supplierBResult.cheapestPrice,
      hotels: supplierBResult.hotels,
      error: supplierBResult.error,
      durationMs: supplierBResult.durationMs,
    },
  };

  if (allOffers.length === 0) {
    const aFailed =
      supplierAResult.status === 'FAILED' || supplierAResult.status === 'TIMEOUT';
    const bFailed =
      supplierBResult.status === 'FAILED' || supplierBResult.status === 'TIMEOUT';

    if (aFailed && bFailed) {
      return {
        success: false,
        city,
        checkIn,
        checkOut,
        supplierResults,
        errorCode: 'ALL_SUPPLIERS_FAILED',
        error: 'Both hotel suppliers failed or timed out. Please try again.',
      };
    }

    return {
      success: false,
      city,
      checkIn,
      checkOut,
      supplierResults,
      errorCode: 'NO_HOTELS_FOUND',
      error: 'No hotels found',
    };
  }

  const cheapest = allOffers[0];

  return {
    success: true,
    city,
    checkIn,
    checkOut,
    bestHotel: {
      hotelId: cheapest.hotelId,
      name: cheapest.name,
      price: cheapest.price,
      currency: cheapest.currency,
      supplier: cheapest.supplier,
      city,
      checkIn,
      checkOut,
    },
    allOffers,
    supplierResults,
  };
}

async function fetchSupplierHotels(
  supplierLabel: SupplierName,
  url: string,
  input: SupplierActivityInput
): Promise<SupplierActivityOutput> {
  const ctx = Context.current();
  const startedAt = Date.now();
  const abortController = new AbortController();

  const onCancel = () => {
    abortController.abort();
  };

  if (ctx.cancellationSignal.aborted) {
    throw new CancelledFailure(`${supplierLabel} activity cancelled before start`);
  }

  ctx.cancellationSignal.addEventListener('abort', onCancel, { once: true });

  // Heartbeat periodically so Temporal delivers cancellation signals promptly
  const heartbeatInterval = setInterval(() => {
    try {
      ctx.heartbeat({ supplier: supplierLabel, elapsedMs: Date.now() - startedAt });
    } catch {
      // Ignore heartbeat errors if context already closed
    }
  }, 200);

  try {
    const workflowId = ctx.info.workflowExecution?.workflowId ?? 'standalone';
    const response = await axios.get<SupplierApiResponse>(url, {
      params: {
        city: input.city,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
      },
      headers: {
        'x-temporal-workflow-id': workflowId,
      },
      signal: abortController.signal,
      timeout: 15000,
    });

    const hotels = validateSupplierOffers(response.data?.hotels, supplierLabel);
    return {
      supplier: supplierLabel,
      hotels,
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (ctx.cancellationSignal.aborted || axios.isCancel(err)) {
      throw new CancelledFailure(`${supplierLabel} activity cancelled`);
    }

    if (err instanceof AxiosError) {
      const status = err.response?.status;
      if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
        throw ApplicationFailure.nonRetryable(
          `${supplierLabel} rejected request with HTTP ${status}`,
          'SupplierValidationError'
        );
      }
      throw ApplicationFailure.retryable(
        `${supplierLabel} request failed: ${err.message}`,
        'SupplierTransientError'
      );
    }

    throw ApplicationFailure.retryable(
      `${supplierLabel} unexpected error: ${err instanceof Error ? err.message : String(err)}`,
      'SupplierUnexpectedError'
    );
  } finally {
    clearInterval(heartbeatInterval);
    ctx.cancellationSignal.removeEventListener('abort', onCancel);
  }
}

export async function supplierAActivity(
  input: SupplierActivityInput
): Promise<SupplierActivityOutput> {
  return fetchSupplierHotels('Supplier A', config.supplierAUrl, input);
}

export async function supplierBActivity(
  input: SupplierActivityInput
): Promise<SupplierActivityOutput> {
  return fetchSupplierHotels('Supplier B', config.supplierBUrl, input);
}

export async function compareHotelRatesActivity(
  input: CompareRatesInput
): Promise<HotelSearchResult> {
  return compareHotelRates(input);
}
