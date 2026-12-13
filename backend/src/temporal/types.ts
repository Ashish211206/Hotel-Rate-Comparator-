export type SupplierName = 'Supplier A' | 'Supplier B';

export type SupplierMode =
  | 'SUCCESS'
  | 'DELAY'
  | 'TIMEOUT'
  | 'EMPTY'
  | 'ERROR'
  | 'FAIL_TWICE_THEN_SUCCESS';

export interface HotelOffer {
  hotelId: string;
  name: string;
  price: number;
  currency: string;
}

export interface BestHotelResult extends HotelOffer {
  supplier: SupplierName;
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface RankedHotelOffer extends HotelOffer {
  supplier: SupplierName;
}

export type SupplierStatusValue =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS'
  | 'EMPTY'
  | 'TIMEOUT'
  | 'FAILED'
  | 'CANCELLED';

export interface SupplierStatusDetail {
  status: SupplierStatusValue;
  hotelsCount: number;
  cheapestPrice?: number;
  hotels?: HotelOffer[];
  error?: string;
  durationMs?: number;
}

export interface SearchProgress {
  phase:
    | 'STARTING'
    | 'FETCHING_SUPPLIERS'
    | 'COMPARING_RATES'
    | 'COMPLETED'
    | 'FAILED'
    | 'CANCELLED';
  supplierA: SupplierStatusDetail;
  supplierB: SupplierStatusDetail;
}

export interface RetryPolicyConfig {
  initialInterval: string;
  backoffCoefficient: number;
  maximumAttempts: number;
}

export interface HotelSearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
  supplierDeadlineMs?: number;
  retryPolicy?: RetryPolicyConfig;
}

export interface SupplierActivityInput {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface SupplierActivityOutput {
  supplier: SupplierName;
  hotels: HotelOffer[];
  durationMs: number;
}

export interface CompareRatesInput {
  city: string;
  checkIn: string;
  checkOut: string;
  supplierAResult: SupplierStatusDetail & { hotels: HotelOffer[] };
  supplierBResult: SupplierStatusDetail & { hotels: HotelOffer[] };
}

export interface HotelSearchResult {
  success: boolean;
  workflowId?: string;
  city: string;
  checkIn: string;
  checkOut: string;
  bestHotel?: BestHotelResult;
  allOffers?: RankedHotelOffer[];
  supplierResults: {
    supplierA: SupplierStatusDetail;
    supplierB: SupplierStatusDetail;
  };
  errorCode?:
    | 'NO_HOTELS_FOUND'
    | 'ALL_SUPPLIERS_FAILED'
    | 'WORKFLOW_FAILED'
    | 'CANCELLED';
  error?: string;
}
