import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import DriverAnalyticsMatrix from "./DriverAnalyticsMatrix";

const drivers = [
  { id: "1", fname: "Alex", lname: "North", status: "active", paytype: "Mileage", payrate: "0.58", performance: { assigned: 10, completed: 8 } },
  { id: "2", fname: "Sam", lname: "West", status: "active", paytype: "Mileage", payrate: "0.62", performance: { assigned: 8, completed: 4 } },
  { id: "3", fname: "Casey", lname: "Reed", status: "inactive", paytype: "Hourly", payrate: "28" },
];

test("shows completion and configured per-mile economics without inventing unavailable values", () => {
  render(<DriverAnalyticsMatrix drivers={drivers} />);
  expect(screen.getByRole("region", { name: "Driver operations matrix" })).toBeInTheDocument();
  expect(screen.getByText("$0.60/mi")).toBeInTheDocument();
  expect(screen.getByText("$0.58/mi")).toBeInTheDocument();
  expect(screen.getByText("Not configured as per-mile")).toBeInTheDocument();
  expect(screen.getByText("80%")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Sort matrix"), { target: { value: "pay" } });
  expect(screen.getAllByRole("row")[1]).toHaveTextContent("Sam West");
});
