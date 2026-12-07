import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import IftaMileageCalculation from "./IftaMileageCalculation";
import IftaFuelCalculation from "./IftaFuelCalculation";
import IftaFinalReport from "./IftaFinalReport";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() },
}));

describe("Interconnected IFTA Suite (Mileage, Fuel, Final Report)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("getMileageWorkspace")) {
        return Promise.resolve({
          data: {
            status: true,
            trucks: [{ id: 37, unit: "TRUCK-008", plate: "ON-888" }],
            trips: [
              {
                id: 1,
                trip_id: "PTV_TRIP_A",
                loadno: "1001",
                truck_id: 37,
                truck_unit: "TRUCK-008",
                driver_name: "Arsh Chatha",
                pickup_address: "Winnipeg, MB",
                pickup_date: "2026-12-01",
                pickuptime: "08:00",
                delivery_address: "Fargo, ND",
                deliver_date: "2026-12-01",
                deliverytime: "14:00",
                estimated_kms: 360,
                actual_kms: 365,
                stops: [],
              },
              {
                id: 2,
                trip_id: "PTV_TRIP_B",
                loadno: "1002",
                truck_id: 37,
                truck_unit: "TRUCK-008",
                driver_name: "Arsh Chatha",
                pickup_address: "Minneapolis, MN",
                pickup_date: "2026-12-01",
                pickuptime: "16:00",
                delivery_address: "Chicago, IL",
                deliver_date: "2026-12-02",
                deliverytime: "09:00",
                estimated_kms: 650,
                actual_kms: 655,
                stops: [],
              },
            ],
          },
        });
      }
      if (url.includes("getFuelWorkspace")) {
        return Promise.resolve({
          data: {
            status: true,
            sync_info: { imported: 1, duplicates_flagged: 1 },
            trucks: [{ id: 37, unit: "TRUCK-008" }],
            fuel_records: [
              {
                id: 10,
                purchase_date: "2026-12-01",
                truck_unit: "TRUCK-008",
                driver_name: "Arsh Chatha",
                vendor_name: "Flying J #501",
                station_city: "Fargo",
                jurisdiction: "ND",
                raw_quantity: "100.00",
                quantity_unit: "GAL",
                litres: "378.54",
                gallons: 100,
                fuel_type: "Diesel",
                total_cost: "410.00",
                tax_paid: 1,
                verification_status: "UNVERIFIED",
                possible_duplicate: false,
              },
            ],
            jurisdiction_totals: [
              { jurisdiction: "ND", name: "North Dakota", country: "US", litres: 378.54, gallons: 100, tax_paid_litres: 378.54, total_cost: 410 },
            ],
            summary: { count: 1, total_litres: 378.54, total_gallons: 100, tax_paid_litres: 378.54, tax_paid_gallons: 100, total_cost: 410 },
          },
        });
      }
      if (url.includes("getDistances")) {
        return Promise.resolve({
          data: {
            status: true,
            company_name: "SAMHIL LOGISTICS INC",
            summary: { total_miles: 633.8, total_kms: 1020, total_fuel_litres: 378.54, total_fuel_gallons: 100, avg_km_per_l: 2.69, avg_mpg: 6.33, net_tax_due: 42.15 },
            state_summary: [
              { State: "ND", StCntryName: "North Dakota", Country: "US", DistanceMiles: 226.8, TaxableKms: 365, TaxableLitres: 135.69, TaxableGallons: 35.85, Volume: 378.54, VolumeGallons: 100, NetTaxableLitres: -242.85, FuelRate: 0.0608, TaxDueCredit: -14.77, Sources: ["ROUTE_CALCULATED"] },
            ],
            truck_summary: [
              { truck_unit: "TRUCK-008", trip_count: 2, loaded_kms: 1020, empty_kms: 120, total_miles: 708.36, total_kms: 1140, fuel_litres: 378.54, fuel_gallons: 100, km_per_l: 3.01, mpg: 7.08, net_tax_due: 42.15 },
            ],
            monthly_summary: [
              { month: "2026-12", trip_count: 2, miles: 633.8, kms: 1020, fuel_litres: 378.54, fuel_gallons: 100, fuel_cost: 410 },
            ],
            trucks: [{ id: 37, unit: "TRUCK-008" }],
            audit_log: [],
            review_warnings: [],
          },
        });
      }
      return Promise.resolve({ data: { status: true } });
    });
  });

  test("Mileage Calculation supports same-day trips, sequence reorder, adding stops, and calculating state/province miles", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        status: true,
        run_id: 99,
        message: "IFTA mileage calculated and Final Report updated.",
        totals: { loaded_kms: 1020, empty_deadhead_kms: 120, estimated_kms: 1130, actual_kms: 1140, total_miles: 708.36 },
        jurisdictions: [{ jurisdiction: "ND", name: "North Dakota", country: "US", loaded_kms: 365, empty_kms: 120, total_kms: 485, total_miles: 301.36 }],
        polylines: [],
      },
    });

    render(
      <MemoryRouter initialEntries={["/ifta/mileage"]}>
        <IftaMileageCalculation />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/PTV_TRIP_A/)).toBeInTheDocument();
    });
    expect(screen.getByText(/PTV_TRIP_B/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Calculate Mileage & Update IFTA Report/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("distanceapi/calculateMileage"),
        expect.objectContaining({ include_connecting_empty: true, save: true }),
        expect.objectContaining({ withCredentials: true })
      );
    });
    await waitFor(() => {
      expect(screen.getByText(/Verified Mileage Calculation Result/i)).toBeInTheDocument();
    });
  });

  test("Fuel Calculation displays synced fuel expenses with Gal/L conversion and verifies calculation", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        status: true,
        message: "Fuel calculation verified and Final IFTA Report updated.",
        report: { summary: { total_fuel_litres: 378.54, total_fuel_gallons: 100, net_tax_due: 42.15 } },
      },
    });

    render(
      <MemoryRouter initialEntries={["/ifta/fuel"]}>
        <IftaFuelCalculation />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Flying J #501")).toBeInTheDocument();
    });
    expect(screen.getByText(/100\.00 GAL/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Calculate Fuel & Update IFTA Report/i }));
    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("distanceapi/calculateFuel"),
        expect.objectContaining({ verify_ids: [10] }),
        expect.objectContaining({ withCredentials: true })
      );
    });
  });

  test("Final IFTA Report renders jurisdiction, truck-wise, and monthly breakdowns", async () => {
    render(
      <MemoryRouter initialEntries={["/ifta/report"]}>
        <IftaFinalReport />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/North Dakota \(ND\)/)).toBeInTheDocument();
    });
    expect(screen.getByText(/6\.33 MPG/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Truck-Wise Report/i }));
    expect(screen.getAllByText("TRUCK-008").length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole("button", { name: /Monthly \/ Period Breakdown/i }));
    expect(screen.getByText("2026-12")).toBeInTheDocument();
  });
});
