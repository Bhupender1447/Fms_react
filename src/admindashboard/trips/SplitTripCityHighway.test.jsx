import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import axios from "axios";
import { postProtected } from "../maintenance/maintenanceApi";
import MapService from "../../services/MapService";
import SplitTripCityHighway from "./SplitTripCityHighway";

jest.mock("axios", () => ({ get: jest.fn() }));
jest.mock("../maintenance/maintenanceApi", () => ({ postProtected: jest.fn() }));
jest.mock("../../services/MapService", () => ({
  geocode: jest.fn(address => Promise.resolve({ lat: address.includes("Indianapolis") ? 39.7 : 40.1, lng: address.includes("Indianapolis") ? -86.1 : -80.2 })),
  getRoute: jest.fn()
    .mockResolvedValueOnce({ distanceMiles: 600 })
    .mockResolvedValueOnce({ distanceMiles: 400 }),
}));
jest.mock("react-toastify", () => ({ toast: { success: jest.fn() } }));
jest.setTimeout(10000);

test("splits a trip into balanced independently assigned A and B legs", async () => {
  jest.useFakeTimers();
  MapService.geocode.mockImplementation(address => Promise.resolve({ lat: address.includes("Indianapolis") ? 39.7 : 40.1, lng: address.includes("Indianapolis") ? -86.1 : -80.2 }));
  MapService.getRoute
    .mockResolvedValueOnce({ distanceMiles: 600 })
    .mockResolvedValueOnce({ distanceMiles: 400 });
  axios.get.mockResolvedValue({
    data: {
      trip: { id: 12, tmsTriptId: "TX-TO-ON", pickup_address: "Dallas, TX", delivery_address: "Mississauga, ON", planned_miles: 1000 },
      drivers: [{ id: 1, fname: "Alex", lname: "One" }, { id: 2, fname: "Bailey", lname: "Two" }],
      yards: [{ id: 9, location: "Indianapolis Yard", address1: "100 Yard Road", city: "Indianapolis", state: "IN" }],
      split: null,
    },
  });
  postProtected.mockResolvedValue({ data: { status: "success", message: "Trip split into legs A and B.", split: { leg_a_tms_trip_id: "TX-TO-ON-A", leg_b_tms_trip_id: "TX-TO-ON-B" } } });

  render(
    <MemoryRouter initialEntries={["/trips/split/12"]}>
      <Routes><Route path="/trips/split/:tripId" element={<SplitTripCityHighway />} /></Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Split trip into Leg A and Leg B" })).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText("Yard, terminal, rest area or exact address"), { target: { value: "Indianapolis Yard, IN" } });
  const driverSelects = screen.getAllByRole("combobox");
  fireEvent.change(driverSelects[1], { target: { value: "2" } });
  await act(async () => { jest.advanceTimersByTime(700); await Promise.resolve(); await Promise.resolve(); });
  expect(MapService.getRoute).toHaveBeenCalledTimes(2);
  expect(screen.getByText("600 mi")).toBeInTheDocument();
  expect(screen.getByText("400 mi")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Split into Trip A and B" }));

  await waitFor(() => expect(postProtected).toHaveBeenCalledWith(
    expect.stringContaining("api/trips/split/12"),
    expect.objectContaining({ trip_id: "TX-TO-ON", transfer_address: "Indianapolis Yard, IN", leg_b_driver_id: 2, leg_a_miles: 600, leg_b_miles: 400 })
  ));
  expect(await screen.findByRole("heading", { name: "This trip has been split" })).toBeInTheDocument();
  jest.useRealTimers();
});
