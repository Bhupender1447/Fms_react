import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AppExperience from "./AppExperience";

test("updates route metadata and shows an offline notice", () => {
  window.scrollTo = jest.fn();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
  render(<MemoryRouter initialEntries={["/triplist"]}><AppExperience /></MemoryRouter>);
  expect(document.title).toBe("Manage Trips | Isovia");
  expect(screen.getByRole("status")).toHaveTextContent("You are offline.");
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  fireEvent(window, new Event("online"));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
