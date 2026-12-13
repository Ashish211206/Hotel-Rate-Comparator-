import { Request, Response, Router } from 'express';
import { SupplierName } from '../temporal/types';
import {
  getCatalogHotels,
  isValidSupplierMode,
  mockSupplierStore,
} from './mockSupplierStore';
import { validateHotelSearchInput } from '../utils/validation';

function waitWithCancel(ms: number, res: Response): Promise<boolean> {
  if (ms <= 0) return Promise.resolve(true);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      res.off('close', onClose);
      resolve(true);
    }, ms);

    const onClose = () => {
      clearTimeout(timer);
      resolve(false);
    };

    res.on('close', onClose);
  });
}

function createSupplierHandler(supplierKey: 'supplierA' | 'supplierB', supplierLabel: SupplierName) {
  return async (req: Request, res: Response): Promise<void> => {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const checkIn = typeof req.query.checkIn === 'string' ? req.query.checkIn.trim() : '';
    const checkOut = typeof req.query.checkOut === 'string' ? req.query.checkOut.trim() : '';

    const validation = validateHotelSearchInput({ city, checkIn, checkOut });
    if (!validation.valid) {
      res.status(400).json({
        success: false,
        error: 'Invalid supplier search parameters.',
        errors: validation.errors,
      });
      return;
    }

    const fullConfig = mockSupplierStore.getConfig();
    const supplierConfig = fullConfig[supplierKey];
    const mode = supplierConfig.mode;

    if (mode === 'ERROR') {
      res.status(500).json({
        supplier: supplierLabel,
        error: `${supplierLabel} simulated upstream service error (HTTP 500)`,
      });
      return;
    }

    if (mode === 'FAIL_TWICE_THEN_SUCCESS') {
      const requestKey =
        (typeof req.header('x-temporal-workflow-id') === 'string' &&
          req.header('x-temporal-workflow-id')) ||
        `${city}:${checkIn}:${checkOut}`;
      const attempt = mockSupplierStore.nextAttempt(supplierKey, requestKey);
      if (attempt <= 2) {
        res.status(500).json({
          supplier: supplierLabel,
          attempt,
          error: `${supplierLabel} transient error on attempt ${attempt}`,
        });
        return;
      }
    }

    let delayMs = supplierConfig.delayMs;
    if (mode === 'DELAY') {
      delayMs = Math.max(supplierConfig.delayMs, 1500);
    } else if (mode === 'TIMEOUT') {
      delayMs = Math.max(supplierConfig.delayMs, 8000);
    }

    const completed = await waitWithCancel(delayMs, res);
    if (!completed || res.writableEnded) {
      return;
    }

    if (mode === 'EMPTY') {
      res.status(200).json({
        supplier: supplierLabel,
        hotels: [],
      });
      return;
    }

    const hotels = getCatalogHotels(supplierKey, city, checkIn, checkOut);
    res.status(200).json({
      supplier: supplierLabel,
      hotels,
    });
  };
}

export const supplierRouter = Router();

supplierRouter.get('/supplierA/hotels', createSupplierHandler('supplierA', 'Supplier A'));
supplierRouter.get('/supplierB/hotels', createSupplierHandler('supplierB', 'Supplier B'));

supplierRouter.get('/api/mock-suppliers/config', (_req: Request, res: Response) => {
  res.json({
    success: true,
    config: mockSupplierStore.getConfig(),
  });
});

supplierRouter.put('/api/mock-suppliers/config', (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(404).json({ success: false, error: 'Not found.' });
    return;
  }
  const body = req.body ?? {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ success: false, error: 'Expected a configuration object.' });
    return;
  }
  for (const key of ['supplierA', 'supplierB'] as const) {
    if (body[key]?.mode && !isValidSupplierMode(body[key].mode)) {
      res.status(400).json({
        success: false,
        error: `Invalid mode for ${key}: ${body[key].mode}`,
      });
      return;
    }
  }

  const updated = mockSupplierStore.updateConfig(body);
  mockSupplierStore.clearAttempts();
  res.json({
    success: true,
    config: updated,
  });
});

supplierRouter.post('/api/mock-suppliers/reset', (_req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(404).json({ success: false, error: 'Not found.' });
    return;
  }
  const reset = mockSupplierStore.reset();
  res.json({
    success: true,
    config: reset,
  });
});
