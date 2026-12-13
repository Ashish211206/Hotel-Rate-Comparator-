import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sliders } from 'lucide-react';
import { hotelApi } from '../services/hotelApi';
import { SupplierMode, SupplierSimulatorConfig } from '../types/hotel';

const MODES: { value: SupplierMode; label: string }[] = [
  { value: 'SUCCESS', label: 'SUCCESS (Normal response)' },
  { value: 'DELAY', label: 'DELAY (1.5s+ latency)' },
  { value: 'TIMEOUT', label: 'TIMEOUT (>5s deadline)' },
  { value: 'EMPTY', label: 'EMPTY (No hotels)' },
  { value: 'ERROR', label: 'ERROR (HTTP 500)' },
  {
    value: 'FAIL_TWICE_THEN_SUCCESS',
    label: 'FAIL_TWICE_THEN_SUCCESS (Retry test)',
  },
];

export const SupplierSimulatorPanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<SupplierSimulatorConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open || config) return;
    hotelApi
      .getMockConfig()
      .then((res) => setConfig(res))
      .catch(() => setFeedback('Backend unavailable to load simulator config.'));
  }, [open, config]);

  const handleModeChange = async (
    supplier: 'supplierA' | 'supplierB',
    mode: SupplierMode
  ) => {
    if (!config) return;
    setSaving(true);
    setFeedback(null);
    try {
      const delayMs =
        mode === 'TIMEOUT'
          ? 8000
          : mode === 'DELAY'
            ? 2000
            : supplier === 'supplierA'
              ? 150
              : 250;
      const updated = await hotelApi.updateMockConfig({
        [supplier]: { mode, delayMs },
      });
      setConfig(updated);
      setFeedback('Supplier simulator settings updated.');
    } catch {
      setFeedback('Failed to update simulator settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const reset = await hotelApi.resetMockConfig();
      setConfig(reset);
      setFeedback('Reset suppliers to default configuration.');
    } catch {
      setFeedback('Failed to reset simulator settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow-sm border border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50 rounded-xl transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <Sliders className="w-4 h-4 text-navy-700" />
          <div>
            <span className="text-sm font-semibold text-navy-900">
              Mock Supplier Behavior Simulator
            </span>
            <span className="hidden sm:inline ml-2 text-xs text-slate-500">
              Test retries, 5s timeouts, failures, and empty responses
            </span>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="px-6 pb-5 pt-2 border-t border-slate-100 space-y-4">
          {config ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="sim-supplier-a"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Supplier A Mode
                </label>
                <select
                  id="sim-supplier-a"
                  value={config.supplierA.mode}
                  disabled={saving}
                  onChange={(e) =>
                    void handleModeChange(
                      'supplierA',
                      e.target.value as SupplierMode
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-100"
                >
                  {MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sim-supplier-b"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Supplier B Mode
                </label>
                <select
                  id="sim-supplier-b"
                  value={config.supplierB.mode}
                  disabled={saving}
                  onChange={(e) =>
                    void handleModeChange(
                      'supplierB',
                      e.target.value as SupplierMode
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-100"
                >
                  {MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Loading simulator settings...</p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {feedback || 'Changes apply to the next hotel search workflow.'}
            </span>
            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
