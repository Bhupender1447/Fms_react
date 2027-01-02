import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DispatchExceptionQueue from "./DispatchExceptionQueue";
import { postProtected } from "../maintenance/maintenanceApi";

jest.mock("../maintenance/maintenanceApi", () => ({ postProtected: jest.fn() }));
jest.mock("react-toastify", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const rows = [
  { trip_id: "T1", reference: "L1", type: "UNASSIGNED", severity: "critical", title: "Assignment missing", detail: "No driver.", status: "ACTIVE", driver_name: "" },
  { trip_id: "T2", reference: "L2", type: "STALE_PROGRESS", severity: "high", title: "Progress stale", detail: "No update.", status: "IN_PROGRESS", driver_name: "A Driver" },
];

test("prioritizes dispatch exceptions and links the correct workflow", () => {
  render(<MemoryRouter><DispatchExceptionQueue rows={rows} /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Assign" })).toHaveAttribute("href", "/trips/assign/T1");
  fireEvent.change(screen.getByLabelText("Exception severity"), { target: { value: "high" } });
  expect(screen.queryByText("Assignment missing")).not.toBeInTheDocument();
  expect(screen.getByText("Progress stale")).toBeInTheDocument();
});

test("sends an exception to SIS without changing the trip", async () => {
  postProtected.mockResolvedValue({ data: { status: "success", human_review_required: true } });
  render(<MemoryRouter><DispatchExceptionQueue rows={rows} /></MemoryRouter>);
  fireEvent.click(screen.getAllByRole("button", { name: "Ask SIS" })[0]);
  await waitFor(() => expect(postProtected).toHaveBeenCalledWith("api/sis/dispatch-exceptions/analyze", { trip_id: "T1", exception_type: "UNASSIGNED" }));
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Ask SIS" })).toHaveLength(2));
  expect(screen.getAllByRole("link", { name: "Supervisor" })).toHaveLength(2);
});
