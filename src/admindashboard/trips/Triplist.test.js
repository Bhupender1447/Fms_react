import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import Triplist from "./Triplist";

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

describe("Triplist Dispatch Status & Complete Trip workflow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/tipsfetchProductData")) {
        return Promise.resolve({
          data: [
            {
              id: 501,
              tmsTriptId: "PTV_501",
              customer_orderno: "ORD-501",
              loadno: "73908",
              company: "ISOVIA Technology Solutions Inc.",
              pickup_address: "Midland, ON",
              delivery_address: "Oakville, ON",
              pickup_date: "2026-12-06",
              pickuptime: "08:30",
              deliver_date: "2026-12-06",
              deliverytime: "15:45",
              driver_name: "Arsh Chatha",
              truck_number: "TRUCK-008",
              status: "ACTIVE",
              dispatch_status: "ACCEPTED",
            },
          ],
        });
      }
      if (url.includes("api/dispatch/readiness/PTV_501")) {
        return Promise.resolve({
          data: {
            status: true,
            trip: { tmsTriptId: "PTV_501", status: "ACTIVE", dispatch_status: "ACCEPTED" },
            delivery_confirmed: false,
            has_pod: false,
            documents: [],
            missing_documents: ["Proof of Delivery (POD)"],
            missing_items: [
              "Delivery confirmation milestone (Mark Delivered) is not yet recorded.",
              "Proof of Delivery (POD) document is not yet uploaded.",
            ],
            history: [],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
  });

  test("opens milestone & completion controls, marks Delivered, and completes trip with documented exception", async () => {
    axios.post.mockImplementation((url) => {
      if (url.includes("api/dispatch/milestone")) {
        return Promise.resolve({
          data: {
            status: true,
            message: "Trip milestone updated to DELIVERED.",
            trip: { tmsTriptId: "PTV_501", status: "IN_PROGRESS", dispatch_status: "DELIVERED" },
            delivery_confirmed: true,
            has_pod: false,
            documents: [],
            missing_documents: ["Proof of Delivery (POD)"],
            missing_items: ["Proof of Delivery (POD) document is not yet uploaded."],
            history: [
              {
                id: 1,
                previous_status: "ACCEPTED",
                new_status: "DELIVERED",
                actor_name: "admin",
                actor_role: "admin",
                note: "Dispatcher marked delivered",
                created_at: "2026-12-02 10:50:00",
              },
            ],
          },
        });
      }
      if (url.includes("api/dispatch/complete")) {
        return Promise.resolve({
          data: {
            status: true,
            message: "Trip completed successfully.",
            trip: { tmsTriptId: "PTV_501", status: "COMPLETED", dispatch_status: "COMPLETED" },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <Triplist />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/PTV_501/).length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/Arsh Chatha/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/TRUCK-008/).length).toBeGreaterThan(0);
    expect(screen.getByText("08:30")).toBeInTheDocument();
    expect(screen.getByText("15:45")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Trip status: Assigned" })).toHaveAttribute("aria-valuenow", "0");

    fireEvent.click(screen.getByRole("button", { name: /Open Route Map/i }));
    expect(await screen.findByTestId("trip-sync-map-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close trip map/i }));

    const completeButtons = screen.getAllByRole("button", { name: /Complete Trip/i });
    fireEvent.click(completeButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Proof of Delivery \(POD\) document is not yet uploaded/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Reason / Dispatcher Note (logged with user & timestamp)'), {
      target: { value: "Dispatcher marked delivered" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Mark Delivered/i }));
    expect(await screen.findAllByRole("progressbar")).not.toHaveLength(0);

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining("api/dispatch/milestone"),
        expect.objectContaining({ tms_trip_id: "PTV_501", milestone: "DELIVERED" }),
        expect.anything()
      );
    });

    fireEvent.click(screen.getByLabelText(/Complete with documented exception/i));
    fireEvent.change(screen.getByPlaceholderText(/Required documented exception reason/i), {
      target: { value: "Customer signed paper POD on file" },
    });

    const modalCompleteBtn = screen.getAllByRole("button", { name: /Complete Trip/i }).pop();
    fireEvent.click(modalCompleteBtn);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("Trip completed successfully.");
    });
    expect(screen.getAllByText("COMPLETED").length).toBeGreaterThan(0);
  });
});
