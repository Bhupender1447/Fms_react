import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { toast } from "react-toastify";
import Ifta from "./Ifta";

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

describe("IFTA Trip Reporting component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockResolvedValue({
      data: {
        status: true,
        account_id: "1",
        company_name: "ISOVIA Technology Solutions Inc.",
        summary: {
          total_kms: 820.5,
          total_fuel_litres: 300,
          avg_km_per_l: 2.74,
          avg_km_per_l_is_default: false,
          net_tax_due: 25.4,
          trip_count: 1,
          cross_border_count: 1,
        },
        state_summary: [
          {
            State: "ON",
            StCntryName: "Ontario",
            Country: "CA",
            Distance: 410.25,
            TaxableKms: 410.25,
            TaxableLitres: 149.73,
            Volume: 300,
            NetTaxableLitres: -150.27,
            FuelRate: 0.143,
            TaxDueCredit: -21.49,
            Sources: ["Trip Recorded Distance"],
          },
          {
            State: "MI",
            StCntryName: "Michigan",
            Country: "US",
            Distance: 410.25,
            TaxableKms: 410.25,
            TaxableLitres: 149.73,
            Volume: 0,
            NetTaxableLitres: 149.73,
            FuelRate: 0.125,
            TaxDueCredit: 18.72,
            Sources: ["Trip Recorded Distance"],
          },
        ],
        trips: [
          {
            trip_id: "PTV_999",
            loadno: "73908",
            truckunitnumber: "TRK-44",
            trip_date: "2026-12-01",
            pickup_address: "Brampton, ON",
            delivery_address: "Detroit, MI",
            cross_border: true,
            total_kms: 820.5,
            source: "Trip Recorded Distance",
            needs_review: true,
            jurisdictions: [
              { jurisdiction: "ON", taxable_kms: 410.25 },
              { jurisdiction: "MI", taxable_kms: 410.25 },
            ],
          },
        ],
        trucks: [{ id: 1, unit: "TRK-44" }],
        fuel_purchases: [],
        review_warnings: ["Trip PTV_999 uses estimated jurisdiction split and should be reviewed."],
        audit_log: [],
      },
    });
  });

  test("renders live Trip Management IFTA data without hardcoded figures and allows audited mileage adjustment", async () => {
    axios.post.mockResolvedValueOnce({
      data: { status: true, message: "Saved audited IFTA mileage split for trip PTV_999." },
    });

    render(<Ifta />);

    await waitFor(() => {
      expect(screen.getByText(/ISOVIA Technology Solutions Inc\./)).toBeInTheDocument();
    });

    expect(screen.queryByText(/NORTH STAR GROUP/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Ontario \(ON\)/)).toBeInTheDocument();
    expect(screen.getByText(/Michigan \(MI\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/Cross-Border/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Adjust Split/i }));
    fireEvent.change(screen.getByLabelText('Correction Reason (logged in audit trail)'), {
      target: { value: "Verified Ambassador Bridge border crossing" },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Audited Split' }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("distanceapi/saveTripJurisdiction"),
        expect.objectContaining({
          trip_id: "PTV_999",
          reason: "Verified Ambassador Bridge border crossing",
        }),
        expect.anything()
      );
    });
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalled();
    });
  });

  test("scans a fuel receipt via ocr/fuel_receipt and populates IFTA fuel purchase fields", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        status: true,
        normalized: {
          vendor_name: "Love's #412",
          purchase_date: "2026-12-01",
          jurisdiction: "MI",
          litres: "378.54",
          ppu: "1.0300",
          total_cost: "389.90",
          invoice_no: "INV-88412",
          converted_from_gallons: true,
          original_volume: "100.00",
          needs_review: true,
          warnings: ["Converted 100.00 US gallons to 378.54 L for IFTA reporting."],
        },
      },
    });

    render(<Ifta />);

    await waitFor(() => {
      expect(screen.getByText(/Scan Fuel Receipt \(OCR\)/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText('Scan Fuel Receipt (OCR)');
    const file = new File(["receipt"], "fuel.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("ocr/fuel_receipt"),
        expect.any(FormData),
        expect.objectContaining({ withCredentials: true })
      );
    });
    await waitFor(() => {
      expect(screen.getByText(/Converted 100\.00 US Gal to 378\.54 L/i)).toBeInTheDocument();
    });
  });
});
