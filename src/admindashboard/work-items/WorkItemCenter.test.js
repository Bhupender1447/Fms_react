import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import WorkItemCenter from './WorkItemCenter';

jest.mock('axios');

describe('Work item center', () => {
  test('loads prioritized work without repeated detail requests', async () => {
    axios.get.mockImplementation(url => {
      if (url.includes('/context')) return Promise.resolve({ data: { permissions: { operations_write: true }, employees: [] } });
      return Promise.resolve({ data: { items: [{ id: '1', title: 'Overdue pickup', category: 'overdue_pickup', priority: 'urgent', status: 'OPEN', due_on: '2026-01-01', owner_user_id: null }] } });
    });

    render(<WorkItemCenter />);
    expect(await screen.findByText('Overdue pickup')).toBeTruthy();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
  });
});
