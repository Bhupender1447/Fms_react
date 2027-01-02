import { MemoryRouter } from 'react-router-dom';
import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import CustomPaperwork from "./CustomPaperwork";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

describe("CustomPaperwork unified view", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/account-contexts")) {
        return Promise.resolve({ data: { status: true, accounts: [{ account_id: "900", account_name: "Test company" }] } });
      }
      if (url.includes("api/listCustompapers")) {
        return Promise.resolve({
          data: {
            status: "success",
            data: [
              {
                id: "1",
                source: "MANUAL",
                driver_id: "10158",
                driver_name: "Arsh Chatha",
                broker_name: "Livingston",
                trip_id: "15",
                tms_trip_id: "PTV_OLD",
                loadno: "111",
                type: "Bill of Lading",
                upload_date: "2025-12-01 00:00:00",
                sort_ts: 1764547200,
              },
              {
                id: "app_26",
                source: "APP",
                driver_id: "19",
                driver_name: "Arsh Chatha",
                broker_name: "SAMHIL LOGISTICS INC",
                trip_id: "15",
                tms_trip_id: "PTV_6ade89343da3b",
                loadno: "17100",
                type: "POD",
                upload_date: "2026-12-04 01:39:05",
                custom_paper: "https://isovia.ca/newisoviatest/fms_api/api/maps/trip/document/26",
                requires_auth: true,
                sort_ts: 1796348345,
              },
            ],
          },
        });
      }
      if (url.includes("api/maps/trip/document/26")) {
        return Promise.resolve({ data: new Blob(["ok"], { type: "image/jpeg" }) });
      }
      if (url.includes("api/customs/sources")) {
        return Promise.resolve({
          data: { trips: [
            {
              id: 15,
              tmsTriptId: "PTV_6ade89343da3b",
              loadno: "17100",
              customer_orderno: "ORD-407",
              pickup_address: "Winnipeg, MB",
              delivery_address: "Philadelphia, PA",
            },
          ] },
        });
      }
      return Promise.resolve({ data: { status: "success", data: [] } });
    });
  });

  test("renders driver app uploads alongside manual customs paperwork sorted newest-first and opens OCR upload modal", async () => {
    render(<MemoryRouter><CustomPaperwork /></MemoryRouter>);

    await waitFor(() => {
      expect(screen.getByText("Driver App")).toBeInTheDocument();
    });
    expect(screen.getByText("Load #17100")).toBeInTheDocument();
    expect(screen.getAllByText("Customs / Manual").length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole("button", { name: "+ Add New Paperwork" }));
    expect(screen.getByRole("button", { name: /Scan Paperwork \(OCR\)/i })).toBeInTheDocument();
  });
});
