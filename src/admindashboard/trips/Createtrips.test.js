import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import Createtrips from "./Createtrips";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("react-toastify", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  },
}));

jest.mock("../Distancepopup", () => function MockDistancePopup(props) {
  return (
    <div data-testid="distance-popup">
      <span>{props.places1}</span>
      <span>{props.places2}</span>
    </div>
  );
});

const referencePayload = {
  triprno: "TR-1001",
  loadno: "LD-1001",
  company_data: [{ id: 1, company_name: " ISOVIA Technology Solutions Inc.", account_id: 1 }],
  authenticated_accounts: [
    { account_id: 1, company_id: 1, company_name: " ISOVIA Technology Solutions Inc.", is_default: true },
  ],
  default_account_id: 1,
  default_company: " ISOVIA Technology Solutions Inc.",
  customers: [],
  locations: [],
  carriers: [],
  trailors: [{ id: 5, trailortype: "Dry Van" }],
};

const referenceOcrResponse = {
  success: true,
  status: true,
  normalized: {
    loadno: "73908",
    broker: {
      name: "Freightmate Inc.",
      contact: "",
      mc_number: "",
      email: "",
      phone: "",
      address: "",
      confidence: "high",
      needs_verification: false,
    },
    carrier: {
      name: "SAMHIL LOGISTICS INC",
      contact: "",
      mc_number: "",
      email: "",
      phone: "",
      address: "",
      confidence: "high",
      needs_verification: false,
    },
    customer: { name: "" },
    pickup: {
      facility_name: "BAYTECH PLASTIC PRODUCTS",
      address: "1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9",
      date: "2026-12-02",
      time: "08:00",
    },
    delivery: {
      facility_name: "HAYWARD CANADA",
      address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
      date: "2026-12-02",
      time: "14:00",
    },
    financials: { rate: "400.00", currency: "CAD" },
    stops: [
      {
        stoptype: "Pickup",
        name: "BAYTECH PLASTIC PRODUCTS",
        address: "1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9",
        date: "2026-12-02",
        time: "08:00",
      },
      {
        stoptype: "Delivery",
        name: "HAYWARD CANADA",
        address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
        date: "2026-12-02",
        time: "14:00",
      },
    ],
  },
  gpt_response: {
    structured_json: {
      loadno: "73908",
      broker_name: "Freightmate Inc.",
      carrier_name: "SAMHIL LOGISTICS INC",
      pickup_from: "BAYTECH PLASTIC PRODUCTS",
      pickup_address: "1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9",
      delivery: "HAYWARD CANADA",
      delivery_address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
      rate: "400.00",
      currency: "CAD",
    },
  },
  data: { raw_text: "Broker: Freightmate Inc.\nCarrier: SAMHIL LOGISTICS INC" },
};

