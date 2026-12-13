import { HotelOffer, SupplierMode } from '../temporal/types';
import { config } from '../config/env';

export interface SupplierBehaviorConfig {
  mode: SupplierMode;
  delayMs: number;
}

export interface MockSuppliersState {
  supplierA: SupplierBehaviorConfig;
  supplierB: SupplierBehaviorConfig;
}

const VALID_MODES: SupplierMode[] = [
  'SUCCESS',
  'DELAY',
  'TIMEOUT',
  'EMPTY',
  'ERROR',
  'FAIL_TWICE_THEN_SUCCESS',
];

export function isValidSupplierMode(mode: string): mode is SupplierMode {
  return VALID_MODES.includes(mode as SupplierMode);
}

class MockSupplierStore {
  private state: MockSuppliersState;
  private attemptCounters = new Map<string, number>();

  constructor() {
    this.state = {
      supplierA: {
        mode: config.supplierAMode,
        delayMs: config.supplierADelayMs,
      },
      supplierB: {
        mode: config.supplierBMode,
        delayMs: config.supplierBDelayMs,
      },
    };
  }

  getConfig(): MockSuppliersState {
    return {
      supplierA: { ...this.state.supplierA },
      supplierB: { ...this.state.supplierB },
    };
  }

  updateConfig(partial: {
    supplierA?: Partial<SupplierBehaviorConfig>;
    supplierB?: Partial<SupplierBehaviorConfig>;
  }): MockSuppliersState {
    if (partial.supplierA) {
      if (partial.supplierA.mode && isValidSupplierMode(partial.supplierA.mode)) {
        this.state.supplierA.mode = partial.supplierA.mode;
      }
      if (
        typeof partial.supplierA.delayMs === 'number' &&
        Number.isFinite(partial.supplierA.delayMs) &&
        partial.supplierA.delayMs >= 0
      ) {
        this.state.supplierA.delayMs = partial.supplierA.delayMs;
      }
    }

    if (partial.supplierB) {
      if (partial.supplierB.mode && isValidSupplierMode(partial.supplierB.mode)) {
        this.state.supplierB.mode = partial.supplierB.mode;
      }
      if (
        typeof partial.supplierB.delayMs === 'number' &&
        Number.isFinite(partial.supplierB.delayMs) &&
        partial.supplierB.delayMs >= 0
      ) {
        this.state.supplierB.delayMs = partial.supplierB.delayMs;
      }
    }

    return this.getConfig();
  }

  reset(): MockSuppliersState {
    this.state = {
      supplierA: {
        mode: config.supplierAMode,
        delayMs: config.supplierADelayMs,
      },
      supplierB: {
        mode: config.supplierBMode,
        delayMs: config.supplierBDelayMs,
      },
    };
    this.attemptCounters.clear();
    return this.getConfig();
  }

  nextAttempt(supplierKey: 'supplierA' | 'supplierB', requestKey: string): number {
    const key = `${supplierKey}:${requestKey}`;
    const count = (this.attemptCounters.get(key) ?? 0) + 1;
    this.attemptCounters.set(key, count);
    return count;
  }

  clearAttempts(): void {
    this.attemptCounters.clear();
  }
}

export const mockSupplierStore = new MockSupplierStore();

