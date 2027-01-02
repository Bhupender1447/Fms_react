import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import WorkItemCenter from './WorkItemCenter';

jest.mock('axios');

describe('Work item center', () => {
  test('loads prioritized work without repeated detail requests', async () => {
    axios.get.mockImplementation(url => {
      if (url.includes('/accounts')) return Promise.resolve({ data: { status: true, accounts: [{ account_id: '900', account_name: 'Carrier A' }] } });
      if (url.includes('/context')) return Promise.resolve({ data: { status: true, permissions: { operations_write: true, safety_write: true }, employees: [] } });
      return Promise.resolve({ data: { status: true, items: [{ id: '1', title: 'Overdue pickup', category: 'overdue_pickup', priority: 'urgent', status: 'OPEN', due_on: '2026-01-01', owner_user_id: null }] } });
    });

    render(<WorkItemCenter />);
    expect(await screen.findByText('Overdue pickup')).toBeTruthy();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(3));
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
  });

  test('creates an account-scoped safety case without treating it as clearance', async () => {
    window.history.pushState({}, '', '/work-items?domain=safety');
    axios.get.mockImplementation(url => {
      if (url.includes('/accounts')) return Promise.resolve({ data: { status: true, accounts: [{ account_id: '900', account_name: 'Carrier A' }] } });
      if (url.includes('/context')) return Promise.resolve({ data: { status: true, permissions: { safety_write: true }, employees: [] } });
      return Promise.resolve({ data: { status: true, items: [] } });
    });
    render(<WorkItemCenter />);
    await screen.findByRole('option', { name: 'Carrier A' });
    const create = await screen.findByRole('button', { name: 'New safety case' });
    await waitFor(() => expect(create).not.toBeDisabled());
    fireEvent.click(create);
    expect(screen.getByLabelText('Category')).toHaveValue('qualification');
    expect(screen.getByText('Safety case boundary')).toBeInTheDocument();
    expect(screen.getByText(/Do not place medical, drug\/alcohol test/)).toBeInTheDocument();
    window.history.pushState({}, '', '/work-items');
  });
});
