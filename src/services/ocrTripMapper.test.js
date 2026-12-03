import {
  mapOcrResponseToTripState,
  normalizeTimeHHMM,
  resolveAuthenticatedCompany,
  validateTripForSave,
} from "./ocrTripMapper";
import { mergeEntityOcrFields } from "./entityOcrHelper";

const baseReferenceData = {
  company_data: [
    { id: 1, company_name: " ISOVIA Technology Solutions Inc.", account_id: 1 },
  ],
  authenticated_accounts: [
    { account_id: 1, company_id: 1, company_name: " ISOVIA Technology Solutions Inc.", is_default: true },
  ],
  default_account_id: 1,
  default_company: " ISOVIA Technology Solutions Inc.",
  customers: [
    { id: 10, name: "Existing Customer Ltd", legal: "Existing Customer Ltd" },
  ],
  locations: [
    { id: 20, name: "Existing Yard", address1: "123 Yard Rd, Brampton, ON" },
  ],
  carriers: [
    { id: 30, name: "Other Carrier Inc" },
  ],
};

describe("ocrTripMapper", () => {
  test("maps reference PDF correctly without confusing IFM company, Broker, and Carrier or fabricating MC/contact", () => {
    const ocrResponse = {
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
          reference: "73908",
          instructions: "",
        },
        delivery: {
          facility_name: "HAYWARD CANADA",
          address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
          date: "2026-12-02",
          time: "14:00",
          reference: "73908",
          instructions: "",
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
      data: {
        raw_text: "RATE CONFIRMATION\nLoad # 73908\nBroker: Freightmate Inc.\nCarrier: SAMHIL LOGISTICS INC\nShipper: BAYTECH PLASTIC PRODUCTS 1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9\nConsignee: HAYWARD CANADA 2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4\nRate: $400.00 CAD",
      },
    };

    const result = mapOcrResponseToTripState({
      ocrResponse,
      referenceData: baseReferenceData,
      currentFormData: {},
      currentShipments: [],
    });

    expect(result.formData.company).toBe(" ISOVIA Technology Solutions Inc.");
    expect(result.formData.account_id).toBe("1");
    expect(result.formData.loadno).toBe("73908");
    expect(result.formData.broker_name).toBe("Freightmate Inc.");
    expect(result.formData.carrier_name).toBe("SAMHIL LOGISTICS INC");
    expect(result.formData.carrier).toBe("SAMHIL LOGISTICS INC");
    expect(result.formData.pickup_location_name).toBe("BAYTECH PLASTIC PRODUCTS");
    expect(result.formData.pickup_address).toBe("1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9");
    expect(result.formData.delivery_location_name).toBe("HAYWARD CANADA");
    expect(result.formData.delivery_address).toBe("2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4");
    expect(result.formData.rate).toBe("400.00");
    expect(result.formData.currency).toBe("CAD");
    expect(result.brokerInfo.contact).toBe("");
    expect(result.brokerInfo.mcNumber).toBe("");
    expect(result.stops).toHaveLength(2);
    expect(validateTripForSave(result.formData).valid).toBe(true);
  });

  test("resolves swapped Broker and Carrier from raw text context when backend normalized payload is absent", () => {
    const legacySwappedResponse = {
      gpt_response: {
        structured_json: {
          loadno: "73908",
          company: "SAMHIL LOGISTICS INC",
          broker_name: "SAMHIL LOGISTICS INC",
          carrier_name: "Freightmate Inc.",
          pickup_from: "BAYTECH PLASTIC PRODUCTS",
          pickup_address: "1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9",
          delivery: "HAYWARD CANADA",
          delivery_address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
          rate: "400",
          currency: "CAD",
        },
      },
      document_ai: {
        raw_text: "Broker: Freightmate Inc.\nCarrier: SAMHIL LOGISTICS INC\nTotal: 400.00 CAD",
      },
    };

    const result = mapOcrResponseToTripState({
      ocrResponse: legacySwappedResponse,
      referenceData: baseReferenceData,
      currentFormData: {},
      currentShipments: [],
    });

    expect(result.formData.company).toBe(" ISOVIA Technology Solutions Inc.");
    expect(result.formData.broker_name).toBe("Freightmate Inc.");
    expect(result.formData.carrier_name).toBe("SAMHIL LOGISTICS INC");
    expect(result.verification.roleSwapped).toBe(true);
  });

  test("preserves manual edits over OCR suggestions", () => {
    const manualFields = new Set(["broker_name", "rate"]);
    const result = mapOcrResponseToTripState({
      ocrResponse: {
        gpt_response: {
          structured_json: {
            loadno: "73908",
            broker_name: "Freightmate Inc.",
            carrier_name: "SAMHIL LOGISTICS INC",
            rate: "400.00",
            currency: "CAD",
          },
        },
      },
      referenceData: baseReferenceData,
      currentFormData: {
        broker_name: "Manual Override Broker LLC",
        rate: "550.00",
      },
      manualFields,
    });

    expect(result.formData.broker_name).toBe("Manual Override Broker LLC");
    expect(result.formData.rate).toBe("550.00");
    expect(result.formData.loadno).toBe("73908");
  });

  test("validateTripForSave reports exact missing fields", () => {
    const res = validateTripForSave({
      company: " ISOVIA Technology Solutions Inc.",
      broker_name: "",
      customer_id: "",
      pickup_from: "",
      pickup_location_name: "",
      pickup_address: "",
      delivery: "20",
      delivery_address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
    });

    expect(res.valid).toBe(false);
    expect(res.missingFields).toEqual([
      "Broker / Customer",
      "Pickup Facility",
      "Pickup Address",
    ]);
    expect(res.summaryMessage).toContain("Broker / Customer");
    expect(res.summaryMessage).toContain("Pickup Facility");
    expect(res.summaryMessage).not.toContain("IFM Company");
  });

  test("resolveAuthenticatedCompany uses tenant account default", () => {
    const resolved = resolveAuthenticatedCompany(baseReferenceData);
    expect(resolved.company).toBe(" ISOVIA Technology Solutions Inc.");
    expect(resolved.accountId).toBe("1");
  });

  test("normalizes pickup/delivery appointment times to 24h HH:MM and sets appointment flags", () => {
    expect(normalizeTimeHHMM("8:30 AM")).toBe("08:30");
    expect(normalizeTimeHHMM("2:45 PM - 4:00 PM EST")).toBe("14:45");
    expect(normalizeTimeHHMM("0930 HRS")).toBe("09:30");

    const mapped = mapOcrResponseToTripState({
      ocrResponse: {
        status: true,
        gpt_response: {
          structured_json: {
            loadno: "99011",
            broker_name: "Freightmate Inc.",
            carrier_name: "SAMHIL LOGISTICS INC",
            pickup_from: "BAYTECH PLASTIC PRODUCTS",
            pickup_address: "1000 WYEVALLEY ROAD, MIDLAND, ON L4R 1Y9",
            pickupdate: "2026-12-10",
            pickuptime: "8:30 AM",
            delivery: "HAYWARD CANADA",
            delivery_address: "2880 PLYMOUTH DRIVE, OAKVILLE, ON L6H 5R4",
            deliverydate: "2026-12-11",
            deliverytime: "3:15 PM",
          },
        },
      },
      referenceData: baseReferenceData,
      currentFormData: { appt: "NO", dappointment: "" },
    });

    expect(mapped.formData.pickuptime).toBe("08:30");
    expect(mapped.formData.deliverytime).toBe("15:15");
    expect(mapped.formData.dappointment).toBe("YES");
    expect(mapped.formData.appt).toBe("YES");
    expect(mapped.verification.appointment).toBe("YES");
  });

  test("mergeEntityOcrFields prioritizes normalized payload for driver, truck, and trailer without overwriting manual values", () => {
    const { updated, matchCount } = mergeEntityOcrFields(
      { fname: "Manual", lname: "", documentno: "", expiarydate: "" },
      {
        normalized: {
          fname: "Ignored",
          lname: "Gill",
          documentno: "DL998877",
          expiarydate: "2028-05-20",
        },
      }
    );
    expect(matchCount).toBe(3);
    expect(updated.fname).toBe("Manual");
    expect(updated.lname).toBe("Gill");
    expect(updated.documentno).toBe("DL998877");
    expect(updated.expiarydate).toBe("2028-05-20");
  });
});
