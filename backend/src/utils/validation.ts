export interface SearchValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  normalized?: {
    city: string;
    checkIn: string;
    checkOut: string;
  };
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateHotelSearchInput(
  body: unknown,
  todayIso: string = getTodayIsoDate()
): SearchValidationResult {
  const payload = (body && typeof body === 'object' ? body : {}) as Record<
    string,
    unknown
  >;

  const errors: Record<string, string> = {};

  const city = typeof payload.city === 'string' ? payload.city.trim() : '';
  const checkIn = typeof payload.checkIn === 'string' ? payload.checkIn.trim() : '';
  const checkOut = typeof payload.checkOut === 'string' ? payload.checkOut.trim() : '';

  if (!city) {
    errors.city = 'City is required.';
  }

  if (!checkIn) {
    errors.checkIn = 'Check-in date is required.';
  } else if (!isValidIsoDate(checkIn)) {
    errors.checkIn = 'Check-in date must be a valid YYYY-MM-DD date.';
  } else if (checkIn < todayIso) {
    errors.checkIn = 'Check-in date cannot be in the past.';
  }

  if (!checkOut) {
    errors.checkOut = 'Check-out date is required.';
  } else if (!isValidIsoDate(checkOut)) {
    errors.checkOut = 'Check-out date must be a valid YYYY-MM-DD date.';
  } else if (checkOut < todayIso) {
    errors.checkOut = 'Check-out date cannot be in the past.';
  } else if (checkIn && isValidIsoDate(checkIn) && checkOut <= checkIn) {
    errors.checkOut = 'Check-out date must be after check-in date.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    normalized: { city, checkIn, checkOut },
  };
}
