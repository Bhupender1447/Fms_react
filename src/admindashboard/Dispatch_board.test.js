import React from 'react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import DispatchBoard from './Dispatch_board';

jest.mock('axios');

describe('DispatchBoard (Trips only)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders Trips from api/getDispatchTrips with clean addresses, driver, carrier and truck info', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('api/getDispatchTrips')) {
        return Promise.resolve({
          data: {
            status: 'success',
            summary: { total: 2, assigned: 1, unassigned: 1, delayed: 1 },
            drivers: [{ id: 1, fname: 'Alex', lname: 'Mercer' }],
            carriers: [{ id: 9, name: 'Northern Haulers' }],
            data: [
              {
                id: 501,
                order_id: 701,
                tmsTriptId: 'PTV_9001',
                company: 'Acme Freight',
                driver_record_id: 1,
                driver_name: 'Alex Mercer',
                driver_phone: '905-555-0100',
                carrier_name: 'Northern Haulers',
                truck_number: 'TRK-88',
                trailer_number: '53DRY',
                pickup_address: '43.65|-79.38|Toronto, ON',
                delivery_address: '45.50|-73.56|Montreal, QC',
                pickup_date: '2026-12-01',
                deliver_date: '2026-12-02',
                status: 'IN_PROGRESS',
                dispatch_status: 'IN_TRANSIT',
                is_assigned: true,
                is_delayed: true,
              },
              {
                id: 502,
                order_id: 702,
                tmsTriptId: 'PTV_9002',
                company: 'Beta Cold',
                driver_name: null,
                carrier_name: null,
                pickup_address: 'Brampton, ON',
                delivery_address: 'Windsor, ON',
                status: 'ACTIVE',
                is_assigned: false,
                is_delayed: false,
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { updates: [] } });
    });

    render(
      <MemoryRouter>
        <DispatchBoard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('PTV_9001')).toBeInTheDocument();
    });
    expect(screen.getByText('Dispatch Board (Trips)')).toBeInTheDocument();
    expect(screen.getAllByText('Alex Mercer').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Northern Haulers').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/TRK-88/)).toBeInTheDocument();
    expect(screen.getByText('Toronto, ON')).toBeInTheDocument();
    expect(screen.getByText('Montreal, QC')).toBeInTheDocument();
    expect(screen.getByText('DELAYED')).toBeInTheDocument();
    expect(screen.getByText('Unassigned')).toBeInTheDocument();
  });
});
