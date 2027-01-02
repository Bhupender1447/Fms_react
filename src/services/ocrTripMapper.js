export const normalizeEntityName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\b(incorporated|inc|limited|ltd|corporation|corp|llc)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const getCustomerDisplayName = (customer) =>
  customer?.name ||
  customer?.legal ||
  customer?.company_name ||
  customer?.customer_name ||
  customer?.Broker ||
  "";

export const companyNameSimilarity = (left, right) => {
  const a = normalizeEntityName(left);
  const b = normalizeEntityName(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.88;

  const aTokens = new Set(a.split(/\s+/));
  const bTokens = new Set(b.split(/\s+/));
  const shared = [...aTokens].filter((token) => bTokens.has(token)).length;
  const tokenScore = shared / new Set([...aTokens, ...bTokens]).size;

  const bigrams = (value) => {
    const compact = value.replace(/\s/g, "");
    const set = new Set();
    for (let i = 0; i < compact.length - 1; i += 1) {
      set.add(compact[i] + compact[i + 1]);
    }
    return set;
  };
  const aGrams = bigrams(a);
  const bGrams = bigrams(b);
  const gramShared = [...aGrams].filter((gram) => bGrams.has(gram)).length;
  const gramScore = (2 * gramShared) / Math.max(1, aGrams.size + bGrams.size);
  return Math.max(tokenScore, gramScore);
};

export const findRankedMatches = (options = [], queryName, getLabel, minScore = 0.62) => {
  const normalizedQuery = normalizeEntityName(queryName);
  if (!normalizedQuery) return [];
  return (options || [])
    .map((record) => ({
      id: record.id,
      name: getLabel(record),
      record,
      score: companyNameSimilarity(normalizedQuery, getLabel(record)),
    }))
    .filter((candidate) => candidate.name && candidate.score >= minScore)
    .sort((left, right) => right.score - left.score);
};

export const findLocationMatch = (locations = [], facilityName, address) => {
  const nameNorm = normalizeEntityName(facilityName);
  const addrNorm = String(address || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  if (!nameNorm && !addrNorm) return null;

  let best = null;
  let bestScore = 0;
  for (const loc of locations || []) {
    const locName = normalizeEntityName(loc?.name);
    const locAddr = String(loc?.address1 || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

    if (nameNorm && locName && nameNorm === locName) {
      return loc;
    }
    if (addrNorm && locAddr && addrNorm === locAddr) {
      return loc;
    }
    const nameScore = nameNorm && locName ? companyNameSimilarity(nameNorm, locName) : 0;
    const addrScore =
      addrNorm && locAddr && (locAddr.includes(addrNorm) || addrNorm.includes(locAddr)) ? 0.86 : 0;
    const score = Math.max(nameScore, addrScore);
    if (score >= 0.85 && score > bestScore) {
      bestScore = score;
      best = loc;
    }
  }
  return best;
};

const cleanText = (val) => {
  if (val === null || val === undefined || typeof val === "boolean") return "";
  if (Array.isArray(val)) return cleanText(val[0]);
  if (typeof val === "object") return "";
  const str = String(val).trim();
  if (!str || ["null", "undefined", "n/a", "na"].includes(str.toLowerCase())) return "";
  return str;
};

const normalizeAmountString = (val) => {
  const str = cleanText(val);
  if (!str) return "";
  const cleaned = str.replace(/,/g, "").replace(/[^\d.]/g, "");
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num)) return "";
  return num.toFixed(2);
};

const normalizeCurrencyCode = (val, rawText = "") => {
  const str = cleanText(val).toUpperCase();
  if (/\bUSD\b|US\s*\$|U\.S\.\s*DOLLAR/.test(str)) return "USD";
  if (/\bCAD\b|CA\s*\$|CDN|CANADIAN\s*DOLLAR/.test(str)) return "CAD";
  if (str === "USD" || str === "CAD") return str;
  if (!str && rawText) {
    if (/\bCAD\b|CANADIAN\s*DOLLARS?/i.test(rawText)) return "CAD";
    if (/\bUSD\b|US\s*DOLLARS?/i.test(rawText)) return "USD";
  }
  return "";
};

const normalizeWeightUnit = (val) => {
  const str = cleanText(val).toUpperCase();
  if (!str) return "";
  if (str.includes("LBS") || str.includes("LB") || str.includes("POUND")) return "Pounds";
  if (str.includes("KG") || str.includes("KILO")) return "KGs";
  if (str.includes("TON")) return "Tons";
  return cleanText(val);
};

export const normalizeTimeHHMM = (val) => {
  const raw = cleanText(val);
  if (!raw) return "";
  // Extract first time token from ranges or timezone suffixes (e.g. "8:00 AM - 12:00 PM EST")
  const colonMatch = raw.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\b/i);
  if (colonMatch) {
    let hours = parseInt(colonMatch[1], 10);
    const minutes = parseInt(colonMatch[2], 10);
    const meridiem = (colonMatch[3] || "").toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
  }
  const militaryMatch = raw.match(/\b(\d{2})(\d{2})\s*(?:HRS|H|AM|PM|EST|EDT|CST|CDT|PST|PDT|MST|MDT|AST|NST)?\b/i);
  if (militaryMatch) {
    const hours = parseInt(militaryMatch[1], 10);
    const minutes = parseInt(militaryMatch[2], 10);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
  }
  return "";
};

