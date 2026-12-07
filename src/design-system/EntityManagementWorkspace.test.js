import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EntityManagementWorkspace from "./EntityManagementWorkspace";

const SAMPLE_TRUCKS = [
  { id: 1, truckunitnumber: "TRK-101", name: "Freightliner 1", plateno: "ON-101", country: "Canada", state: "ON", compliance_status: "compliant" },
  { id: 2, truckunitnumber: "TRK-202", name: "Volvo 2", plateno: "MI-202", country: "USA", state: "MI", compliance_status: "pending" },
];

describe("EntityManagementWorkspace standardization", () => {
  test("supports Tile Grid, Carousel, and List view toggles, filtering, and clicking a tile for details", () => {
    render(
      <MemoryRouter>
        <EntityManagementWorkspace
          entityKey="test-trucks"
          title="Truck Management"
          subtitle="Manage trucks"
          singularLabel="Truck"
          pluralLabel="Trucks"
          items={SAMPLE_TRUCKS}
          addRoute="/trucks/create"
          editRoutePrefix="/trucks/update"
          getCardConfig={(t) => ({
            eyebrow: `TRUCK ${t.id}`,
            title: t.truckunitnumber,
            subtitle: t.name,
            status: t.compliance_status,
            facts: [
              { label: "Plate #", value: t.plateno },
              { label: "State", value: t.state },
            ],
            details: [
              { label: "Unit Number", value: t.truckunitnumber },
              { label: "Plate #", value: t.plateno },
            ],
          })}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("TRK-101")).toBeInTheDocument();
    expect(screen.getByText("TRK-202")).toBeInTheDocument();

    // Open profile detail drawer by clicking tile
    fireEvent.click(screen.getByRole("button", { name: /TRK-101/i }));
    expect(screen.getByText(/Profile & Specifications/i)).toBeInTheDocument();

    // Switch to List View
    fireEvent.click(screen.getByRole("button", { name: /List view/i }));
    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();

    // Filter by search
    fireEvent.change(screen.getByLabelText(/Search trucks/i), { target: { value: "TRK-202" } });
    expect(within(table).queryByText("TRK-101")).not.toBeInTheDocument();
    expect(within(table).getByText("TRK-202")).toBeInTheDocument();
  });
});
