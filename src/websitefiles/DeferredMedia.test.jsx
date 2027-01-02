import React from "react";
import { render, screen } from "@testing-library/react";
import DeferredHolographicWorkflow from "./DeferredMedia";

jest.mock("./HolographicWorkflow", () => () => <div>Workflow loaded</div>);
test("workflow defers without intersection observer", async () => {
  delete global.IntersectionObserver;
  render(<DeferredHolographicWorkflow />);
  expect(await screen.findByText("Workflow loaded")).toBeInTheDocument();
});
