import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { config } from './config/env';
import { supplierRouter } from './suppliers/supplierRouter';
import {
  TemporalWorkflowService,
  WorkflowNotFoundAppError,
  WorkflowService,
} from './temporal/client';
import { validateHotelSearchInput } from './utils/validation';

export function createApp(
  workflowService: WorkflowService = new TemporalWorkflowService()
): Express {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    })
  );
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', async (_req: Request, res: Response) => {
    const temporalConnected = await workflowService.isHealthy();
    res.status(temporalConnected ? 200 : 503).json({
      status: temporalConnected ? 'ok' : 'degraded',
      service: 'staycompare-backend',
      temporalConnected,
      timestamp: new Date().toISOString(),
    });
  });

  // Mount Mock Supplier A & B endpoints and config endpoints
  app.use(supplierRouter);

  // A. Start Hotel Search
  app.post(
    '/api/search-hotels',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const validation = validateHotelSearchInput(req.body);
        if (!validation.valid || !validation.normalized) {
          res.status(400).json({
            success: false,
            error: 'Invalid search parameters.',
            errors: validation.errors,
          });
          return;
        }

        const workflowId = `hotel-search-${uuidv4()}`;
        const started = await workflowService.startHotelSearch(
          workflowId,
          validation.normalized
        );

        res.status(202).json({
          success: true,
          workflowId: started.workflowId,
          status: started.status,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // B. Get Search Status
  app.get(
    '/api/search-hotels/:workflowId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const workflowId = String(req.params.workflowId);
        const statusResponse = await workflowService.getHotelSearchStatus(workflowId);
        res.status(200).json(statusResponse);
      } catch (err) {
        if (err instanceof WorkflowNotFoundAppError) {
          res.status(404).json({
            success: false,
            error: err.message,
          });
          return;
        }
        next(err);
      }
    }
  );

  // C. Cancel Search
  app.delete(
    '/api/search-hotels/:workflowId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const workflowId = String(req.params.workflowId);
        const result = await workflowService.cancelHotelSearch(workflowId);
        res.status(200).json(result);
      } catch (err) {
        if (err instanceof WorkflowNotFoundAppError) {
          res.status(404).json({
            success: false,
            error: err.message,
          });
          return;
        }
        next(err);
      }
    }
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Internal server error';
    const isTemporalUnavailable =
      message.includes('TransportError') ||
      message.includes('ECONNREFUSED') ||
      message.includes('Failed to connect');

    console.error('[StayCompare API] Request failed:', err);
    res.status(isTemporalUnavailable ? 503 : 500).json({
      success: false,
      error: isTemporalUnavailable
        ? 'Temporal workflow engine is currently unavailable. Please ensure Temporal Server is running.'
        : 'An unexpected server error occurred.',
    });
  });

  return app;
}
