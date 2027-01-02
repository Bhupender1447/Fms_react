import React from "react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import axios from "axios";
import OcrExpensesTable from "../ocr/OcrExpensesTable";
import MaintenanceOverview from "./MaintenanceOverview";
import MaintenanceRecords from "./MaintenanceRecords";
import MaintenanceDefects from "./MaintenanceDefects";
import MaintenanceSchedules from "./MaintenanceSchedules";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}));

describe("Expense OCR & Fleet Maintenance Suite", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/expense-ocr/invoices")) {
        return Promise.resolve({
          data: {
            status: true,
            invoices: [
              {
                id: 101,
                invoice_number: "WO-9921",
                invoice_date: "2026-12-09",
                category: "REPAIR",
                sub_category: "Repairs & Parts",
                vendor_name: "Truck Pro Center",
                asset_type: "TRUCK",
                truck_id: 5,
                vehicle_unit: "508",
                odometer_reading: 650200,
                odometer_unit: "km",
                currency: "CAD",
                subtotal: 1100,
                tax_amount: 143,
                total_amount: 1243,
                payment_status: "UNPAID",
                balance_due: 1243,
                verification_status: "VERIFIED",
                linked_expense_id: 40,
                linked_maintenance_id: 15,
                linked_payable_id: 7,
              },
            ],
            payables: [{ id: 7, status: "OPEN", balance_due: 1243 }],
            trucks: [{ id: 5, truckunitnumber: "508", plateno: "ABC-123" }],
            trailers: [],
            schedules: [],
          },
        });
      }
      if (url.includes("api/maintenance/dashboard")) {
        return Promise.resolve({
          data: {
            status: true,
            kpis: {
              total_spend: 1243,
              total_records: 1,
              open_work_orders: 0,
              open_defects: 1,
              overdue_reminders: 1,
              upcoming_schedules: 2,
              trucks_count: 1,
              trailers_count: 1,
              forecast_high_risk_assets: 1,
              forecast_90_day_costs: [{ currency: "CAD", amount: 1243 }],
            },
            reminders: [
              {
                type: "MAINTENANCE_SCHEDULE",
                urgency: "OVERDUE",
                asset_type: "TRUCK",
                asset_id: 5,
                unit: "508",
                title: "PM-A Oil Service",
                due_date: "2026-12-01",
                due_odometer: 650000,
              },
            ],
            vehicle_expenses: [
              {
                asset_type: "TRUCK",
                asset_id: 5,
                unit: "508",
                plate: "ABC-123",
                odometer: 650200,
                odometer_unit: "km",
                service_count: 1,
                parts_cost: 450,
                labour_cost: 650,
                tire_cost: 0,
                total_cost: 1243,
                open_defects: 1,
                overdue_schedules: 1,
                forecast: {
                  horizon_days: 90,
                  risk_level: "HIGH",
                  risk_score: 80,
                  confidence: "MEDIUM",
                  due_schedule_count: 1,
                  forecast_costs: [{ currency: "CAD", amount: 1243 }],
                  next_due_dates: ["2026-12-01"],
                  basis: "Asset service-cost median plus date-based schedule horizon.",
                  limitations: "Planning estimate only.",
                },
              },
            ],
            trucks: [{ id: 5, truckunitnumber: "508" }],
            trailers: [{ id: 9, trailor: "TR-204" }],
          },
        });
      }
      if (url.includes("api/maintenance/records")) {
        return Promise.resolve({
          data: {
            status: true,
            records: [
              {
                id: 15,
                work_order_no: "WO-9921",
                service_date: "2026-12-09",
                asset_type: "TRUCK",
                asset_id: 5,
                asset_unit: "508",
                record_type: "REPAIR",
                summary: "Brake Chamber Replacement",
                vendor_name: "Truck Pro Center",
                parts_cost: 450,
                labour_cost: 650,
                tire_cost: 0,
                tax_amount: 143,
                total_cost: 1243,
                status: "COMPLETED",
                expense_invoice_id: 101,
                items: [],
              },
            ],
            schedules: [],
            trucks: [{ id: 5, truckunitnumber: "508" }],
            trailers: [],
          },
        });
      }
      if (url.includes("api/maintenance/defects")) {
        return Promise.resolve({
          data: {
            status: true,
            defects: [{ id: 3, asset_type: "TRUCK", asset_id: 5, asset_unit: "508", source: "ELD_FAULT", fault_code: "SPN524", title: "Air pressure low", severity: "HIGH", status: "OPEN" }],
            trucks: [{ id: 5, truckunitnumber: "508" }],
            trailers: [],
          },
        });
      }
      if (url.includes("api/maintenance/inspections")) {
        return Promise.resolve({
          data: {
            status: true,
            inspections: [{ id: 2, asset_type: "TRUCK", asset_id: 5, asset_unit: "508", inspection_type: "Annual Safety / CVIP", inspection_date: "2026-11-01", expiry_date: "2027-11-01", result: "PASS" }],
            trucks: [],
            trailers: [],
          },
        });
      }
      if (url.includes("api/maintenance/schedules")) {
        return Promise.resolve({
          data: {
            status: true,
            schedules: [{ id: 8, asset_type: "TRUCK", asset_id: 5, asset_unit: "508", plan_name: "PM-A Oil Service", category: "PREVENTIVE", interval_odometer: 25000, odometer_unit: "km", interval_days: 90, computed_status: "OVERDUE", next_due_date: "2026-12-01", next_due_odometer: 650000 }],
            trucks: [{ id: 5, truckunitnumber: "508" }],
            trailers: [],
          },
        });
      }
      return Promise.resolve({ data: { status: true } });
    });
  });

  test("OcrExpensesTable renders single invoice record with Maintenance & AP routing links", async () => {
    render(
      <MemoryRouter>
        <OcrExpensesTable />
      </MemoryRouter>
    );
    expect(await screen.findByText("Truck Pro Center")).toBeInTheDocument();
    expect(screen.getByText("Exp #40")).toBeInTheDocument();
    expect(screen.getByText("Maint #15")).toBeInTheDocument();
    expect(screen.getByText("AP #7")).toBeInTheDocument();
  });

  test("MaintenanceOverview renders overdue reminders and per-vehicle cost rollup", async () => {
    render(
      <MemoryRouter>
        <MaintenanceOverview />
      </MemoryRouter>
    );
    expect(await screen.findByText("PM-A Oil Service")).toBeInTheDocument();
    expect(screen.getAllByText(/1243\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText("90-Day Maintenance Cost Exposure")).toBeInTheDocument();
    expect(screen.getByText("HIGH")).toBeInTheDocument();
  });

  test("MaintenanceRecords, Defects, and Schedules render cleanly", async () => {
    render(
      <MemoryRouter>
        <MaintenanceRecords />
        <MaintenanceDefects />
        <MaintenanceSchedules />
      </MemoryRouter>
    );
    expect(await screen.findByText("Brake Chamber Replacement")).toBeInTheDocument();
    expect(screen.getByText("Air pressure low")).toBeInTheDocument();
    expect(screen.getAllByText("PM-A Oil Service").length).toBeGreaterThan(0);
  });
});
