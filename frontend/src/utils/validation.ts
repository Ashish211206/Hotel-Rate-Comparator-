import { SearchFormValues } from '../types/hotel';

export interface ValidationErrors {
  city?: string;
  checkIn?: string;
  checkOut?: string;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getFutureIsoDate(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateSearchForm(
  values: SearchFormValues,
  todayIso: string = getTodayIsoDate()
): ValidationErrors {
  const errors: ValidationErrors = {};
  const city = values.city.trim();
  const checkIn = values.checkIn.trim();
  const checkOut = values.checkOut.trim();

  if (!city) {
    errors.city = 'City is required.';
  }

  if (!checkIn) {
    errors.checkIn = 'Check-in date is required.';
  } else if (!isValidIsoDate(checkIn)) {
    errors.checkIn = 'Check-in date must be a valid date.';
  } else if (checkIn < todayIso) {
    errors.checkIn = 'Check-in date cannot be in the past.';
  }

  if (!checkOut) {
    errors.checkOut = 'Check-out date is required.';
  } else if (!isValidIsoDate(checkOut)) {
    errors.checkOut = 'Check-out date must be a valid date.';
  } else if (checkOut < todayIso) {
    errors.checkOut = 'Check-out date cannot be in the past.';
  } else if (checkIn && checkOut <= checkIn) {
    errors.checkOut = 'Check-out date must be after check-in date.';
  }

  return errors;
}
