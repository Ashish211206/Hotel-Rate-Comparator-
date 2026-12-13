import React from 'react';
import { Building2, Workflow } from 'lucide-react';

export const Header: React.FC = () => {
  return (
    <header className="bg-navy-900 text-white border-b border-navy-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">
              StayCompare
            </span>
            <span className="hidden sm:inline-block ml-2.5 text-xs font-medium text-navy-200 bg-navy-800 px-2 py-0.5 rounded-full border border-navy-700">
              Hotel Rate Comparator
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-navy-200">
          <Workflow className="w-4 h-4 text-sky-300" />
          <span className="hidden sm:inline">Powered by Temporal Workflows</span>
          <span className="sm:hidden">Temporal</span>
        </div>
      </div>
    </header>
  );
};