const inferRoleFromRawText = (entityName, rawText) => {
  const needle = String(entityName || "").trim().toLowerCase().replace(/\s+/g, " ");
  const hay = String(rawText || "").toLowerCase().replace(/[^\S\r\n]+/g, " ");
  if (!needle || !hay) return "unknown";
  let pos = hay.indexOf(needle);
  if (pos === -1) {
    const shortName = normalizeEntityName(needle);
    if (shortName.length >= 3) pos = hay.indexOf(shortName);
  }
  if (pos === -1) return "unknown";

  const brokerRe = /\b(broker\s*name|brokerage|freight\s*broker|broker|bill\s*to|remit\s*to|issued\s*by|dispatch\s*contact|agent\s*for|pay\s*to)\b\s*[:-]?/gi;
  const carrierRe = /\b(carrier\s*name|carrier\s*info|carrier\s*details|assigned\s*carrier|motor\s*carrier|prepared\s*for|to\s*carrier|hauler|carrier)\b\s*[:-]?/gi;

  const lastNl = hay.lastIndexOf("\n", Math.max(0, pos - 1));
  const linePrefix = hay.slice(lastNl + 1, pos).trim();
  if (linePrefix) {
    const lineBroker = brokerRe.test(linePrefix);
    brokerRe.lastIndex = 0;
    const lineCarrier = carrierRe.test(linePrefix);
    carrierRe.lastIndex = 0;
    if (lineBroker && !lineCarrier) return "broker";
    if (lineCarrier && !lineBroker) return "carrier";
  }

  const windowStart = Math.max(0, pos - 90);
  const before = hay.slice(windowStart, pos);
  const after = hay.slice(pos, Math.min(hay.length, pos + 60));

  let lastBroker = -1;
  let lastCarrier = -1;
  let m;
  brokerRe.lastIndex = 0;
  while ((m = brokerRe.exec(before)) !== null) lastBroker = m.index;
  carrierRe.lastIndex = 0;
  while ((m = carrierRe.exec(before)) !== null) lastCarrier = m.index;

  if (lastBroker > lastCarrier) return "broker";
  if (lastCarrier > lastBroker) return "carrier";

  brokerRe.lastIndex = 0;
  const afterBroker = brokerRe.test(after);
  carrierRe.lastIndex = 0;
  const afterCarrier = carrierRe.test(after);
  if (afterBroker && !afterCarrier) return "broker";
  if (afterCarrier && !afterBroker) return "carrier";
  if (afterBroker && afterCarrier) return "ambiguous";
  return "unknown";
};

