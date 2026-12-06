import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import CredentialsUI from './CredentialsUI';

jest.mock('axios');

describe('CredentialsUI (SMTP Configuration & Email Logs)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders SMTP settings form and email delivery logs', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('api/settings/smtp')) {
        return Promise.resolve({
          data: {
            status: true,
            smtp: {
              smtp_host: 'smtp.isovia.ca',
              smtp_port: 587,
              smtp_user: 'dispatch@isovia.ca',
              smtp_crypto: 'tls',
              from_email: 'billing@isovia.ca',
              from_name: 'Isovia Dispatch',
              has_password: true,
              last_test_status: 'SENT',
            },
          },
        });
      }
      if (url.includes('api/email-logs')) {
        return Promise.resolve({
          data: {
            status: true,
            logs: [
              {
                id: 1,
                sent_at: '2026-12-06 00:30:00',
                email_type: 'CARRIER_CONFIRMATION',
                recipient: 'carrier@haulers.com',
                subject: 'Load Confirmation — Order #411',
                order_id: 411,
                status: 'SENT',
                error_message: null,
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(<CredentialsUI />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('smtp.isovia.ca')).toBeInTheDocument();
    });
    expect(screen.getByText('SMTP Email Server Configuration')).toBeInTheDocument();
    expect(screen.getByText('Email Delivery Logs')).toBeInTheDocument();
    expect(screen.getByText('carrier@haulers.com')).toBeInTheDocument();
    expect(screen.getByText('Test SMTP Connection')).toBeInTheDocument();
  });
});
