import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError, hotelApi } from '../services/hotelApi';
import {
  SearchFormValues,
  SearchProgress,
  SearchStatusResponse,
  SupplierStatusDetail,
} from '../types/hotel';

export type SearchErrorKind =
  | 'CANCELLED'
  | 'NO_HOTELS_FOUND'
  | 'ALL_SUPPLIERS_FAILED'
  | 'WORKFLOW_FAILED'
  | 'BACKEND_UNAVAILABLE'
  | 'VALIDATION';

export interface SearchErrorState {
  kind: SearchErrorKind;
  message: string;
  workflowId?: string;
  supplierResults?: {
    supplierA: SupplierStatusDetail;
    supplierB: SupplierStatusDetail;
  };
}

export interface UseHotelSearchReturn {
  isSearching: boolean;
  isCancelling: boolean;
  workflowId: string | null;
  progress: SearchProgress | null;
  result: SearchStatusResponse | null;
  errorState: SearchErrorState | null;
  lastQuery: SearchFormValues | null;
  startSearch: (values: SearchFormValues) => Promise<void>;
  cancelSearch: () => Promise<void>;
  clearResults: () => void;
}

const POLL_INTERVAL_MS = 450;

export function useHotelSearch(): UseHotelSearchReturn {
  const [isSearching, setIsSearching] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [progress, setProgress] = useState<SearchProgress | null>(null);
  const [result, setResult] = useState<SearchStatusResponse | null>(null);
  const [errorState, setErrorState] = useState<SearchErrorState | null>(null);
  const [lastQuery, setLastQuery] = useState<SearchFormValues | null>(null);

  const epochRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSearchingRef = useRef(false);
  const cancelledIdsRef = useRef<Set<string>>(new Set());

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      epochRef.current += 1;
      stopPolling();
    };
  }, [stopPolling]);

  const handleTerminalResponse = useCallback(
    (statusRes: SearchStatusResponse, query: SearchFormValues) => {
      isSearchingRef.current = false;
      setIsSearching(false);
      setIsCancelling(false);
      stopPolling();

      if (
        cancelledIdsRef.current.has(statusRes.workflowId) ||
        statusRes.status === 'CANCELLED' ||
        statusRes.status === 'TERMINATED'
      ) {
        setResult(null);
        setErrorState({
          kind: 'CANCELLED',
          message: 'Search cancelled',
          workflowId: statusRes.workflowId,
          supplierResults: statusRes.supplierResults,
        });
        return;
      }

      if (statusRes.status === 'COMPLETED' && statusRes.success && statusRes.bestHotel) {
        setErrorState(null);
        setResult({
          ...statusRes,
          city: statusRes.city || query.city,
          checkIn: statusRes.checkIn || query.checkIn,
          checkOut: statusRes.checkOut || query.checkOut,
        });
        return;
      }

      if (statusRes.errorCode === 'NO_HOTELS_FOUND') {
        setResult(null);
        setErrorState({
          kind: 'NO_HOTELS_FOUND',
          message:
            statusRes.error ||
            'No hotels found for the selected city and dates.',
          workflowId: statusRes.workflowId,
          supplierResults: statusRes.supplierResults,
        });
        return;
      }

      if (statusRes.errorCode === 'ALL_SUPPLIERS_FAILED') {
        setResult(null);
        setErrorState({
          kind: 'ALL_SUPPLIERS_FAILED',
          message:
            statusRes.error ||
            'Both hotel suppliers failed or timed out. Please try again.',
          workflowId: statusRes.workflowId,
          supplierResults: statusRes.supplierResults,
        });
        return;
      }

      setResult(null);
      setErrorState({
        kind: 'WORKFLOW_FAILED',
        message:
          statusRes.error ||
          'Temporal workflow failed to complete the hotel search.',
        workflowId: statusRes.workflowId,
        supplierResults: statusRes.supplierResults,
      });
    },
    [stopPolling]
  );

  const pollStatus = useCallback(
    async (activeWorkflowId: string, activeEpoch: number, query: SearchFormValues) => {
      if (
        epochRef.current !== activeEpoch ||
        cancelledIdsRef.current.has(activeWorkflowId)
      ) {
        return;
      }

      try {
        const statusRes = await hotelApi.getSearchStatus(activeWorkflowId);

        if (
          epochRef.current !== activeEpoch ||
          cancelledIdsRef.current.has(activeWorkflowId)
        ) {
          return;
        }

        if (statusRes.status === 'RUNNING') {
          if (statusRes.progress) {
            setProgress(statusRes.progress);
          }
          pollTimerRef.current = setTimeout(() => {
            void pollStatus(activeWorkflowId, activeEpoch, query);
          }, POLL_INTERVAL_MS);
          return;
        }

        handleTerminalResponse(statusRes, query);
      } catch (err) {
        if (
          epochRef.current !== activeEpoch ||
          cancelledIdsRef.current.has(activeWorkflowId)
        ) {
          return;
        }

        isSearchingRef.current = false;
        setIsSearching(false);
        stopPolling();

        if (err instanceof ApiClientError && err.isNetworkError) {
          setErrorState({
            kind: 'BACKEND_UNAVAILABLE',
            message: err.message,
            workflowId: activeWorkflowId,
          });
          return;
        }

        setErrorState({
          kind:
            err instanceof ApiClientError && err.statusCode === 503
              ? 'BACKEND_UNAVAILABLE'
              : 'WORKFLOW_FAILED',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to retrieve workflow status.',
          workflowId: activeWorkflowId,
        });
      }
    },
    [handleTerminalResponse, stopPolling]
  );

  const startSearch = useCallback(
    async (values: SearchFormValues) => {
      if (isSearchingRef.current) {
        return;
      }

      const normalized: SearchFormValues = {
        city: values.city.trim(),
        checkIn: values.checkIn.trim(),
        checkOut: values.checkOut.trim(),
      };

      const activeEpoch = ++epochRef.current;
      stopPolling();
      isSearchingRef.current = true;
      setIsSearching(true);
      setIsCancelling(false);
      setWorkflowId(null);
      setResult(null);
      setErrorState(null);
      setLastQuery(normalized);
      setProgress({
        phase: 'STARTING',
        supplierA: { status: 'PENDING', hotelsCount: 0 },
        supplierB: { status: 'PENDING', hotelsCount: 0 },
      });

      try {
        const started = await hotelApi.startSearch(normalized);
        if (epochRef.current !== activeEpoch) {
          return;
        }

        setWorkflowId(started.workflowId);
        void pollStatus(started.workflowId, activeEpoch, normalized);
      } catch (err) {
        if (epochRef.current !== activeEpoch) {
          return;
        }

        isSearchingRef.current = false;
        setIsSearching(false);
        setProgress(null);

        if (err instanceof ApiClientError) {
          if (err.isNetworkError || err.statusCode === 503) {
            setErrorState({
              kind: 'BACKEND_UNAVAILABLE',
              message: err.message,
            });
            return;
          }
          if (err.statusCode === 400) {
            setErrorState({
              kind: 'VALIDATION',
              message: err.message,
            });
            return;
          }
        }

        setErrorState({
          kind: 'WORKFLOW_FAILED',
          message:
            err instanceof Error ? err.message : 'Unable to start hotel search.',
        });
      }
    },
    [pollStatus, stopPolling]
  );

  const cancelSearch = useCallback(async () => {
    if (!isSearchingRef.current) return;

    const currentWorkflowId = workflowId;
    epochRef.current += 1;
    stopPolling();

    if (currentWorkflowId) {
      cancelledIdsRef.current.add(currentWorkflowId);
    }

    setIsCancelling(true);
    try {
      if (currentWorkflowId) {
        await hotelApi.cancelSearch(currentWorkflowId);
      }
    } catch {
      // Even if workflow already transitioned, user explicitly cancelled the search
    } finally {
      isSearchingRef.current = false;
      setIsSearching(false);
      setIsCancelling(false);
      setResult(null);
      setProgress(null);
      setErrorState({
        kind: 'CANCELLED',
        message: 'Search cancelled',
        workflowId: currentWorkflowId ?? undefined,
      });
    }
  }, [stopPolling, workflowId]);

  const clearResults = useCallback(() => {
    epochRef.current += 1;
    stopPolling();
    isSearchingRef.current = false;
    setIsSearching(false);
    setIsCancelling(false);
    setWorkflowId(null);
    setProgress(null);
    setResult(null);
    setErrorState(null);
  }, [stopPolling]);

  return {
    isSearching,
    isCancelling,
    workflowId,
    progress,
    result,
    errorState,
    lastQuery,
    startSearch,
    cancelSearch,
    clearResults,
  };
}
