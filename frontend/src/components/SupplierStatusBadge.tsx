import React from 'react';
import { SupplierStatusValue } from '../types/hotel';

interface SupplierStatusBadgeProps {
  status: SupplierStatusValue;
}

const BADGE_STYLES: Record<SupplierStatusValue, string> = {
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  RUNNING: 'bg-sky-50 text-sky-700 border-sky-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EMPTY: 'bg-amber-50 text-amber-700 border-amber-200',
  TIMEOUT: 'bg-orange-50 text-orange-700 border-orange-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const SupplierStatusBadge: React.FC<SupplierStatusBadgeProps> = ({
  status,
}) => {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${BADGE_STYLES[status]}`}
    >
      {status}
    </span>
  );
};