describe("Createtrips OCR + Save Trip workflow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.setItem("logindetail", JSON.stringify({ id: 1 }));
    axios.get.mockImplementation((url) => {
      if (url.includes("api/getOrderData")) {
        return Promise.resolve({ data: referencePayload });
      }
      if (url.includes("api/listCustompapers")) {
        return Promise.resolve({ data: { status: "success", data: [] } });
      }
      return Promise.resolve({ data: {} });
    });
  });

  test("extracts reference PDF into editable fields, displays separate entities, prevents duplicate saves, and posts valid payload", async () => {
    let resolveCreate;
    axios.post.mockImplementation((url) => {
      if (url.includes("OCRController/simple_openai_process")) {
        return Promise.resolve({ data: referenceOcrResponse });
      }
      if (url.includes("api/create")) {
        return new Promise((resolve) => {
          resolveCreate = resolve;
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <Createtrips />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(expect.stringContaining("api/getOrderData"));
    });

    const fileInput = screen.getByLabelText('Upload rate confirmation document');
    const testPdf = new File(["%PDF-1.4 test"], "rate_73908.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [testPdf] } });

    const scanBtn = screen.getByRole("button", { name: /Scan & Autofill/i });
    fireEvent.click(scanBtn);

    await waitFor(() => {
      expect(screen.getByText("Trip Review")).toBeInTheDocument();
    });

    // Separate sections verified
    expect(screen.getAllByText(/Freightmate Inc\./).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/SAMHIL LOGISTICS INC/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/BAYTECH PLASTIC PRODUCTS/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/HAYWARD CANADA/).length).toBeGreaterThan(0);

    // Edit Information shows populated actual inputs
    fireEvent.click(screen.getByRole("button", { name: /Edit Information/i }));
    expect(screen.getByLabelText('Load number')).toHaveValue("73908");
    expect(screen.getByLabelText('Broker Name (Extracted / New Broker)')).toHaveValue("Freightmate Inc.");
    expect(screen.getByLabelText('Carrier Name (Assigned Carrier)')).toHaveValue("SAMHIL LOGISTICS INC");
    expect(screen.getByLabelText('Pickup Facility Name')).toHaveValue("BAYTECH PLASTIC PRODUCTS");
    expect(screen.getByLabelText('Pickup Address')).toHaveValue("1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9");
    expect(screen.getByLabelText('Delivery Facility Name')).toHaveValue("HAYWARD CANADA");
    expect(screen.getByLabelText('Delivery Address')).toHaveValue("2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4");

    // Back to Review -> Review & Save -> click Save Trip twice rapidly
    fireEvent.click(screen.getByRole("button", { name: /Apply Changes \/ Back to Review/i }));
    fireEvent.click(screen.getByRole("button", { name: /Review & Save Trip/i }));

    const saveTripBtn = screen.getByRole("button", { name: /^Save Trip$/i });
    fireEvent.click(saveTripBtn);
    fireEvent.click(saveTripBtn);

    // Only one api/create call fires
    const createCalls = axios.post.mock.calls.filter(([url]) => url.includes("api/create"));
    expect(createCalls).toHaveLength(1);

    const postedForm = createCalls[0][1];
    expect(postedForm.get("loadno")).toBe("73908");
    expect(postedForm.get("broker_name")).toBe("Freightmate Inc.");
    expect(postedForm.get("carrier_name")).toBe("SAMHIL LOGISTICS INC");
    expect(postedForm.get("pickup_location_name")).toBe("BAYTECH PLASTIC PRODUCTS");
    expect(postedForm.get("delivery_location_name")).toBe("HAYWARD CANADA");
    expect(postedForm.get("rate")).toBe("400.00");
    expect(postedForm.get("currency")).toBe("CAD");

    resolveCreate({
      data: {
        status: true,
        id: 999,
        customer_id: 501,
        pickup_from: 601,
        delivery: 602,
        account_id: 1,
        message: "Successfully created",
      },
    });

    await waitFor(() => {
      expect(screen.getByText(/Record ID: 999/i)).toBeInTheDocument();
    });
  });

  test("shows exact validation error once when required fields are missing or backend returns 422", async () => {
    axios.post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          status: false,
          message: "Pickup facility/location is required.",
          errors: { pickup_from: "Pickup facility/location is required." },
        },
      },
    });

    render(
      <MemoryRouter>
        <Createtrips />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(expect.stringContaining("api/getOrderData"));
    });

    fireEvent.click(screen.getByRole("button", { name: /Enter manually/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Review & Save/i })[0]);

    // Missing Broker/Customer, Pickup, Delivery -> client validation emits single toast + specific error
    fireEvent.click(screen.getByRole("button", { name: /^Save Trip$/i }));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error.mock.calls[0][0]).toContain("Broker / Customer");
    expect(toast.error.mock.calls[0][0]).toContain("Pickup Facility");

    // Fill fields and let backend reject with 422
    toast.error.mockClear();
    fireEvent.change(screen.getByLabelText('Broker Name (Extracted / New Broker)'), { target: { name: "broker_name", value: "Freightmate Inc." } });
    fireEvent.change(screen.getByLabelText('Pickup Facility Name'), { target: { name: "pickup_location_name", value: "BAYTECH PLASTIC PRODUCTS" } });
    fireEvent.change(screen.getByLabelText('Pickup Address'), { target: { name: "pickup_address", value: "1000 WYEVALLEY ROAD" } });
    fireEvent.change(screen.getByLabelText('Delivery Facility Name'), { target: { name: "delivery_location_name", value: "HAYWARD CANADA" } });
    fireEvent.change(screen.getByLabelText('Delivery Address'), { target: { name: "delivery_address", value: "2880 PLYMOUTH DRIVE" } });

    fireEvent.click(screen.getByRole("button", { name: /^Save Trip$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1);
    });
    expect(toast.error.mock.calls[0][0]).toBe("Pickup facility/location is required.");
  });
});
