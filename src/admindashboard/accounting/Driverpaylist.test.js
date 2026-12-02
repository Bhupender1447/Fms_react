import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import Driverpaylist from "./Driverpaylist";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

describe("Driverpaylist Settlements Queue", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/settlements")) {
        return Promise.resolve({
          data: {
            status: true,
            capabilities: { canIssue: true, canRecordPayment: true },
            settlements: [
              {
                id: 51,
                tms_trip_id: "PTV_STL_1",
                loadno: "L-901",
                driver_name: "Sam Singh",
                pay_type: "FLAT",
                pay_rate: "450.00",
                gross_amount: "450.00",
                deductions: "0.00",
                net_pay: "450.00",
                currency: "CAD",
                settlement_status: "READY",
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test("renders READY settlement triggered by trip completion and allows Approve action", async () => {
    axios.post.mockResolvedValueOnce({
      data: { status: true, message: "Settlement approved." },
    });

    render(
      <MemoryRouter>
        <Driverpaylist />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("PTV_STL_1")).toBeInTheDocument();
    });
    expect(screen.getByText("Sam Singh")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/settlements/51/approve"),
        expect.any(Object),
        expect.objectContaining({ withCredentials: true })
      );
    });
  });
});
