import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import Drivers from "./Drivers";

jest.setTimeout(10000);

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  },
}));

jest.mock("./DispatchWorkspace", () => function MockDispatchWorkspace() {
  return <div data-testid="dispatch-workspace" />;
});
jest.mock("./DriverAnalyticsMatrix", () => function MockDriverAnalyticsMatrix() {
  return <div data-testid="driver-analytics-matrix" />;
});

describe("Drivers Command Center Add Driver & Status workflow", () => {
  const existingDriver = {
    id: 101,
    fname: "Gurmalak",
    lname: "Singh",
    employeecode: "DRV-101",
    phone: "647-555-0100",
    email: "gurmalak@isovia.ca",
    address1: "100 Main St",
    address2: "",
    city: "Brampton",
    state: "ON",
    zip: "L6T 1A1",
    country: "Canada",
    hiredate: "2024-01-10",
    termdate: "",
    active: "1",
    status: "active",
    account_id: 1,
    record_version: 1,
    login_user_id: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/driver-command/roster")) {
        return Promise.resolve({
          data: {
            status: "success",
            contract: "driver-command-center.v1",
            account_id: "1",
            authorized_accounts: [{ account_id: 1, account_name: "ISOVIA Primary Account" }],
            permissions: { edit_profile: true, create_driver: true, manage_status: true },
            drivers: [existingDriver],
            page: { limit: 100, offset: 0, returned: 1, total: 1 },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  test("validates, creates a new driver, adds to Grid & Carousel views immediately, and supports status toggle", async () => {
    const newDriver = {
      ...existingDriver,
      id: 202,
      fname: "Harpreet",
      lname: "Gill",
      employeecode: "DRV-202",
      phone: "416-555-0199",
      email: "harpreet@isovia.ca",
    };
    const deactivatedDriver = { ...newDriver, active: "0", status: "inactive", record_version: 2 };

    axios.post.mockImplementation((url) => {
      if (url.includes("api/driver-command/driver/create")) {
        return Promise.resolve({
          data: {
            status: "success",
            contract: "driver-command-center.v1",
            account_id: "1",
            driver: newDriver,
            message: "Driver created successfully.",
          },
        });
      }
      if (url.includes("api/driver-command/driver/202/status")) {
        return Promise.resolve({
          data: {
            status: "success",
            contract: "driver-command-center.v1",
            account_id: "1",
            driver: deactivatedDriver,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <Drivers />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Gurmalak Singh/)).toBeInTheDocument();
    });

    const addBtn = screen.getByRole("button", { name: /Add Driver/i });
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);

    // Validation check before submit
    fireEvent.click(screen.getByRole("button", { name: /Save Driver/i }));
    expect(screen.getByText(/First name is required\./i)).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();

    // Fill fields and submit
    fireEvent.change(screen.getByLabelText('First name *'), { target: { value: "Harpreet" } });
    fireEvent.change(screen.getByLabelText('Last name *'), { target: { value: "Gill" } });
    fireEvent.change(screen.getByLabelText('Phone *'), { target: { value: "416-555-0199" } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: "harpreet@isovia.ca" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Driver/i }));

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Harpreet Gill"), expect.anything());
    });

    // Newly added driver renders immediately in Carousel & Grid views and opens profile
    expect(screen.getByRole("button", { name: /Open profile for Harpreet Gill/i })).toBeInTheDocument();

    // Toggle Grid view preserves card visibility
    fireEvent.click(screen.getByRole("button", { name: /Grid view/i }));
    expect(screen.getByRole("button", { name: /Open profile for Harpreet Gill/i })).toBeInTheDocument();

    // Deactivate driver from Profile
    const deactivateBtn = screen.getByRole("button", { name: /Deactivate Driver/i });
    fireEvent.click(deactivateBtn);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Activate Driver/i })).toBeInTheDocument();
    });
  });
});
