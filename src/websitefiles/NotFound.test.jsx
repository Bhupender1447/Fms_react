import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotFound from "./NotFound";

test("offers recovery paths from an unknown route", () => {
  render(<MemoryRouter><NotFound /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "This route is not part of the current workspace." })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Isovia home" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Workspace login" })).toHaveAttribute("href", "/alllogin");
});
