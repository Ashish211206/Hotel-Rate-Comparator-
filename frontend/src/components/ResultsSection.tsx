import React from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Hash,
  MapPin,
  Store,
} from 'lucide-react';
import { SearchStatusResponse } from '../types/hotel';
import { SupplierStatusBadge } from './SupplierStatusBadge';

interface ResultsSectionProps {
  result: SearchStatusResponse;
}

function formatPrice(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(price);
  } catch {
    return `${currency} ${price.toLocaleString()}`;
  }
}

export const ResultsSection: React.FC<ResultsSectionProps> = ({ result }) => {
  const best = result.bestHotel;
  if (!best) return null;

  const offers = result.allOffers ?? [];
  const supplierA = result.supplierResults?.supplierA;
  const supplierB = result.supplierResults?.supplierB;

  return (
    <div className="space-y-6">
      {/* Best Deal Card */}
      <section
        aria-label="Best hotel deal"
        className="bg-white rounded-xl shadow-sm border border-navy-200 overflow-hidden"
      >
        <div className="bg-navy-900 text-white px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Award className="w-4 h-4 text-amber-300" />
            <span>Best Available Hotel Rate</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-500/20 text-emerald-100 border border-emerald-400/30 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Search Status: {result.status}</span>
          </span>
        </div>

        <div className="p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-2xl font-bold text-navy-900">
                  {best.name}
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-navy-50 text-navy-800 border border-navy-200 text-xs font-semibold">
                  <Store className="w-3.5 h-3.5" />
                  {best.supplier}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm text-slate-600 pt-1">
              <div className="flex items-center gap-1.5">
                <Hash className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <span className="block text-xs text-slate-400">Hotel ID</span>
                  <span className="font-medium text-slate-800">
                    {best.hotelId}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <span className="block text-xs text-slate-400">City</span>
                  <span className="font-medium text-slate-800">{best.city}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <span className="block text-xs text-slate-400">Check-in</span>
                  <span className="font-medium text-slate-800">
                    {best.checkIn}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <span className="block text-xs text-slate-400">
                    Check-out
                  </span>
                  <span className="font-medium text-slate-800">
                    {best.checkOut}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="md:text-right border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6 shrink-0">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Cheapest Total Price
            </span>
            <div className="mt-1 text-3xl font-bold text-navy-900">
              {formatPrice(best.price, best.currency)}
            </div>
            <div className="mt-0.5 text-xs font-medium text-slate-500">
              Currency: {best.currency}
            </div>
          </div>
        </div>

        {/* Workflow & Supplier Execution Metadata */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="block text-xs text-slate-500 mb-1">
              Supplier A Status
            </span>
            <div className="flex items-center gap-2">
              {supplierA ? (
                <SupplierStatusBadge status={supplierA.status} />
              ) : (
                <span className="text-slate-500">N/A</span>
              )}
              {supplierA?.error && (
                <span className="text-xs text-slate-500 truncate" title={supplierA.error}>
                  {supplierA.error}
                </span>
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-500 mb-1">
              Supplier B Status
            </span>
            <div className="flex items-center gap-2">
              {supplierB ? (
                <SupplierStatusBadge status={supplierB.status} />
              ) : (
                <span className="text-slate-500">N/A</span>
              )}
              {supplierB?.error && (
                <span className="text-xs text-slate-500 truncate" title={supplierB.error}>
                  {supplierB.error}
                </span>
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-500 mb-1">
              Workflow ID
            </span>
            <span className="font-mono text-xs text-slate-700 break-all">
              {result.workflowId}
            </span>
          </div>
        </div>
      </section>

      {/* Supplier Rate Comparison Table */}
      {offers.length > 0 && (
        <section
          aria-label="Supplier rate comparison"
          className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-navy-900">
                All Supplier Quotes
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Sorted from lowest to highest total rate across active suppliers
              </p>
            </div>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              {offers.length} {offers.length === 1 ? 'offer' : 'offers'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 font-semibold">Hotel</th>
                  <th className="px-6 py-3 font-semibold">Hotel ID</th>
                  <th className="px-6 py-3 font-semibold">Supplier</th>
                  <th className="px-6 py-3 font-semibold text-right">Price</th>
                  <th className="px-6 py-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((offer, index) => {
                  const isBest =
                    index === 0 &&
                    offer.hotelId === best.hotelId &&
                    offer.supplier === best.supplier;
                  return (
                    <tr
                      key={`${offer.supplier}-${offer.hotelId}`}
                      className={isBest ? 'bg-navy-50/50' : 'hover:bg-slate-50'}
                    >
                      <td className="px-6 py-3.5 font-medium text-slate-900">
                        {offer.name}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                        {offer.hotelId}
                      </td>
                      <td className="px-6 py-3.5 text-slate-700">
                        {offer.supplier}
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold text-navy-900">
                        {formatPrice(offer.price, offer.currency)}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          {offer.currency}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {isBest ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                            Best Deal
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Available
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