const CITY_CATALOG_A: Record<string, HotelOffer[]> = {
  delhi: [
    { hotelId: 'A101', name: 'The Grand Imperial Delhi', price: 4500, currency: 'INR' },
    { hotelId: 'A102', name: 'City Comfort Connaught', price: 3200, currency: 'INR' },
    { hotelId: 'A103', name: 'Aerocity Executive Suites', price: 5400, currency: 'INR' },
  ],
  mumbai: [
    { hotelId: 'A201', name: 'Marine Drive Residency', price: 6200, currency: 'INR' },
    { hotelId: 'A202', name: 'Bandra Bay Boutique', price: 4800, currency: 'INR' },
    { hotelId: 'A203', name: 'Powai Lakeview Inn', price: 3900, currency: 'INR' },
  ],
  bengaluru: [
    { hotelId: 'A301', name: 'Indiranagar Garden Stay', price: 3600, currency: 'INR' },
    { hotelId: 'A302', name: 'MG Road Grand', price: 5100, currency: 'INR' },
  ],
  jaipur: [
    { hotelId: 'A401', name: 'Pink City Heritage Haveli', price: 4100, currency: 'INR' },
    { hotelId: 'A402', name: 'Amer Courtyard Suites', price: 2950, currency: 'INR' },
  ],
  goa: [
    { hotelId: 'A501', name: 'Calangute Palm Resort', price: 5800, currency: 'INR' },
    { hotelId: 'A502', name: 'Panjim Riverside Hotel', price: 3750, currency: 'INR' },
  ],
};

const CITY_CATALOG_B: Record<string, HotelOffer[]> = {
  delhi: [
    { hotelId: 'B101', name: 'The Grand Imperial Delhi', price: 4100, currency: 'INR' },
    { hotelId: 'B102', name: 'City Comfort Connaught', price: 2950, currency: 'INR' },
    { hotelId: 'B103', name: 'Lutyens Heritage Stay', price: 4900, currency: 'INR' },
  ],
  mumbai: [
    { hotelId: 'B201', name: 'Marine Drive Residency', price: 5950, currency: 'INR' },
    { hotelId: 'B202', name: 'Colaba Harbour Hotel', price: 4300, currency: 'INR' },
    { hotelId: 'B203', name: 'Powai Lakeview Inn', price: 4150, currency: 'INR' },
  ],
  bengaluru: [
    { hotelId: 'B301', name: 'Indiranagar Garden Stay', price: 3350, currency: 'INR' },
    { hotelId: 'B302', name: 'Koramangala Urban Nest', price: 2800, currency: 'INR' },
  ],
  jaipur: [
    { hotelId: 'B401', name: 'Pink City Heritage Haveli', price: 3800, currency: 'INR' },
    { hotelId: 'B402', name: 'Johari Bazaar Palace Inn', price: 3150, currency: 'INR' },
  ],
  goa: [
    { hotelId: 'B501', name: 'Baga Shoreline Villas', price: 5200, currency: 'INR' },
    { hotelId: 'B502', name: 'Panjim Riverside Hotel', price: 3900, currency: 'INR' },
  ],
};

function calculateNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(checkIn);
  const end = Date.parse(checkOut);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 1;
  }
  const nights = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return Math.max(1, nights);
}

export function getCatalogHotels(
  supplierKey: 'supplierA' | 'supplierB',
  city: string,
  checkIn: string,
  checkOut: string
): HotelOffer[] {
  const normalizedCity = city.trim().toLowerCase();
  const catalog = supplierKey === 'supplierA' ? CITY_CATALOG_A : CITY_CATALOG_B;
  const matched = catalog[normalizedCity];

  const baseHotels: HotelOffer[] = matched
    ? matched.map((h) => ({ ...h }))
    : supplierKey === 'supplierA'
      ? [
          {
            hotelId: 'A901',
            name: `${city.trim()} Grand Palace`,
            price: 4600,
            currency: 'INR',
          },
          {
            hotelId: 'A902',
            name: `${city.trim()} Central Inn`,
            price: 3400,
            currency: 'INR',
          },
        ]
      : [
          {
            hotelId: 'B901',
            name: `${city.trim()} Grand Palace`,
            price: 4300,
            currency: 'INR',
          },
          {
            hotelId: 'B902',
            name: `${city.trim()} Express Suites`,
            price: 3100,
            currency: 'INR',
          },
        ];

  const nights = calculateNights(checkIn, checkOut);
  // Scale per-night base price by nights so total stay cost reflects selected dates
  return baseHotels.map((hotel) => ({
    ...hotel,
    price: hotel.price * nights,
  }));
}