const normalizeStopItem = (stop) => {
  if (typeof stop === "string") {
    const addr = stop.trim();
    return addr
      ? {
          stoptype: "Type not identified",
          name: "",
          location: addr,
          address: addr,
          date: "",
          time: "",
          timezone: "",
          appointmentWindow: "",
          contactName: "",
          contactPhone: "",
          reference: "",
          instructions: "",
          needsReview: true,
        }
      : null;
  }
  if (!stop || typeof stop !== "object") return null;
  const rawType = cleanText(stop.stoptype || stop.stop_type || stop.type).toLowerCase();
  const stoptype = /pickup|origin|shipper|load/.test(rawType)
    ? "Pickup"
    : /delivery|destination|consignee|drop|unload/.test(rawType)
    ? "Delivery"
    : "Type not identified";
  const name = cleanText(stop.name || stop.location_name || stop.company || stop.label);
  const address = cleanText(stop.address || stop.full_address || stop.location || stop.address1);
  if (!name && !address) return null;
  return {
    stoptype,
    name,
    location: address || name,
    address,
    date: cleanText(stop.date || stop.stop_date || stop.arrival_date),
    time: normalizeTimeHHMM(stop.time || stop.stop_time || stop.arrival_time),
    timezone: cleanText(stop.timezone || stop.time_zone),
    appointmentWindow: cleanText(stop.appointment_window || stop.appointmentWindow),
    contactName: cleanText(stop.contact_name || stop.contact),
    contactPhone: cleanText(stop.contact_phone || stop.phone),
    reference: cleanText(stop.reference || stop.reference_number || stop.refno),
    instructions: cleanText(stop.instructions || stop.notes),
    needsReview: Boolean(stop.needs_verification) || !address || stoptype === "Type not identified",
  };
};

export const resolveAuthenticatedCompany = (referenceData = {}) => {
  const defaultCompanyName = cleanText(referenceData?.default_company?.company_name);
  const defaultAccountId = cleanText(referenceData?.default_account_id);
  const companyData = Array.isArray(referenceData?.company_data) ? referenceData.company_data : [];
  const authAccounts = Array.isArray(referenceData?.authenticated_accounts)
    ? referenceData.authenticated_accounts
    : [];

  if (defaultCompanyName) {
    return {
      company: referenceData.default_company.company_name,
      accountId: defaultAccountId || (authAccounts[0]?.account_id ? String(authAccounts[0].account_id) : ""),
      status: "Authenticated Tenant",
    };
  }
  if (companyData.length === 1 && companyData[0]?.company_name) {
    return {
      company: companyData[0].company_name,
      accountId: defaultAccountId || (authAccounts[0]?.account_id ? String(authAccounts[0].account_id) : ""),
      status: "Authenticated Tenant",
    };
  }
  if (companyData.length > 1) {
    return {
      company: "",
      accountId: defaultAccountId,
      status: "Select IFM Company",
    };
  }
  return {
    company: "",
    accountId: defaultAccountId,
    status: "No IFM Company Found",
  };
};

/**
 * Pure mapper transforming OCR API output into Trip form fields, stops, shipments,
 * and entity-resolution metadata without mutating any external state.
 */
