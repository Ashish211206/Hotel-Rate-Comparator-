export type SupplierName = 'Supplier A' | 'Supplier B';

export type SupplierMode =
  | 'SUCCESS'
  | 'DELAY'
  | 'TIMEOUT'
  | 'EMPTY'
  | 'ERROR'
  | 'FAIL_TWICE_THEN_SUCCESS';

export type SupplierStatusValue =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS'
  | 'EMPTY'
  | 'TIMEOUT'
  | 'FAILED'
  | 'CANCELLED';

export interface HotelOffer {
  hotelId: string;
  name: string;
  price: number;
  currency: string;
}

export interface RankedHotelOffer extends HotelOffer {
  supplier: SupplierName;
}

export interface BestHotelResult extends HotelOffer {
  supplier: SupplierName;
  city: string;
  checkIn: string;
  checkOut: string;
}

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

export interface StartSearchResponse {
  success: boolean;
  workflowId: string;
  status: 'RUNNING';
}

export interface SearchStatusResponse {
  success: boolean;
  workflowId: string;
  status:
    | 'RUNNING'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'TERMINATED'
    | 'FAILED'
    | 'TIMED_OUT'
    | 'UNKNOWN';
  city?: string;
  checkIn?: string;
  checkOut?: string;
  bestHotel?: BestHotelResult;
  allOffers?: RankedHotelOffer[];
  supplierResults?: {
    supplierA: SupplierStatusDetail;
    supplierB: SupplierStatusDetail;
  };
  progress?: SearchProgress;
  errorCode?:
    | 'NO_HOTELS_FOUND'
    | 'ALL_SUPPLIERS_FAILED'
    | 'WORKFLOW_FAILED'
    | 'CANCELLED';
  error?: string;
}

export interface SearchFormValues {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface SupplierSimulatorConfig {
  supplierA: {
    mode: SupplierMode;
    delayMs: number;
  };
  supplierB: {
    mode: SupplierMode;
    delayMs: number;
  };
}
