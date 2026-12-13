import dotenv from 'dotenv';
import { SupplierMode } from '../temporal/types';

dotenv.config();

const VALID_MODES: SupplierMode[] = [
  'SUCCESS',
  'DELAY',
  'TIMEOUT',
  'EMPTY',
  'ERROR',
  'FAIL_TWICE_THEN_SUCCESS',
];

function parseSupplierMode(value: string | undefined, fallback: SupplierMode): SupplierMode {
  if (!value) return fallback;
  const upper = value.toUpperCase() as SupplierMode;
  return VALID_MODES.includes(upper) ? upper : fallback;
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  port: parseNumber(process.env.PORT, 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  temporalAddress: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
  temporalNamespace: process.env.TEMPORAL_NAMESPACE || 'default',
  temporalTaskQueue: process.env.TEMPORAL_TASK_QUEUE || 'hotel-rate-search',
  supplierDeadlineMs: parseNumber(process.env.SUPPLIER_DEADLINE_MS, 5000),
  retryInitialInterval: process.env.ACTIVITY_RETRY_INITIAL_INTERVAL || '1s',
  retryBackoffCoefficient: parseNumber(process.env.ACTIVITY_RETRY_BACKOFF_COEFFICIENT, 2),
  retryMaxAttempts: parseNumber(process.env.ACTIVITY_RETRY_MAX_ATTEMPTS, 3),
  supplierAUrl: process.env.SUPPLIER_A_URL || 'http://localhost:4000/supplierA/hotels',
  supplierBUrl: process.env.SUPPLIER_B_URL || 'http://localhost:4000/supplierB/hotels',
  supplierAMode: parseSupplierMode(process.env.SUPPLIER_A_MODE, 'SUCCESS'),
  supplierADelayMs: parseNumber(process.env.SUPPLIER_A_DELAY_MS, 150),
  supplierBMode: parseSupplierMode(process.env.SUPPLIER_B_MODE, 'SUCCESS'),
  supplierBDelayMs: parseNumber(process.env.SUPPLIER_B_DELAY_MS, 250),
};