export const mapOcrResponseToTripState = ({
  ocrResponse,
  referenceData = {},
  currentFormData = {},
  currentShipments = [],
  manualFields = new Set(),
  preserveExistingManual = false,
}) => {
  const gptData = ocrResponse?.gpt_response?.structured_json || {};
  const rawDocData = ocrResponse?.data || {};
  const rawText = cleanText(
    ocrResponse?.document_ai?.raw_text || rawDocData?.raw_text || ""
  );
  const normalized = ocrResponse?.normalized || null;

  // 1. Extract roles either from backend `normalized` payload or client fallback
  let brokerName = cleanText(
    normalized?.broker?.name ||
      gptData.broker_name ||
      gptData.broker ||
      gptData.bill_to
  );
  let carrierName = cleanText(
    normalized?.carrier?.name ||
      gptData.carrier_name ||
      gptData.carrier ||
      gptData.hauler
  );
  let customerName = cleanText(
    normalized?.customer?.name ||
      gptData.customer_name ||
      gptData.customer
  );

  // Legacy prompt fallback: if `gptData.company` was populated instead of `carrier_name`
  const legacyCompany = cleanText(gptData.company || gptData.company_name);
  if (!normalized && legacyCompany) {
    const role = inferRoleFromRawText(legacyCompany, rawText);
    if (role === "broker" && !brokerName) {
      brokerName = legacyCompany;
    } else if (!carrierName && normalizeEntityName(legacyCompany) !== normalizeEntityName(brokerName)) {
      carrierName = legacyCompany;
    }
  }
  if (!normalized && !brokerName && customerName) {
    const cRole = inferRoleFromRawText(customerName, rawText);
    if (cRole !== "carrier") {
      brokerName = customerName;
    } else if (!carrierName) {
      carrierName = customerName;
      customerName = "";
    }
  }
  let roleSwapped = Boolean(normalized?.classification_meta?.role_swapped_by_context);
  if (!normalized && brokerName && carrierName && normalizeEntityName(brokerName) !== normalizeEntityName(carrierName)) {
    const bRole = inferRoleFromRawText(brokerName, rawText);
    const cRole = inferRoleFromRawText(carrierName, rawText);
    if (bRole === "carrier" && cRole === "broker") {
      const tmp = brokerName;
      brokerName = carrierName;
      carrierName = tmp;
      roleSwapped = true;
    }
  }

  const brokerInfo = {
    name: brokerName,
    contact: cleanText(normalized?.broker?.contact ?? gptData.broker_contact),
    address: cleanText(normalized?.broker?.address ?? gptData.broker_address),
    phone: cleanText(normalized?.broker?.phone ?? gptData.broker_phone),
    email: cleanText(normalized?.broker?.email ?? gptData.broker_email),
    mcNumber: cleanText(normalized?.broker?.mc_number ?? gptData.broker_mc_number),
    usdotNumber: cleanText(normalized?.broker?.usdot_number ?? gptData.broker_usdot_number),
    emails: Array.isArray(normalized?.broker?.emails) ? normalized.broker.emails : [],
    needsVerification: Boolean(normalized?.broker?.needs_verification) || !brokerName,
  };

  const carrierInfo = {
    name: carrierName,
    contact: cleanText(normalized?.carrier?.contact ?? gptData.carrier_contact),
    address: cleanText(normalized?.carrier?.address ?? gptData.carrier_address),
    phone: cleanText(normalized?.carrier?.phone ?? gptData.carrier_phone),
    email: cleanText(normalized?.carrier?.email ?? gptData.carrier_email),
    mcNumber: cleanText(normalized?.carrier?.mc_number ?? gptData.carrier_mc_number),
    usdotNumber: cleanText(normalized?.carrier?.usdot_number ?? gptData.carrier_usdot_number),
    emails: Array.isArray(normalized?.carrier?.emails) ? normalized.carrier.emails : [],
    needsVerification: Boolean(normalized?.carrier?.needs_verification) || !carrierName,
  };

  // 2. Stops & Facilities
  const rawStops = Array.isArray(normalized?.stops)
    ? normalized.stops
    : Array.isArray(gptData.stops)
    ? gptData.stops
    : Array.isArray(rawDocData.stops)
    ? rawDocData.stops
    : [];
  let mappedStops = rawStops.map(normalizeStopItem).filter(Boolean);

  const firstPickupStop = mappedStops.find((s) => s.stoptype === "Pickup");
  const lastDeliveryStop = [...mappedStops].reverse().find((s) => s.stoptype === "Delivery");

  const pickupFacility = cleanText(
    normalized?.pickup?.facility_name ||
      gptData.pickup_from ||
      gptData.shipper_name ||
      gptData.shipper ||
      firstPickupStop?.name
  );
  const pickupAddress = cleanText(
    normalized?.pickup?.address ||
      gptData.pickup_address ||
      gptData.shipper_address ||
      firstPickupStop?.address
  );
  const pickupDate = cleanText(
    normalized?.pickup?.date || gptData.pickupdate || gptData.pickup_date || firstPickupStop?.date
  );
  const pickupTime = normalizeTimeHHMM(
    normalized?.pickup?.time || gptData.pickuptime || gptData.pickup_time || firstPickupStop?.time
  );
  const pickupRefno = cleanText(normalized?.pickup?.reference || gptData.pickup_refno || firstPickupStop?.reference);
  const pickupDesc = cleanText(normalized?.pickup?.instructions || gptData.pickup_desc || firstPickupStop?.instructions);

  const deliveryFacility = cleanText(
    normalized?.delivery?.facility_name ||
      gptData.delivery ||
      gptData.consignee_name ||
      gptData.consignee ||
      lastDeliveryStop?.name
  );
  const deliveryAddress = cleanText(
    normalized?.delivery?.address ||
      gptData.delivery_address ||
      gptData.consignee_address ||
      lastDeliveryStop?.address
  );
  const deliveryDate = cleanText(
    normalized?.delivery?.date || gptData.deliverydate || gptData.delivery_date || lastDeliveryStop?.date
  );
  const deliveryTime = normalizeTimeHHMM(
    normalized?.delivery?.time || gptData.deliverytime || gptData.delivery_time || lastDeliveryStop?.time
  );
  const deliveryRefno = cleanText(
    normalized?.delivery?.reference || gptData.delivery_refno || lastDeliveryStop?.reference
  );
  const deliveryDesc = cleanText(
    normalized?.delivery?.instructions || gptData.delivery_desc || lastDeliveryStop?.instructions
  );

  if (mappedStops.length === 0) {
    if (pickupFacility || pickupAddress) {
      mappedStops.push({
        stoptype: "Pickup",
        name: pickupFacility,
        location: pickupAddress || pickupFacility,
        address: pickupAddress,
        date: pickupDate,
        time: pickupTime,
        timezone: "",
        appointmentWindow: "",
        contactName: "",
        contactPhone: "",
        reference: pickupRefno,
        instructions: pickupDesc,
        needsReview: !pickupFacility || !pickupAddress,
      });
    }
    if (deliveryFacility || deliveryAddress) {
      mappedStops.push({
        stoptype: "Delivery",
        name: deliveryFacility,
        location: deliveryAddress || deliveryFacility,
        address: deliveryAddress,
        date: deliveryDate,
        time: deliveryTime,
        timezone: "",
        appointmentWindow: "",
        contactName: "",
        contactPhone: "",
        reference: deliveryRefno,
        instructions: deliveryDesc,
        needsReview: !deliveryFacility || !deliveryAddress,
      });
    }
  }

  // 3. Match entities against IFM DB reference lists
  const tenantResolution = resolveAuthenticatedCompany(referenceData);
  const brokerCandidates = findRankedMatches(
    referenceData.customers || [],
    brokerName,
    getCustomerDisplayName,
    0.62
  ).slice(0, 5);

  const isUniqueHighBrokerMatch =
    brokerCandidates.length > 0 &&
    brokerCandidates[0].score >= 0.85 &&
    (brokerCandidates.length === 1 || brokerCandidates[0].score - brokerCandidates[1].score >= 0.12);

  const carrierCandidates = findRankedMatches(
    referenceData.carriers || [],
    carrierName,
    (c) => c?.name || c?.legal || "",
    0.62
  ).slice(0, 5);
  const matchedCarrier =
    carrierCandidates.length > 0 && carrierCandidates[0].score >= 0.85
      ? carrierCandidates[0].record
      : null;

  const matchedPickupLocation = findLocationMatch(
    referenceData.locations || [],
    pickupFacility,
    pickupAddress
  );
  const matchedDeliveryLocation = findLocationMatch(
    referenceData.locations || [],
    deliveryFacility,
    deliveryAddress
  );

  // 4. Financial, Load & Cargo
  const loadno = cleanText(normalized?.loadno || gptData.loadno || gptData.load_number);
  const customerorderno = cleanText(
    normalized?.customerorderno ||
      gptData.customerorderno ||
      gptData.customer_order_no ||
      gptData.po_number
  );
  const extractAmountFromRawText = (text) => {
    const src = String(text || "");
    if (!src) return "";
    const m = src.match(/\b(?:total\s*(?:charges|freight|rate|amount)?|agreed\s*rate|flat\s*rate|linehaul|rate)\s*[:-]?\s*(?:CAD|USD|CA\$|US\$|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
    return m ? normalizeAmountString(m[1]) : "";
  };
  const rate =
    normalizeAmountString(
      normalized?.financials?.rate ??
        gptData.rate ??
        gptData.freight_rate ??
        gptData.linehaul ??
        gptData.flat_rate ??
        gptData.agreed_rate ??
        gptData.total_rate
    ) || "";
  const grossAmount =
    normalizeAmountString(
      normalized?.financials?.gross_amount ??
        gptData.gross_amount ??
        gptData.total_amount ??
        gptData.total_charges ??
        gptData.total ??
        gptData.amount
    ) ||
    rate ||
    extractAmountFromRawText(rawText);
  const effectiveRate = rate || grossAmount;
  const currency = normalizeCurrencyCode(
    normalized?.financials?.currency ?? gptData.currency,
    rawText
  );
  const commodity = cleanText(normalized?.cargo?.commodity ?? gptData.commodity);
  const weight = normalizeAmountString(normalized?.cargo?.weight ?? gptData.weight) || cleanText(gptData.weight);
  const unit = normalizeWeightUnit(normalized?.cargo?.unit ?? gptData.unit);
  const pkg = cleanText(normalized?.cargo?.package ?? gptData.package);
  const trailerText = cleanText(normalized?.cargo?.trailortype ?? gptData.trailortype);

  const matchedTrailer = trailerText
    ? (referenceData.trailors || []).find((t) =>
        String(t.trailortype || "")
          .toLowerCase()
          .includes(trailerText.toLowerCase())
      )
    : null;

  // 5. Build next formData respecting manual edits
  const updated = { ...currentFormData };
  const setIfAllowed = (field, val) => {
    if (manualFields.has(field)) return;
    if (preserveExistingManual && cleanText(updated[field]) !== "") return;
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      updated[field] = String(val);
    }
  };

  if (!manualFields.has("company") && !cleanText(updated.company) && tenantResolution.company) {
    updated.company = tenantResolution.company;
  }
  if (!manualFields.has("account_id") && !cleanText(updated.account_id) && tenantResolution.accountId) {
    updated.account_id = tenantResolution.accountId;
  }

  // Keep Broker and Carrier strictly separated
  if (!manualFields.has("customer_id")) {
    if (isUniqueHighBrokerMatch) {
      updated.customer_id = String(brokerCandidates[0].id);
    } else if (!cleanText(updated.customer_id)) {
      updated.customer_id = "";
    }
  }
  setIfAllowed("broker_name", brokerName);
  setIfAllowed("broker_contact", brokerInfo.contact);
  setIfAllowed("broker_address", brokerInfo.address);
  setIfAllowed("broker_phone", brokerInfo.phone);
  setIfAllowed("broker_email", brokerInfo.email);
  setIfAllowed("broker_mc_number", brokerInfo.mcNumber);
  setIfAllowed("broker_usdot_number", brokerInfo.usdotNumber);
  setIfAllowed("carrier_mc_number", carrierInfo.mcNumber);
  setIfAllowed("carrier_usdot_number", carrierInfo.usdotNumber);
  const billing = normalized?.billing || gptData.billing || {};
  setIfAllowed("invoice_email", Array.isArray(billing.emails) ? billing.emails.join(", ") : billing.email);
  setIfAllowed("bill_to_name", billing.name);
  setIfAllowed("bill_to_address", billing.address);
  setIfAllowed("invoice_instructions", billing.invoice_instructions);
  const customsBrokers = normalized?.customs_brokers || gptData.customs_brokers;
  if (Array.isArray(customsBrokers) && customsBrokers.length) setIfAllowed("customs_brokers", JSON.stringify(customsBrokers));

  const distinctCustomerName =
    customerName && normalizeEntityName(customerName) !== normalizeEntityName(brokerName)
      ? customerName
      : "";
  setIfAllowed("customer_name", distinctCustomerName);

  if (!manualFields.has("carrier_name") && carrierName) {
    updated.carrier_name = matchedCarrier ? matchedCarrier.name : carrierName;
  }
  if (!manualFields.has("carrier") && (matchedCarrier || carrierName)) {
    updated.carrier = matchedCarrier ? matchedCarrier.name : carrierName;
  }
  if (!manualFields.has("carriers") && matchedCarrier) {
    updated.carriers = String(matchedCarrier.id);
  }

  // Pickup & Delivery resolution
  if (!manualFields.has("pickup_from")) {
    if (matchedPickupLocation) {
      updated.pickup_from = String(matchedPickupLocation.id);
      updated.pickup_location_name = matchedPickupLocation.name || pickupFacility;
    } else if (pickupFacility || pickupAddress) {
      updated.pickup_from = "";
      updated.pickup_location_name = pickupFacility || pickupAddress;
    }
  }
  setIfAllowed("pickup_address", pickupAddress || matchedPickupLocation?.address1);
  setIfAllowed("pickupdate", pickupDate);
  setIfAllowed("pickuptime", pickupTime);
  setIfAllowed("pickup_refno", pickupRefno);
  setIfAllowed("pickup_desc", pickupDesc);

  if (!manualFields.has("delivery")) {
    if (matchedDeliveryLocation) {
      updated.delivery = String(matchedDeliveryLocation.id);
      updated.delivery_location_name = matchedDeliveryLocation.name || deliveryFacility;
    } else if (deliveryFacility || deliveryAddress) {
      updated.delivery = "";
      updated.delivery_location_name = deliveryFacility || deliveryAddress;
    }
  }
  setIfAllowed("delivery_address", deliveryAddress || matchedDeliveryLocation?.address1);
  setIfAllowed("deliverydate", deliveryDate);
  setIfAllowed("deliverytime", deliveryTime);
  setIfAllowed("delivery_refno", deliveryRefno);
  setIfAllowed("delivery_desc", deliveryDesc);

  const normalizedApptFlag = cleanText(
    normalized?.dappointment || gptData.dappointment || gptData.appt
  ).toUpperCase();
  const hasAppointment =
    normalizedApptFlag === "YES" ||
    normalizedApptFlag === "Y" ||
    Boolean(pickupTime || deliveryTime) ||
    (/\b(appt|appointment)\b/i.test(rawText) && normalizedApptFlag !== "NO");
  if (!manualFields.has("dappointment")) {
    updated.dappointment = hasAppointment ? "YES" : cleanText(updated.dappointment) || "NO";
  }
  if (!manualFields.has("appt")) {
    updated.appt = hasAppointment ? "YES" : cleanText(updated.appt) || "NO";
  }

  // Load, PO, Financials, Equipment
  if (loadno && !manualFields.has("loadno")) {
    updated.loadno = loadno;
  }
  if (customerorderno && !manualFields.has("customerorderno")) {
    updated.customerorderno = customerorderno;
  }
  setIfAllowed("rate", effectiveRate);
  setIfAllowed("gross_amount", grossAmount || effectiveRate);
  if (!manualFields.has("net_amount") && (grossAmount || effectiveRate)) {
    updated.net_amount = grossAmount || effectiveRate;
  }
  if (currency && !manualFields.has("currency")) {
    updated.currency = currency;
  }
  if (matchedTrailer && !manualFields.has("trailortype")) {
    updated.trailortype = matchedTrailer.trailortype || String(matchedTrailer.id);
  } else if (trailerText && !manualFields.has("trailortype")) {
    updated.trailortype = trailerText;
  }
  if (commodity && !manualFields.has("commodity")) {
    updated.commodity = [commodity];
  }
  if (weight && !manualFields.has("weight")) {
    updated.weight = [weight];
  }
  if (unit && !manualFields.has("unit")) {
    updated.unit = [unit];
  }
  if (pkg && !manualFields.has("package")) {
    updated.package = [pkg];
  }

  // Update shipments
  let nextShipments = currentShipments;
  if ((commodity || weight || unit || pkg || trailerText) && !manualFields.has("shipments")) {
    const base = Array.isArray(currentShipments) && currentShipments.length > 0
      ? currentShipments
      : [{ commodity: [""], weight: [""], unit: [""], package: [""], trailortype: "" }];
    nextShipments = base.map((s, idx) =>
      idx === 0
        ? {
            ...s,
            commodity: commodity ? [commodity] : s.commodity,
            weight: weight ? [weight] : s.weight,
            unit: unit ? [unit] : s.unit,
            package: pkg ? [pkg] : s.package,
            trailortype: trailerText || s.trailortype,
          }
        : s
    );
  }

  const nextStops = manualFields.has("stops") ? null : mappedStops;

  const verification = {
    company: updated.company ? "Verified" : "Needs Selection",
    broker: isUniqueHighBrokerMatch
      ? "Matched"
      : brokerCandidates.length > 1
      ? "Multiple Matches / Confirm"
      : brokerCandidates.length === 1
      ? "Match Requires Confirmation"
      : brokerName
      ? brokerInfo.needsVerification
        ? "Needs Verification"
        : "New Broker (Created on Save)"
      : "Missing",
    carrier: matchedCarrier
      ? "Matched"
      : carrierName
      ? carrierInfo.needsVerification
        ? "Needs Verification"
        : "PDF Extracted (Unregistered)"
      : "Missing",
    pickup: matchedPickupLocation
      ? "Matched"
      : pickupFacility && pickupAddress
      ? "New Location (Created on Save)"
      : "Needs Verification",
    delivery: matchedDeliveryLocation
      ? "Matched"
      : deliveryFacility && deliveryAddress
      ? "New Location (Created on Save)"
      : "Needs Verification",
    financials: effectiveRate && currency ? "PDF Extracted" : "Needs Verification",
    appointment: hasAppointment ? "YES" : "Not detected",
    roleSwapped,
  };

  return {
    formData: updated,
    stops: nextStops,
    shipments: nextShipments,
    brokerInfo,
    carrierInfo,
    brokerCandidates,
    selectedBrokerId: isUniqueHighBrokerMatch ? String(brokerCandidates[0].id) : "",
    carrierCandidates,
    tenantResolution,
    verification,
    hasExtractedCurrency: Boolean(currency),
  };
};

/**
 * Validates Save Trip readiness with exact per-field diagnostics.
 */
export const validateTripForSave = (formData = {}) => {
  const missingFields = [];
  const fieldErrors = {};

  if (!cleanText(formData.company)) {
    missingFields.push("IFM Company");
    fieldErrors.company = "IFM Company is required.";
  }

  const hasBrokerOrCustomer =
    Boolean(cleanText(formData.customer_id)) ||
    Boolean(cleanText(formData.broker_name)) ||
    Boolean(cleanText(formData.customer_name));
  if (!hasBrokerOrCustomer) {
    missingFields.push("Broker / Customer");
    fieldErrors.customer_id = "Select an IFM Broker/Customer or confirm an extracted Broker name.";
  }

  const hasPickupFacility =
    Boolean(cleanText(formData.pickup_from)) || Boolean(cleanText(formData.pickup_location_name));
  if (!hasPickupFacility) {
    missingFields.push("Pickup Facility");
    fieldErrors.pickup_from = "Pickup facility/location is required.";
  }
  if (!cleanText(formData.pickup_address)) {
    missingFields.push("Pickup Address");
    fieldErrors.pickup_address = "Pickup address is required.";
  }

  const hasDeliveryFacility =
    Boolean(cleanText(formData.delivery)) || Boolean(cleanText(formData.delivery_location_name));
  if (!hasDeliveryFacility) {
    missingFields.push("Delivery Facility");
    fieldErrors.delivery = "Delivery facility/location is required.";
  }
  if (!cleanText(formData.delivery_address)) {
    missingFields.push("Delivery Address");
    fieldErrors.delivery_address = "Delivery address is required.";
  }

  const valid = missingFields.length === 0;
  const summaryMessage = valid
    ? ""
    : `Missing required fields: ${missingFields.join(", ")}.`;

  return {
    valid,
    missingFields,
    fieldErrors,
    summaryMessage,
  };
};
