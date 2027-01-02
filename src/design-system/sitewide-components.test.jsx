import React from "react";
import { render, screen } from "@testing-library/react";
import { EmptyState, StaleNotice } from "./components";

test("shared loading state announces busy status accessibly", () => {
  render(<EmptyState title="Loading records" loading />);
  expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText("Loading.", { exact: true })).toHaveClass("ifm-visually-hidden");
});

test("shared stale notice communicates refresh risk", () => {
  render(<StaleNotice age="2 minutes ago" />);
  expect(screen.getByRole("status")).toHaveTextContent("Last refreshed 2 minutes ago");
  expect(screen.getByRole("status")).toHaveTextContent("operational decision");
});
