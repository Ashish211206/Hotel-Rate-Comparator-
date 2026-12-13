import request from 'supertest';
import { createApp } from '../app';
import { mockSupplierStore } from '../suppliers/mockSupplierStore';
import {
  SearchStatusResponse,
  WorkflowNotFoundAppError,
  WorkflowService,
} from '../temporal/client';
import { HotelSearchInput } from '../temporal/types';

function createMockWorkflowService(): jest.Mocked<WorkflowService> {
  return {
    startHotelSearch: jest.fn(async (workflowId: string, _input: HotelSearchInput) => ({
      workflowId,
      status: 'RUNNING' as const,
    })),
    getHotelSearchStatus: jest.fn(async (workflowId: string): Promise<SearchStatusResponse> => ({
      success: true,
      workflowId,
      status: 'COMPLETED',
      city: 'Delhi',
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      bestHotel: {
        hotelId: 'B102',
        name: 'City Comfort Connaught',
        price: 8850,
        currency: 'INR',
        supplier: 'Supplier B',
        city: 'Delhi',
        checkIn: '2026-12-20',
        checkOut: '2026-12-23',
      },
      supplierResults: {
        supplierA: { status: 'SUCCESS', hotelsCount: 3, cheapestPrice: 9600 },
        supplierB: { status: 'SUCCESS', hotelsCount: 3, cheapestPrice: 8850 },
      },
    })),
    cancelHotelSearch: jest.fn(async (workflowId: string) => ({
      success: true,
      workflowId,
      status: 'CANCELLED' as const,
      message: 'Workflow cancellation requested successfully.',
    })),
    isHealthy: jest.fn(async () => true),
  };
}

