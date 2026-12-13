import React, { useState } from 'react';
import { Calendar, MapPin, Search } from 'lucide-react';
import { SearchFormValues } from '../types/hotel';
import {
  getFutureIsoDate,
  getTodayIsoDate,
  validateSearchForm,
  ValidationErrors,
} from '../utils/validation';

interface SearchFormProps {
  isSearching: boolean;
  onSubmit: (values: SearchFormValues) => void;
}

const POPULAR_CITIES = ['Delhi', 'Mumbai', 'Bengaluru', 'Jaipur', 'Goa'];

export const SearchForm: React.FC<SearchFormProps> = ({
  isSearching,
  onSubmit,
}) => {
  const today = getTodayIsoDate();
  const [city, setCity] = useState('Delhi');
  const [checkIn, setCheckIn] = useState(getFutureIsoDate(7));
  const [checkOut, setCheckOut] = useState(getFutureIsoDate(10));
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const handleValidate = (nextValues: SearchFormValues): ValidationErrors => {
    const nextErrors = validateSearchForm(nextValues, today);
    setErrors(nextErrors);
    return nextErrors;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSearching) return;

    setHasAttemptedSubmit(true);
    const values: SearchFormValues = { city, checkIn, checkOut };
    const validationErrors = handleValidate(values);

    if (Object.keys(validationErrors).length === 0) {
      onSubmit(values);
    }
  };

  const handleFieldChange = (
    field: keyof SearchFormValues,
    value: string
  ) => {
    const updated: SearchFormValues = {
      city: field === 'city' ? value : city,
      checkIn: field === 'checkIn' ? value : checkIn,
      checkOut: field === 'checkOut' ? value : checkOut,
    };

    if (field === 'city') setCity(value);
    if (field === 'checkIn') setCheckIn(value);
    if (field === 'checkOut') setCheckOut(value);

    if (hasAttemptedSubmit) {
      handleValidate(updated);
    }
  };

  return (
    <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
          Find the Best Hotel Deals
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Compare live rates across multiple hotel suppliers in parallel with
          fault-tolerant Temporal workflow orchestration.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate aria-label="Hotel search form">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* City Input */}
          <div className="md:col-span-4">
            <label
              htmlFor="city-input"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              City
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                id="city-input"
                name="city"
                type="text"
                value={city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="e.g. Delhi, Mumbai, Goa"
                disabled={isSearching}
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? 'city-error' : undefined}
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                  errors.city
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-navy-700 focus:ring-navy-100'
                } disabled:bg-slate-100 disabled:text-slate-500`}
              />
            </div>
            {errors.city && (
              <p
                id="city-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {errors.city}
              </p>
            )}
          </div>

          {/* Check-in Date */}
          <div className="md:col-span-3">
            <label
              htmlFor="checkin-input"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Check-in Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                id="checkin-input"
                name="checkIn"
                type="date"
                value={checkIn}
                min={today}
                onChange={(e) => handleFieldChange('checkIn', e.target.value)}
                disabled={isSearching}
                aria-invalid={Boolean(errors.checkIn)}
                aria-describedby={errors.checkIn ? 'checkin-error' : undefined}
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 transition-colors ${
                  errors.checkIn
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-navy-700 focus:ring-navy-100'
                } disabled:bg-slate-100 disabled:text-slate-500`}
              />
            </div>
            {errors.checkIn && (
              <p
                id="checkin-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {errors.checkIn}
              </p>
            )}
          </div>

          {/* Check-out Date */}
          <div className="md:col-span-3">
            <label
              htmlFor="checkout-input"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Check-out Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                id="checkout-input"
                name="checkOut"
                type="date"
                value={checkOut}
                min={checkIn || today}
                onChange={(e) => handleFieldChange('checkOut', e.target.value)}
                disabled={isSearching}
                aria-invalid={Boolean(errors.checkOut)}
                aria-describedby={errors.checkOut ? 'checkout-error' : undefined}
                className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 transition-colors ${
                  errors.checkOut
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:border-navy-700 focus:ring-navy-100'
                } disabled:bg-slate-100 disabled:text-slate-500`}
              />
            </div>
            {errors.checkOut && (
              <p
                id="checkout-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-600"
              >
                {errors.checkOut}
              </p>
            )}
          </div>

          {/* Search Button */}
          <div className="md:col-span-2 md:pt-[26px]">
            <button
              type="submit"
              disabled={isSearching}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Search className="w-4 h-4" />
              <span>{isSearching ? 'Searching...' : 'Search Hotels'}</span>
            </button>
          </div>
        </div>

        {/* Quick city chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Popular destinations:</span>
          {POPULAR_CITIES.map((popularCity) => (
            <button
              key={popularCity}
              type="button"
              disabled={isSearching}
              onClick={() => handleFieldChange('city', popularCity)}
              className={`px-2.5 py-1 rounded-full border transition-colors ${
                city.trim().toLowerCase() === popularCity.toLowerCase()
                  ? 'bg-navy-50 border-navy-300 text-navy-900 font-medium'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              } disabled:opacity-50`}
            >
              {popularCity}
            </button>
          ))}
        </div>
      </form>
    </section>
  );
};
