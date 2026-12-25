import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import Assigntrip from "../trips/Assign";
import Assignorder from "../order/Assign";
import IftaValidation from "../ifta/IftaValidation";
import BalanceSheet from "./BalanceSheet";
import ProfitAndLoss from "./ProfitAndLoss";
import GeneralLedger from "./GeneralLedger";
import TripReview from "../trips/TripReview";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("../trips/TripRouteMapPanel", () => function MockMap() {
  return <div data-testid="mock-route-map">Mock Route Preview</div>;
});

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  },
}));

describe("Dec 11 IFM Batch 3 Workflows", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    axios.get.mockResolvedValue({ data: {} });
    axios.post.mockResolvedValue({ data: {} });
  });

  test("Assign Trip displays trucks, trailers, drivers and saves cleanly to /triplist", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        status: true,
        trucks: [{ id: 10, unit_number: "TRK-500", name: "Freightliner", plateno: "ON-123", availability_status: "AVAILABLE" }],
        trailors: [{ id: 20, unit_number: "TRL-900", trailortype: "53' Dry Van", availability_status: "AVAILABLE" }],
        drivers: [{ id: 30, full_name: "Arsh Chatha", phone: "555-1234", availability_status: "AVAILABLE" }],
        carriers: [],
        stops: [],
        product_data: {
          id: 99,
          tmsTriptId: "ISV_TRIP-1291",
          loadno: "LD-9001",
          pickuplocation: "Winnipeg, MB",
          deliverylocation: "Mississauga, ON",
          rate: "2500",
          currency: "CAD",
        },
        current_assignment: { cur: "CAD" },
      },
    });
    axios.post.mockResolvedValueOnce({
      data: { status: true, message: "Trip assignment saved successfully.", redirect_to: "/triplist" },
    });

    render(
      <MemoryRouter initialEntries={["/trips/assign/ISV_TRIP-1291"]}>
        <Routes>
          <Route path="/trips/assign/:id" element={<Assigntrip />} />
          <Route path="/triplist" element={<div>Manage Trips Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/TRK-500/)).toBeInTheDocument();
    expect(screen.getByText(/TRL-900/)).toBeInTheDocument();
    expect(screen.getAllByText(/Arsh Chatha/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText("Select Truck Unit"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Select Trailer Unit"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Select Primary Driver"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Assignment/i }));

    expect(await screen.findByText("Manage Trips Page")).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  test("Assign Order renders order snapshot and mode cards", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        carriers: [{ id: 7, name: "Maple Freight Inc" }],
        product_data: {
          id: 55,
          mode: "LOG",
          customer_orderno: "ISV-ORD-55",
          pickuplocation: "Calgary, AB",
          deliverylocation: "Edmonton, AB",
          rate: "1200",
          currency: "CAD",
          remarks: "Standard delivery",
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/assign/55"]}>
        <Routes>
          <Route path="/assign/:id" element={<Assignorder />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Assign Order · ISV-ORD-55/i)).toBeInTheDocument();
    expect(screen.getByText(/Own Fleet \/ Logistics/i)).toBeInTheDocument();
    expect(screen.getByText(/External Carrier Tender/i)).toBeInTheDocument();
  });

  test("IFTA Validation & Reconciliation displays unmatched Q2 2018 fuel warnings", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        status: true,
        company_name: "ISOVIA Solutions",
        trucks: [{ id: 102, unit: "TRK-102" }],
        fuel_purchases: [],
        reconciliation: {
          summary: { total: 1, errors: 1, warnings: 0, unresolved: 1, resolved: 0, ready_for_filing: false },
          findings: [
            {
              finding_key: "TRUCK_FUEL_NO_MILEAGE|UNIT:TRK-102|Q2 2018",
              code: "TRUCK_FUEL_NO_MILEAGE",
              severity: "ERROR",
              category: "Truck Mismatch",
              title: "Truck TRK-102 has fuel purchases but 0 recorded trip mileage",
              detail: "Truck TRK-102 recorded 378.54 L fuel in Q2 2018 with 0 recorded miles.",
              suggested_action: "Verify missing trips or reassign misattributed fuel receipts.",
              quarter: "Q2 2018",
              truck_unit: "TRK-102",
              jurisdiction: "OH",
              entity_type: "truck",
              entity_id: "TRK-102",
              resolved: false,
            },
          ],
          truck_reconciliation: [],
          jurisdiction_reconciliation: [],
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/ifta/validation"]}>
        <IftaValidation />
      </MemoryRouter>
    );

    expect(await screen.findByText(/IFTA Validation & Reconciliation Dashboard/i)).toBeInTheDocument();
    expect(await screen.findByText(/Truck TRK-102 has fuel purchases but 0 recorded trip mileage/i)).toBeInTheDocument();
    expect(screen.getByText(/REVIEW REQUIRED/i)).toBeInTheDocument();
  });

  test("Balance Sheet, Profit & Loss, and General Ledger render balanced financial data", async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes("api/accounting/balance-sheet")) {
        return Promise.resolve({
          data: {
            status: true,
            balance_sheet: {
              as_of_date: "2026-12-31",
              assets: [{ code: "1000", name: "Cash & Collected Receipts", amount: 4350 }],
              total_assets: 4350,
              liabilities: [{ code: "2000", name: "Accounts Payable", amount: 1200 }],
              total_liabilities: 1200,
              equity: [{ code: "3100", name: "Retained Earnings", amount: 3150 }],
              total_equity: 3150,
              liabilities_plus_equity: 4350,
              is_balanced: true,
              variance: 0,
            },
          },
        });
      }
      if (url.includes("api/accounting/profit-loss")) {
        return Promise.resolve({
          data: {
            status: true,
            profit_and_loss: {
              revenue: { freight_revenue: 5000, total_revenue: 5000 },
              expenses: { fuel: 450, driver_payroll: 800, maintenance_repairs: 600, general_operating: 0, total_expenses: 1850 },
              net_income: 3150,
              profit_margin_pct: 63,
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          status: true,
          chart_of_accounts: [{ code: "1000", name: "Cash", type: "ASSET", normal_balance: "DEBIT", balance: 4350 }],
          trial_balance: { rows: [], total_debits: 9350, total_credits: 9350, is_balanced: true },
          general_ledger: [],
        },
      });
    });

    render(
      <MemoryRouter>
        <BalanceSheet />
        <ProfitAndLoss />
        <GeneralLedger />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Balanced: Assets = Liabilities \+ Equity/i)).toBeInTheDocument();
    expect(await screen.findByText(/Profit & Loss Statement/i)).toBeInTheDocument();
    expect(await screen.findByText(/General Ledger, Trial Balance & Chart of Accounts/i)).toBeInTheDocument();
  });

  test("Trip Review P&L displays Estimated vs Actual profitability and missing data alerts", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        status: true,
        data: {
          currency: "CAD",
          trip: { tms_trip_id: "TRIP-50", loadno: "LD-50", status: "COMPLETED", invoiced_amount: 3000, paid_amount: 1000 },
          estimated: {
            revenue: 3000,
            loaded_miles: 1000,
            empty_miles: null,
            total_miles: 1000,
            fuel_consumption_gallons: 163.4,
            fuel_consumption_litres: 618.5,
            fuel_expense: 669.94,
            toll_expense: 45,
            driver_pay: 700,
            other_expenses: 0,
            total_expenses: 1414.94,
            profit_or_loss: 1585.06,
            profit_margin_pct: 52.84,
            revenue_per_mile: 3.0,
            cost_per_mile: 1.41,
            profit_per_mile: 1.59,
          },
          actual: {
            revenue: 3000,
            loaded_miles: 1000,
            empty_miles: 50,
            total_miles: 1050,
            fuel_consumption_gallons: null,
            fuel_consumption_litres: null,
            fuel_expense: null,
            toll_expense: null,
            driver_pay: 750,
            other_expenses: 0,
            total_expenses: 750,
            profit_or_loss: 2250,
            profit_margin_pct: 75,
            revenue_per_mile: 2.86,
            cost_per_mile: 0.71,
            profit_per_mile: 2.14,
          },
          variance: { revenue: 0, total_miles: 50, total_expenses: -664.94, profit_or_loss: 664.94 },
          expense_breakdown: [],
          missing_fields: [{ key: "actual_fuel", label: "Actual Trip Fuel Expenses" }],
          has_missing_data: true,
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/trips/review/TRIP-50"]}>
        <Routes>
          <Route path="/trips/review/:tripId" element={<TripReview />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Trip Review · Profit & Loss \(TRIP-50\)/i)).toBeInTheDocument();
    expect(await screen.findByText(/Incomplete Financial Data Identified/i)).toBeInTheDocument();
    expect(screen.getByText(/Actual Trip Fuel Expenses/i)).toBeInTheDocument();
  });
});
