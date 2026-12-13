import axios, { AxiosError } from 'axios';
import {
  SearchFormValues,
  SearchStatusResponse,
  StartSearchResponse,
  SupplierSimulatorConfig,
} from '../types/hotel';

const API_BASE_URL =
  (typeof globalThis !== 'undefined' &&
    (globalThis as { __STAYCOMPARE_API_URL__?: string })
      .__STAYCOMPARE_API_URL__) ||
  '';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export class ApiClientError extends Error {
  statusCode?: number;
  isNetworkError: boolean;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    options: {
      statusCode?: number;
      isNetworkError?: boolean;
      fieldErrors?: Record<string, string>;
    } = {}
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = options.statusCode;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.fieldErrors = options.fieldErrors;
  }
}

function normalizeAxiosError(err: unknown): ApiClientError {
  if (err instanceof ApiClientError) return err;

  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{
      error?: string;
      errors?: Record<string, string>;
    }>;

    if (!axiosErr.response) {
      return new ApiClientError(
        'Unable to reach the StayCompare backend server. Please verify the API server is running.',
        { isNetworkError: true }
      );
    }

    const status = axiosErr.response.status;
    const data = axiosErr.response.data;
    const message =
      data?.error ||
      (status >= 500
        ? 'The backend service encountered an unexpected error. Please try again.'
        : 'Request failed. Please check your search details.');

    return new ApiClientError(message, {
      statusCode: status,
      isNetworkError: false,
      fieldErrors: data?.errors,
    });
  }

  return new ApiClientError(
    err instanceof Error ? err.message : 'An unexpected error occurred.'
  );
}

export const hotelApi = {
  async startSearch(payload: SearchFormValues): Promise<StartSearchResponse> {
    try {
      const response = await apiClient.post<StartSearchResponse>(
        '/api/search-hotels',
        payload
      );
      return response.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },

  async getSearchStatus(workflowId: string): Promise<SearchStatusResponse> {
    try {
      const response = await apiClient.get<SearchStatusResponse>(
        `/api/search-hotels/${encodeURIComponent(workflowId)}`
      );
      return response.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },

  async cancelSearch(workflowId: string): Promise<{
    success: boolean;
    workflowId: string;
    status: string;
    message: string;
  }> {
    try {
      const response = await apiClient.delete(
        `/api/search-hotels/${encodeURIComponent(workflowId)}`
      );
      return response.data;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },

  async getMockConfig(): Promise<SupplierSimulatorConfig> {
    try {
      const response = await apiClient.get<{
        success: boolean;
        config: SupplierSimulatorConfig;
      }>('/api/mock-suppliers/config');
      return response.data.config;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },

  async updateMockConfig(
    config: Partial<SupplierSimulatorConfig>
  ): Promise<SupplierSimulatorConfig> {
    try {
      const response = await apiClient.put<{
        success: boolean;
        config: SupplierSimulatorConfig;
      }>('/api/mock-suppliers/config', config);
      return response.data.config;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },

  async resetMockConfig(): Promise<SupplierSimulatorConfig> {
    try {
      const response = await apiClient.post<{
        success: boolean;
        config: SupplierSimulatorConfig;
      }>('/api/mock-suppliers/reset');
      return response.data.config;
    } catch (err) {
      throw normalizeAxiosError(err);
    }
  },
};
