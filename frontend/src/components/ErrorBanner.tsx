import React from 'react';
import {
  AlertCircle,
  Ban,
  SearchX,
  ServerCrash,
  WifiOff,
} from 'lucide-react';
import { SearchErrorState } from '../hooks/useHotelSearch';
import { SupplierStatusBadge } from './SupplierStatusBadge';

interface ErrorBannerProps {
  errorState: SearchErrorState;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ errorState }) => {
  const { kind, message, workflowId, supplierResults } = errorState;

  const config = {
    CANCELLED: {
      title: 'Search cancelled',
      containerClass: 'bg-slate-50 border-slate-300 text-slate-800',
      icon: <Ban className="w-5 h-5 text-slate-600 shrink-0" />,
    },
    NO_HOTELS_FOUND: {
      title: 'No hotels found',
      containerClass: 'bg-amber-50 border-amber-200 text-amber-900',
      icon: <SearchX className="w-5 h-5 text-amber-600 shrink-0" />,
    },
    ALL_SUPPLIERS_FAILED: {
      title: 'All hotel suppliers unavailable',
      containerClass: 'bg-red-50 border-red-200 text-red-900',
      icon: <ServerCrash className="w-5 h-5 text-red-600 shrink-0" />,
    },
    BACKEND_UNAVAILABLE: {
      title: 'Backend service unavailable',
      containerClass: 'bg-red-50 border-red-200 text-red-900',
      icon: <WifiOff className="w-5 h-5 text-red-600 shrink-0" />,
    },
    WORKFLOW_FAILED: {
      title: 'Search workflow error',
      containerClass: 'bg-red-50 border-red-200 text-red-900',
      icon: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
    VALIDATION: {
      title: 'Invalid search information',
      containerClass: 'bg-red-50 border-red-200 text-red-900',
      icon: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
  }[kind];

  return (
    <section
      role="alert"
      className={`rounded-xl border p-5 shadow-sm ${config.containerClass}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{config.icon}</div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold">{config.title}</h2>
          <p className="mt-1 text-sm opacity-90">{message}</p>

          {workflowId && (
            <p className="mt-2 text-xs font-mono opacity-75 break-all">
              Workflow ID: {workflowId}
            </p>
          )}

          {supplierResults && (
            <div className="mt-4 pt-3 border-t border-black/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center justify-between bg-white/70 rounded-lg px-3 py-2">
                <span className="font-medium text-slate-700">Supplier A</span>
                <SupplierStatusBadge status={supplierResults.supplierA.status} />
              </div>
              <div className="flex items-center justify-between bg-white/70 rounded-lg px-3 py-2">
                <span className="font-medium text-slate-700">Supplier B</span>
                <SupplierStatusBadge status={supplierResults.supplierB.status} />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
