import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import axios from "axios";
import PayrollReadiness from "./PayrollReadiness";

jest.mock("axios", () => ({ get: jest.fn() }));

test("shows payroll blockers and sends drivers to review", async () => {
  const review = jest.fn();
  axios.get.mockResolvedValue({ data: {
    status: true, contract: "driver-payroll-readiness.v1", account_id: "9",
    summary: { drivers: 1, needs_review: 1, ready: 0, no_unpaid_trips: 0, ready_trips: 0 },
    rows: [{ driver_record_id: 4, driver_name: "Alex Singh", pay_type: "MILEAGE", readiness: "NEEDS_REVIEW", ready_trip_count: 0, previously_paid_trip_count: 0, blocked_trip_count: 2, currencies: [], blockers: [{ code: "MILEAGE_REQUIRED", count: 2, message: "Verified trip mileage is required." }] }],
    notice: "Readiness only.",
  } });
  render(<PayrollReadiness accountId="9" from="2026-12-01" to="2026-12-31" onReview={review} />);
  expect(await screen.findByText("Alex Singh")).toBeInTheDocument();
  expect(screen.getByText(/Verified trip mileage/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review payroll" }));
  expect(review).toHaveBeenCalledWith(4);
});

test("invalid readiness contracts are rejected", async () => {
  axios.get.mockResolvedValue({ data: { status: true, contract: "wrong", account_id: "9" } });
  render(<PayrollReadiness accountId="9" from="2026-12-01" to="2026-12-31" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be verified");
});
