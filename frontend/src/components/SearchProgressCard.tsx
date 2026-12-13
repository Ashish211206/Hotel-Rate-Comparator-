import React from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { SearchProgress } from '../types/hotel';
import { SupplierStatusBadge } from './SupplierStatusBadge';

interface SearchProgressCardProps {
  workflowId: string | null;
  progress: SearchProgress | null;
  isCancelling: boolean;
  onCancel: () => void;
}

const PHASE_LABELS: Record<SearchProgress['phase'], string> = {
  STARTING: 'Initializing Temporal workflow...',
  FETCHING_SUPPLIERS: 'Querying Supplier A & Supplier B in parallel...',
  COMPARING_RATES: 'Comparing hotel rates across suppliers...',
  COMPLETED: 'Search completed',
  FAILED: 'Search failed',
  CANCELLED: 'Cancelling search...',
};

export const SearchProgressCard: React.FC<SearchProgressCardProps> = ({
  workflowId,
  progress,
  isCancelling,
  onCancel,
}) => {
  const phaseLabel = progress
    ? PHASE_LABELS[progress.phase]
    : 'Starting workflow...';

  return (
    <section
      role="status"
      aria-live="polite"
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 w-9 h-9 rounded-full bg-navy-50 border border-navy-100 flex items-center justify-center shrink-0">
            <Loader2 className="w-5 h-5 text-navy-800 animate-spin" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-navy-900">
              Searching multiple hotel suppliers...
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{phaseLabel}</p>
            {workflowId && (
              <p className="text-xs text-slate-500 mt-1 font-mono">
                Workflow ID: {workflowId}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={isCancelling}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-medium transition-colors disabled:opacity-60 shrink-0"
        >
          <XCircle className="w-4 h-4" />
          <span>{isCancelling ? 'Cancelling...' : 'Cancel Search'}</span>
        </button>
      </div>

      {progress && (
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-sm font-medium text-slate-700">
              Supplier A
            </span>
            <SupplierStatusBadge status={progress.supplierA.status} />
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-sm font-medium text-slate-700">
              Supplier B
            </span>
            <SupplierStatusBadge status={progress.supplierB.status} />
          </div>
        </div>
      )}
    </section>
  );
};
