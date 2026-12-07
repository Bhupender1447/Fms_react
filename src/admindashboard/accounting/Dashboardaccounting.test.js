import "@testing-library/jest-dom";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import Dashboardaccounting from "./Dashboardaccounting";

jest.mock("axios", () => ({
  get: jest.fn(),
}));

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe("Dashboardaccounting Overview & Balance Sheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("api/getpayableReceivable")) {
        return Promise.resolve({
          data: [
            { id: "1", type: "Receivable", amount: "5200" },
            { id: "2", type: "Payable", amount: "1200" },
          ],
        });
      }
      if (url.includes("api/getRevenueExpenses")) {
        return Promise.resolve({
          data: [{ name: "March", Revenue: "10000", Expenses: "2000" }],
        });
      }
      if (url.includes("api/getlocationIncome")) {
        return Promise.resolve({ data: [{ name: "Toronto, ON", value: 10000 }] });
      }
      if (url.includes("api/getdriverpay")) {
        return Promise.resolve({
          data: [{ driver_id: "19", driver_fname: "Arsh", driver_lname: "Chatha" }],
        });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test("renders balance sheet summary KPIs, styled account ledger cards, and financial chart panels", async () => {
    render(
      <MemoryRouter>
        <Dashboardaccounting />
      </MemoryRouter>
    );

    expect(screen.getByText("Accounting overview")).toBeInTheDocument();
    expect(screen.getByText("Accounts receivable")).toBeInTheDocument();
    expect(screen.getByText("Revenue & expenses by month")).toBeInTheDocument();
    expect(screen.getByText("Receivables & payables")).toBeInTheDocument();
    expect(screen.getByText("Net income by location")).toBeInTheDocument();
    expect(screen.getByText("Assigned orders by driver")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/\$ 5,200\.00/)).toBeInTheDocument();
    });
    expect(screen.getByText(/\$ 1,200\.00/)).toBeInTheDocument();
    expect(screen.getByText(/\$ 12,000\.00/)).toBeInTheDocument();
  });
});
