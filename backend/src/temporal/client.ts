import {
  Client,
  Connection,
  WorkflowFailedError,
  WorkflowNotFoundError,
} from '@temporalio/client';
import { config } from '../config/env';
import {
  HotelSearchInput,
  HotelSearchResult,
  SearchProgress,
} from './types';
import {
  getSearchProgressQuery,
  hotelSearchWorkflow,
} from './workflows/hotelSearchWorkflow';

export type WorkflowStatusName =
  | 'RUNNING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'TERMINATED'
  | 'FAILED'
  | 'TIMED_OUT'
  | 'CONTINUED_AS_NEW'
  | 'UNKNOWN';

export interface SearchStatusResponse extends Partial<HotelSearchResult> {
  success: boolean;
  workflowId: string;
  status: WorkflowStatusName;
  progress?: SearchProgress;
  error?: string;
  errorCode?: HotelSearchResult['errorCode'];
}

export interface WorkflowService {
  startHotelSearch(
    workflowId: string,
    input: HotelSearchInput
  ): Promise<{ workflowId: string; status: 'RUNNING' }>;
  getHotelSearchStatus(workflowId: string): Promise<SearchStatusResponse>;
  cancelHotelSearch(workflowId: string): Promise<{
    success: boolean;
    workflowId: string;
    status: 'CANCELLED';
    message: string;
  }>;
  isHealthy(): Promise<boolean>;
}

export class WorkflowNotFoundAppError extends Error {
  constructor(workflowId: string) {
    super(`Workflow "${workflowId}" not found.`);
    this.name = 'WorkflowNotFoundAppError';
  }
}

export class TemporalWorkflowService implements WorkflowService {
  private connectionPromise: Promise<Connection> | null = null;
  private client: Client | null = null;

  private async getClient(): Promise<Client> {
    if (this.client) {
      return this.client;
    }

    if (!this.connectionPromise) {
      this.connectionPromise = Connection.connect({
        address: config.temporalAddress,
      }).catch((err) => {
        this.connectionPromise = null;
        throw err;
      });
    }

    const connection = await this.connectionPromise;
    this.client = new Client({
      connection,
      namespace: config.temporalNamespace,
    });
    return this.client;
  }

  async isHealthy(): Promise<boolean> {
    try {
      const client = await this.getClient();
      await client.connection.ensureConnected();
      return true;
    } catch {
      this.client = null;
      this.connectionPromise = null;
      return false;
    }
  }

  async startHotelSearch(
    workflowId: string,
    input: HotelSearchInput
  ): Promise<{ workflowId: string; status: 'RUNNING' }> {
    const client = await this.getClient();

    await client.workflow.start(hotelSearchWorkflow, {
      taskQueue: config.temporalTaskQueue,
      workflowId,
      args: [
        {
          ...input,
          supplierDeadlineMs: input.supplierDeadlineMs ?? config.supplierDeadlineMs,
          retryPolicy: input.retryPolicy ?? {
            initialInterval: config.retryInitialInterval,
            backoffCoefficient: config.retryBackoffCoefficient,
            maximumAttempts: config.retryMaxAttempts,
          },
        },
      ],
    });

    return {
      workflowId,
      status: 'RUNNING',
    };
  }

  async getHotelSearchStatus(workflowId: string): Promise<SearchStatusResponse> {
    const client = await this.getClient();
    const handle = client.workflow.getHandle(workflowId);

    let description;
    try {
      description = await handle.describe();
    } catch (err) {
      if (err instanceof WorkflowNotFoundError) {
        throw new WorkflowNotFoundAppError(workflowId);
      }
      throw err;
    }

    const statusName = description.status.name as WorkflowStatusName;

    if (statusName === 'RUNNING') {
      let progress: SearchProgress = {
        phase: 'STARTING',
        supplierA: { status: 'PENDING', hotelsCount: 0 },
        supplierB: { status: 'PENDING', hotelsCount: 0 },
      };

      try {
        progress = await handle.query(getSearchProgressQuery);
      } catch {
        // Query handler may not be registered in the first few ms of execution
      }

      return {
        success: true,
        workflowId,
        status: 'RUNNING',
        progress,
      };
    }

    if (statusName === 'COMPLETED') {
      const result = await handle.result();
      return {
        ...result,
        workflowId,
        status: 'COMPLETED',
      };
    }

    if (statusName === 'CANCELLED' || statusName === 'TERMINATED') {
      return {
        success: false,
        workflowId,
        status: 'CANCELLED',
        errorCode: 'CANCELLED',
        error: 'Search cancelled',
      };
    }

    let failureMessage = `Temporal workflow ended with status ${statusName}`;
    try {
      await handle.result();
    } catch (err) {
      if (err instanceof WorkflowFailedError) {
        failureMessage = err.cause?.message || err.message || failureMessage;
      } else if (err instanceof Error) {
        failureMessage = err.message;
      }
    }

    return {
      success: false,
      workflowId,
      status: statusName,
      errorCode: 'WORKFLOW_FAILED',
      error: failureMessage,
    };
  }

  async cancelHotelSearch(workflowId: string): Promise<{
    success: boolean;
    workflowId: string;
    status: 'CANCELLED';
    message: string;
  }> {
    const client = await this.getClient();
    const handle = client.workflow.getHandle(workflowId);

    try {
      const description = await handle.describe();
      if (description.status.name === 'RUNNING') {
        await handle.cancel();
      }
    } catch (err) {
      if (err instanceof WorkflowNotFoundError) {
        throw new WorkflowNotFoundAppError(workflowId);
      }
      throw err;
    }

    return {
      success: true,
      workflowId,
      status: 'CANCELLED',
      message: 'Workflow cancellation requested successfully.',
    };
  }
}