describe('Backend API & Mock Suppliers (Supertest)', () => {
  beforeEach(() => {
    mockSupplierStore.reset();
  });

  describe('GET /health', () => {
    it('returns backend health status', async () => {
      const workflowService = createMockWorkflowService();
      const app = createApp(workflowService);

      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.temporalConnected).toBe(true);
    });

    it('reports a degraded service and 503 when Temporal is unreachable', async () => {
      const workflowService = createMockWorkflowService();
      workflowService.isHealthy.mockResolvedValueOnce(false);
      const app = createApp(workflowService);

      const res = await request(app).get('/health');
      expect(res.status).toBe(503);
      expect(res.body.status).toBe('degraded');
      expect(res.body.temporalConnected).toBe(false);
    });
  });

  describe('POST /api/search-hotels', () => {
    it('validates missing city and invalid dates', async () => {
      const app = createApp(createMockWorkflowService());

      const res = await request(app).post('/api/search-hotels').send({
        city: '',
        checkIn: '2020-01-01',
        checkOut: '2020-01-01',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.city).toBeDefined();
      expect(res.body.errors.checkIn).toMatch(/past/i);
      expect(res.body.errors.checkOut).toBeDefined();
    });

    it('rejects checkOut on or before checkIn', async () => {
      const app = createApp(createMockWorkflowService());

      const res = await request(app).post('/api/search-hotels').send({
        city: 'Delhi',
        checkIn: '2027-05-10',
        checkOut: '2027-05-10',
      });

      expect(res.status).toBe(400);
      expect(res.body.errors.checkOut).toMatch(/after check-in/i);
    });

    it('starts a Temporal workflow and returns workflowId immediately', async () => {
      const workflowService = createMockWorkflowService();
      const app = createApp(workflowService);

      const res = await request(app).post('/api/search-hotels').send({
        city: 'Delhi',
        checkIn: '2027-05-10',
        checkOut: '2027-05-13',
      });

      expect(res.status).toBe(202);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('RUNNING');
      expect(res.body.workflowId).toMatch(/^hotel-search-/);
      expect(workflowService.startHotelSearch).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /api/search-hotels/:workflowId', () => {
    it('returns workflow status and result', async () => {
      const workflowService = createMockWorkflowService();
      const app = createApp(workflowService);

      const res = await request(app).get('/api/search-hotels/hotel-search-123');
      expect(res.status).toBe(200);
      expect(res.body.workflowId).toBe('hotel-search-123');
      expect(res.body.status).toBe('COMPLETED');
      expect(res.body.bestHotel.supplier).toBe('Supplier B');
    });

    it('returns 404 when workflowId does not exist', async () => {
      const workflowService = createMockWorkflowService();
      workflowService.getHotelSearchStatus.mockRejectedValueOnce(
        new WorkflowNotFoundAppError('missing-wf')
      );
      const app = createApp(workflowService);

      const res = await request(app).get('/api/search-hotels/missing-wf');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('DELETE /api/search-hotels/:workflowId', () => {
    it('cancels the running workflow', async () => {
      const workflowService = createMockWorkflowService();
      const app = createApp(workflowService);

      const res = await request(app).delete('/api/search-hotels/hotel-search-123');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('CANCELLED');
      expect(workflowService.cancelHotelSearch).toHaveBeenCalledWith('hotel-search-123');
    });
  });

  describe('Mock Supplier A & Supplier B APIs', () => {
    it('rejects malformed dates instead of silently inventing a one-night stay', async () => {
      const app = createApp(createMockWorkflowService());
      const res = await request(app)
        .get('/supplierA/hotels')
        .query({ city: 'Delhi', checkIn: '2027-02-30', checkOut: '2027-03-01' });
      expect(res.status).toBe(400);
      expect(res.body.errors.checkIn).toMatch(/valid YYYY-MM-DD/i);
    });

    it('returns distinct hotel lists in INR in SUCCESS mode', async () => {
      const app = createApp(createMockWorkflowService());

      const resA = await request(app)
        .get('/supplierA/hotels')
        .query({ city: 'Delhi', checkIn: '2027-05-10', checkOut: '2027-05-11' });
      const resB = await request(app)
        .get('/supplierB/hotels')
        .query({ city: 'Delhi', checkIn: '2027-05-10', checkOut: '2027-05-11' });

      expect(resA.status).toBe(200);
      expect(resA.body.supplier).toBe('Supplier A');
      expect(resA.body.hotels.length).toBeGreaterThan(0);
      expect(resA.body.hotels[0].currency).toBe('INR');

      expect(resB.status).toBe(200);
      expect(resB.body.supplier).toBe('Supplier B');
      expect(resB.body.hotels[0].price).not.toBe(resA.body.hotels[0].price);
    });

    it('supports EMPTY and ERROR modes via config endpoint', async () => {
      const app = createApp(createMockWorkflowService());

      await request(app)
        .put('/api/mock-suppliers/config')
        .send({
          supplierA: { mode: 'EMPTY', delayMs: 0 },
          supplierB: { mode: 'ERROR', delayMs: 0 },
        })
        .expect(200);

      const resA = await request(app)
        .get('/supplierA/hotels')
        .query({ city: 'Delhi', checkIn: '2027-05-10', checkOut: '2027-05-11' });
      expect(resA.status).toBe(200);
      expect(resA.body.hotels).toEqual([]);

      const resB = await request(app)
        .get('/supplierB/hotels')
        .query({ city: 'Delhi', checkIn: '2027-05-10', checkOut: '2027-05-11' });
      expect(resB.status).toBe(500);
    });

    it('supports FAIL_TWICE_THEN_SUCCESS mode', async () => {
      const app = createApp(createMockWorkflowService());

      await request(app)
        .put('/api/mock-suppliers/config')
        .send({
          supplierA: { mode: 'FAIL_TWICE_THEN_SUCCESS', delayMs: 0 },
        })
        .expect(200);

      const headers = { 'x-temporal-workflow-id': 'wf-retry-test' };
      const query = { city: 'Delhi', checkIn: '2027-05-10', checkOut: '2027-05-11' };

      await request(app).get('/supplierA/hotels').set(headers).query(query).expect(500);
      await request(app).get('/supplierA/hotels').set(headers).query(query).expect(500);
      const res3 = await request(app)
        .get('/supplierA/hotels')
        .set(headers)
        .query(query)
        .expect(200);

      expect(res3.body.hotels.length).toBeGreaterThan(0);
    });
  });
});
