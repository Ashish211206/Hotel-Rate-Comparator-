import React from 'react';
import { Building } from 'lucide-react';
import { ErrorBanner } from './components/ErrorBanner';
import { Header } from './components/Header';
import { ResultsSection } from './components/ResultsSection';
import { SearchForm } from './components/SearchForm';
import { SearchProgressCard } from './components/SearchProgressCard';
import { SupplierSimulatorPanel } from './components/SupplierSimulatorPanel';
import { useHotelSearch } from './hooks/useHotelSearch';

export function App() {
  const {
    isSearching,
    isCancelling,
    workflowId,
    progress,
    result,
    errorState,
    startSearch,
    cancelSearch,
  } = useHotelSearch();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <SearchForm isSearching={isSearching} onSubmit={startSearch} />

        {isSearching && (
          <SearchProgressCard
            workflowId={workflowId}
            progress={progress}
            isCancelling={isCancelling}
            onCancel={() => void cancelSearch()}
          />
        )}

        {!isSearching && errorState && <ErrorBanner errorState={errorState} />}

        {!isSearching && result && <ResultsSection result={result} />}

        {!isSearching && !result && !errorState && (
          <section className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <div className="w-11 h-11 rounded-full bg-navy-50 text-navy-700 flex items-center justify-center mx-auto mb-3">
              <Building className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-semibold text-navy-900">
              Ready to compare hotel rates
            </h2>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Enter your destination city and travel dates above, then click{' '}
              <span className="font-medium text-slate-700">Search Hotels</span>{' '}
              to compare sample quotes from Supplier A and Supplier B in parallel.
            </p>
          </section>
        )}

        <SupplierSimulatorPanel />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        StayCompare — Hotel Rate Comparator Using Temporal Workflows
      </footer>
    </div>
  );
}

export default App;
