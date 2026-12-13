import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { ApiClientError, hotelApi } from '../services/hotelApi';
import { getFutureIsoDate, validateSearchForm } from '../utils/validation';

jest.mock('../services/hotelApi', () => {
  const actual = jest.requireActual('../services/hotelApi');
  return {
    ...actual,
    hotelApi: {
      startSearch: jest.fn(),
      getSearchStatus: jest.fn(),
      cancelSearch: jest.fn(),
      getMockConfig: jest.fn(),
      updateMockConfig: jest.fn(),
      resetMockConfig: jest.fn(),
    },
  };
});

const mockedHotelApi = hotelApi as jest.Mocked<typeof hotelApi>;

describe('StayCompare Frontend Application', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects impossible calendar dates in client-side validation', () => {
    expect(
      validateSearchForm(
        { city: 'Delhi', checkIn: '2027-02-30', checkOut: '2027-03-01' },
        '2027-01-01'
      ).checkIn
    ).toMatch(/valid date/i);
  });

  it('renders StayCompare header, heading, and search form', () => {
    render(<App />);

    expect(screen.getByText('StayCompare')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Find the Best Hotel Deals/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/City/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Check-in Date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Check-out Date/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Search Hotels/i })
    ).toBeInTheDocument();
  });

  it('validates required city, past dates, and check-out after check-in', async () => {
    const user = userEvent.setup();
    render(<App />);

    const cityInput = screen.getByLabelText(/City/i);
    const checkInInput = screen.getByLabelText(/Check-in Date/i);
    const checkOutInput = screen.getByLabelText(/Check-out Date/i);
    const submitBtn = screen.getByRole('button', { name: /Search Hotels/i });

    await user.clear(cityInput);
    fireEvent.change(checkInInput, { target: { value: '2020-01-10' } });
    fireEvent.change(checkOutInput, { target: { value: '2020-01-10' } });

    await user.click(submitBtn);

    expect(screen.getByText('City is required.')).toBeInTheDocument();
    expect(
      screen.getByText('Check-in date cannot be in the past.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Check-out date cannot be in the past.')
    ).toBeInTheDocument();
    expect(mockedHotelApi.startSearch).not.toHaveBeenCalled();

    // Now test future check-in with check-out before check-in
    const futureDate = getFutureIsoDate(10);
    const earlierFutureDate = getFutureIsoDate(8);
    await user.type(cityInput, 'Delhi');
    fireEvent.change(checkInInput, { target: { value: futureDate } });
    fireEvent.change(checkOutInput, { target: { value: earlierFutureDate } });
    await user.click(submitBtn);

    expect(
      screen.getByText('Check-out date must be after check-in date.')
    ).toBeInTheDocument();
    expect(mockedHotelApi.startSearch).not.toHaveBeenCalled();
  });

  it('displays loading state, workflow progress, cheapest hotel result, and comparison table', async () => {
    const user = userEvent.setup();
    const checkIn = getFutureIsoDate(7);
    const checkOut = getFutureIsoDate(10);

    mockedHotelApi.startSearch.mockResolvedValueOnce({
      success: true,
      workflowId: 'hotel-search-abc123',
      status: 'RUNNING',
    });

    mockedHotelApi.getSearchStatus
      .mockResolvedValueOnce({
        success: true,
        workflowId: 'hotel-search-abc123',
        status: 'RUNNING',
        progress: {
          phase: 'FETCHING_SUPPLIERS',
          supplierA: { status: 'RUNNING', hotelsCount: 0 },
          supplierB: { status: 'RUNNING', hotelsCount: 0 },
        },
      })
      .mockResolvedValueOnce({
        success: true,
        workflowId: 'hotel-search-abc123',
        status: 'COMPLETED',
        city: 'Delhi',
        checkIn,
        checkOut,
        bestHotel: {
          hotelId: 'B102',
          name: 'City Comfort Connaught',
          price: 8850,
          currency: 'INR',
          supplier: 'Supplier B',
          city: 'Delhi',
          checkIn,
          checkOut,
        },
        allOffers: [
          {
            hotelId: 'B102',
            name: 'City Comfort Connaught',
            price: 8850,
            currency: 'INR',
            supplier: 'Supplier B',
          },
          {
            hotelId: 'A102',
            name: 'City Comfort Connaught',
            price: 9600,
            currency: 'INR',
            supplier: 'Supplier A',
          },
        ],
        supplierResults: {
          supplierA: { status: 'SUCCESS', hotelsCount: 1, cheapestPrice: 9600 },
          supplierB: { status: 'SUCCESS', hotelsCount: 1, cheapestPrice: 8850 },
        },
      });

    render(<App />);

    await user.click(screen.getByRole('button', { name: /Search Hotels/i }));

    expect(
      await screen.findByText(/Searching multiple hotel suppliers.../i)
    ).toBeInTheDocument();
    expect(screen.getByText(/hotel-search-abc123/i)).toBeInTheDocument();

    //Wait for completed result card
    expect(
      await screen.findByText('Best Available Hotel Rate')
    ).toBeInTheDocument();
    expect(screen.getAllByText('City Comfort Connaught').length).toBeGreaterThan(0);
    expect(screen.getAllByText('B102').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Supplier B').length).toBeGreaterThan(0);
    expect(screen.getByText(/Currency: INR/i)).toBeInTheDocument();
    expect(screen.getByText(/Search Status: COMPLETED/i)).toBeInTheDocument();
    expect(screen.getByText('All Supplier Quotes')).toBeInTheDocument();
  });

  it('allows cancelling an ongoing search and displays "Search cancelled"', async () => {
    const user = userEvent.setup();

    mockedHotelApi.startSearch.mockResolvedValueOnce({
      success: true,
      workflowId: 'hotel-search-cancel-1',
      status: 'RUNNING',
    });

    mockedHotelApi.getSearchStatus.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                success: true,
                workflowId: 'hotel-search-cancel-1',
                status: 'RUNNING',
                progress: {
                  phase: 'FETCHING_SUPPLIERS',
                  supplierA: { status: 'RUNNING', hotelsCount: 0 },
                  supplierB: { status: 'RUNNING', hotelsCount: 0 },
                },
              }),
            2000
          )
        )
    );

    mockedHotelApi.cancelSearch.mockResolvedValueOnce({
      success: true,
      workflowId: 'hotel-search-cancel-1',
      status: 'CANCELLED',
      message: 'Cancelled',
    });

    render(<App />);

    await user.click(screen.getByRole('button', { name: /Search Hotels/i }));
    const cancelBtn = await screen.findByRole('button', {
      name: /Cancel Search/i,
    });

    await user.click(cancelBtn);

    expect(mockedHotelApi.cancelSearch).toHaveBeenCalledWith(
      'hotel-search-cancel-1'
    );
    expect(
      await screen.findByRole('heading', { name: /Search cancelled/i })
    ).toBeInTheDocument();
    expect(screen.queryByText('Best Available Hotel Rate')).not.toBeInTheDocument();
  });

  it('displays friendly error UI when no hotels are found', async () => {
    const user = userEvent.setup();

    mockedHotelApi.startSearch.mockResolvedValueOnce({
      success: true,
      workflowId: 'hotel-search-empty',
      status: 'RUNNING',
    });

    mockedHotelApi.getSearchStatus.mockResolvedValueOnce({
      success: false,
      workflowId: 'hotel-search-empty',
      status: 'COMPLETED',
      errorCode: 'NO_HOTELS_FOUND',
      error: 'No hotels found',
      supplierResults: {
        supplierA: { status: 'EMPTY', hotelsCount: 0 },
        supplierB: { status: 'EMPTY', hotelsCount: 0 },
      },
    });

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Search Hotels/i }));

    expect(
      await screen.findByRole('heading', { name: /No hotels found/i })
    ).toBeInTheDocument();
  });

  it('displays friendly error UI when both suppliers fail', async () => {
    const user = userEvent.setup();

    mockedHotelApi.startSearch.mockResolvedValueOnce({
      success: true,
      workflowId: 'hotel-search-fail',
      status: 'RUNNING',
    });

    mockedHotelApi.getSearchStatus.mockResolvedValueOnce({
      success: false,
      workflowId: 'hotel-search-fail',
      status: 'COMPLETED',
      errorCode: 'ALL_SUPPLIERS_FAILED',
      error: 'Both hotel suppliers failed or timed out. Please try again.',
      supplierResults: {
        supplierA: { status: 'FAILED', hotelsCount: 0 },
        supplierB: { status: 'TIMEOUT', hotelsCount: 0 },
      },
    });

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Search Hotels/i }));

    expect(
      await screen.findByRole('heading', {
        name: /All hotel suppliers unavailable/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText('FAILED')).toBeInTheDocument();
    expect(screen.getByText('TIMEOUT')).toBeInTheDocument();
  });

  it('displays friendly error UI when backend is unavailable', async () => {
    const user = userEvent.setup();

    mockedHotelApi.startSearch.mockRejectedValueOnce(
      new ApiClientError(
        'Unable to reach the StayCompare backend server. Please verify the API server is running.',
        { isNetworkError: true }
      )
    );

    render(<App />);
    await user.click(screen.getByRole('button', { name: /Search Hotels/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Backend service unavailable/i,
      })
    ).toBeInTheDocument();
  });
});
