import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import IsoviaAdministration from './IsoviaAdministration';
jest.mock('axios');

const company = { account_id: 9, account_name: 'Demo Company', status: 'ACTIVE', review_status: 'APPROVED', support_access: [{ id: 12, ticket_reference: 'TICKET-1', expires_at: 'later' }] };
beforeEach(() => { jest.resetAllMocks(); });

test('does not request company data before platform MFA verification', async () => {
  axios.get.mockResolvedValue({ data: { status: true, mfa: { enrolled: true, verified: false } } });
  render(<IsoviaAdministration />);
  expect(await screen.findByLabelText('Authenticator code')).toBeInTheDocument();
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
});

test('renders company actions and grants audited support access using a fresh CSRF token', async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('mfa-status') ? { status: true, mfa: { enrolled: true, verified: true } } : url.includes('csrf-token') ? { token: 'fresh-token' } : { status: true, companies: [company] } }));
  axios.post.mockResolvedValue({ data: { status: true } });
  render(<IsoviaAdministration />);
  fireEvent.change(await screen.findByLabelText('Company'), { target: { value: '9' } });
  fireEvent.change(screen.getByLabelText('Confirm platform password'), { target: { value: 'test-only-password' } });
  fireEvent.change(screen.getByLabelText('Audit reason'), { target: { value: 'Owner-approved support test' } });
  fireEvent.change(screen.getByLabelText('Ticket reference'), { target: { value: 'TICKET-2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Grant audited support access' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/support-access'), expect.objectContaining({ account_id: '9', ticket_reference: 'TICKET-2' }), expect.objectContaining({ headers: { 'X-IFM-CSRF': 'fresh-token' } })));
});

test('invalid authenticator response leaves company data inaccessible', async () => {
  axios.get.mockResolvedValue({ data: { status: true, mfa: { enrolled: true, verified: false } } });
  axios.post.mockRejectedValue({ response: { data: { message: 'Code already used' } } });
  render(<IsoviaAdministration />);
  fireEvent.change(await screen.findByLabelText('Authenticator code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify authenticator' }));
  expect(await screen.findByText('Code already used')).toBeInTheDocument();
  expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
});
