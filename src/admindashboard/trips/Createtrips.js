/* eslint-disable jsx-a11y/no-redundant-roles */
import axios from "axios";
import { Alert } from "../../design-system/components";
import "../../design-system/forms.css";
import EntryFormGuide from "../EntryFormGuide";
import React, { useEffect, useRef, useState } from "react";
import Distancepopup from "../Distancepopup";
import TripProfitabilityCalculator from "./TripProfitabilityCalculator";
import TripSaveSummary from "./TripSaveSummary";
import TripWeatherPanel from "./TripWeatherPanel";
import './trip-save-review.css';
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { getOcrErrorMessage, getOcrResponseErrorMessage } from "../../services/ocrErrors";
import OcrDocumentIntake from "../../components/OcrDocumentIntake";
import ShipmentDocuments from '../order/ShipmentDocuments';
import OcrExtractionReview, { flattenOcrFields } from "../../components/OcrExtractionReview";
import {
  getCustomerDisplayName,
  mapOcrResponseToTripState,
  resolveAuthenticatedCompany,
  validateTripForSave,
} from "../../services/ocrTripMapper";

const getCustomerName = (customer) => getCustomerDisplayName(customer);

const Createtrips = () => {
  const navigate = useNavigate();
  const [, setOcrRaw] = useState(null);
  const [ocrFile, setOcrFile] = useState(null); // OCR State
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrScanError, setOcrScanError] = useState("");
  const [ocrResult, setOcrResult] = useState(null);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [isEditingOcr, setIsEditingOcr] = useState(false);
  const [ocrBrokerCandidates, setOcrBrokerCandidates] = useState([]);
  const [selectedOcrBrokerId, setSelectedOcrBrokerId] = useState("");
  const [savedRecordId, setSavedRecordId] = useState("");
  const [manualFields, setManualFields] = useState(() => new Set());
  const ocrBaselineRef = useRef(null);
  const reviewHeadingRef = useRef(null);
  const [ocrCustomerNotice, setOcrCustomerNotice] = useState("");
  const [ocrBrokerInfo, setOcrBrokerInfo] = useState(null);
  const [ocrCarrierInfo, setOcrCarrierInfo] = useState(null);
  const [ocrVerification, setOcrVerification] = useState({});
  const [ocrHasCurrency, setOcrHasCurrency] = useState(false);
  const [pendingCompanyMatch, setPendingCompanyMatch] = useState(null);
  const submittingRef = useRef(false);
  const [routeCalcMetrics, setRouteCalcMetrics] = useState({ distanceMiles: "", tolls: "0", source: "" });
  const estimateSnapshotRef = useRef(null);

  const handleOcrFileSelected = (file) => {
    if ((manualFields.size > 0 || isEditingOcr) && !window.confirm("Replace the source document? Your manual edits will be retained where possible.")) {
      return false;
    }
    if (ocrResult && ocrBaselineRef.current) {
      const baseline = ocrBaselineRef.current;
      setFormData((previous) => {
        const restored = { ...baseline.formData };
        manualFields.forEach((field) => { restored[field] = previous[field]; });
        return restored;
      });
      setStops(manualFields.has("stops") ? stops : baseline.stops);
      setShipments(manualFields.has("shipments") ? shipments : baseline.shipments);
      ocrBaselineRef.current = null;
    }
    setOcrFile(file);
    setOcrResult(null);
    setOcrScanError("");
    setOcrBrokerInfo(null);
    setOcrCarrierInfo(null);
    setOcrVerification({});
    setOcrHasCurrency(false);
    setOcrBrokerCandidates([]);
    setSelectedOcrBrokerId("");
    setPendingCompanyMatch(null);
    return true;
  };

  const handleOcrFileRemoved = () => {
    if (manualFields.size > 0 && !window.confirm("Remove the source document? Your manual edits will be retained.")) return;
    if (ocrResult && ocrBaselineRef.current) {
      const baseline = ocrBaselineRef.current;
      setFormData((previous) => {
        const restored = { ...baseline.formData };
        manualFields.forEach((field) => { restored[field] = previous[field]; });
        return restored;
      });
      setStops(manualFields.has("stops") ? stops : baseline.stops);
      setShipments(manualFields.has("shipments") ? shipments : baseline.shipments);
      ocrBaselineRef.current = null;
    }
    setOcrFile(null);
    setOcrResult(null);
    setOcrScanError("");
    setOcrBrokerInfo(null);
    setOcrCarrierInfo(null);
    setOcrVerification({});
    setOcrHasCurrency(false);
    setOcrBrokerCandidates([]);
    setSelectedOcrBrokerId("");
    setPendingCompanyMatch(null);
  };

  const handleOcrUpload = async () => {
    if (!ocrFile) {
      setOcrScanError("Choose a document before scanning.");
      return;
    }
    
    setOcrScanError("");
    setIsOcrLoading(true);
    if (!ocrBaselineRef.current) ocrBaselineRef.current = { formData, stops, shipments };
    
    const ocrData = new FormData();
    ocrData.append("file", ocrFile);
    ocrData.append("module_type", "trip");
    const structuredPrompt = `Extract only information explicitly printed on this freight rate confirmation into strict JSON with the following keys. Use "" for any field not explicitly visible—NEVER guess, assume, or copy carrier contact/MC into broker fields:
{
  "loadno": "Load, confirmation, or trip reference number",
  "broker_name": "Freight broker / rate confirmation issuer / bill-to company name",
  "broker_contact": "Broker contact person name ONLY if explicitly shown under the broker section",
  "broker_address": "Broker mailing or billing address ONLY if explicitly shown",
  "broker_phone": "Broker phone number ONLY if explicitly shown under the broker section",
  "broker_email": "Broker email address ONLY if explicitly shown under the broker section",
  "broker_mc_number": "Broker MC number ONLY if explicitly labeled for the broker",
  "carrier_name": "Hauling carrier / trucking company name (e.g. under Carrier, Prepared For, To)",
  "carrier_contact": "Carrier contact person name if shown",
  "carrier_address": "Carrier mailing address if shown",
  "carrier_phone": "Carrier phone number if shown",
  "carrier_email": "Carrier email address if shown",
  "carrier_mc_number": "Carrier MC/DOT number if shown",
  "customer_name": "End customer name ONLY if distinct from broker and carrier",
  "customerorderno": "Customer purchase order or PO number if shown",
  "salesman": "Salesperson name only if explicitly shown",
  "pickup_from": "Pickup / shipper facility or company name",
  "pickup_address": "Full pickup / shipper street address, city, state/province, postal/zip",
  "delivery": "Delivery / consignee facility or company name",
  "delivery_address": "Full delivery / consignee street address, city, state/province, postal/zip",
  "stops": [{ "stoptype": "Pickup or Delivery", "name": "Facility or company name", "address": "Full stop address", "date": "YYYY-MM-DD", "time": "Stop time if shown", "timezone": "Timezone if shown", "appointment_window": "Appointment window if shown", "contact_name": "Stop contact if shown", "contact_phone": "Stop phone if shown", "reference": "Stop reference if shown", "instructions": "Stop instructions if shown" }],
  "pickupdate": "Pickup date in YYYY-MM-DD format",
  "pickuptime": "Pickup appointment time in 24-hour HH:MM format (e.g. 08:30 or 14:00)",
  "deliverydate": "Delivery date in YYYY-MM-DD format",
  "deliverytime": "Delivery appointment time in 24-hour HH:MM format (e.g. 09:00 or 16:30)",
  "dappointment": "YES if an appointment is required or pickup/delivery times are printed, else NO",
  "rate": "Rate or linehaul amount as a pure number (e.g. 400.00)",
  "currency": "Currency explicitly shown for the rate or total (CAD or USD)",
  "gross_amount": "Total gross amount as a pure number (e.g. 400.00)",
  "accessorials": "Accessorial charges if itemized",
  "payment_terms": "Payment terms if shown",
  "seal_numbers": "Seal numbers if shown",
  "temperature": "Temperature requirements if shown",
  "trailortype": "Trailer / equipment type if mentioned",
  "commodity": "Commodity description",
  "weight": "Weight as a pure number",
  "unit": "Weight unit (LBS/KGS)"
}
Return ONLY valid JSON and do not include markdown formatting or extra text.`;
    ocrData.append("prompt", structuredPrompt);

    try {
      const response = await axios.post(
        `${BASE_URL}OCRController/simple_openai_process`,
        ocrData,
        { withCredentials: true }
      );

      if (response.data?.success || response.data?.status === true) {
        setOcrRaw(response.data.data);
        setOcrResult(response.data);
        setShowManualEntry(false);
        setIsEditingOcr(false);
        applyOCRToAllFields(response.data);
      } else {
        setOcrScanError(getOcrResponseErrorMessage(response));
      }
    } catch (err) {
      console.error("Trip OCR request failed:", err.response?.status || err.message);
      setOcrScanError(getOcrErrorMessage(err, "Error processing OCR file"));
    } finally {
      setIsOcrLoading(false);
    }
  };

  const [shipments, setShipments] = useState([
    {
      commodity: [""],
      weight: [""],
      unit: [""],
      package: [""],
      trailortype: "",
      manifest: "",
      hazmat: "",
      addlcharge: "",
      appt: "",
      pip: "",
      ctpat: "",
    },
  ]);

  const [showShipmentsPopup, setShowShipmentsPopup] = useState(false);
  const [activeShipmentIndex, setActiveShipmentIndex] = useState(0);
  const [data, setdata] = useState([]);
  const [paperworkList, setPaperworkList] = useState([]);
  const [, seterror] = useState([]);
  let userdata = JSON.parse(localStorage.getItem("logindetail"));
  const [stops, setStops] = useState([]);
  const [draggedIndex, setDraggedIndex] = useState(null);

  // Add new shipment
  const addNewShipment = () => {
    setManualFields((previous) => new Set(previous).add("shipments"));
    setShipments((prev) => [
      ...prev,
      {
        commodity: [""],
        weight: [""],
        unit: [""],
        package: [""],
        trailortype: "",
        manifest: "",
        hazmat: "",
        addlcharge: "",
        appt: "",
        pip: "",
        ctpat: "",
      },
    ]);
  };

  // Remove shipment
  const removeShipment = (index) => {
    if (shipments.length > 1) {
      setManualFields((previous) => new Set(previous).add("shipments"));
      setShipments((prev) => prev.filter((_, i) => i !== index));
      if (activeShipmentIndex >= index) {
        setActiveShipmentIndex((prev) => Math.max(0, prev - 1));
      }
    }
  };

  // Update shipment data

  // Handle array fields in shipments (commodity, weight, etc.)
  const handleShipmentArrayChange = (index, field, arrayIndex, value) => {
    setManualFields((previous) => new Set(previous).add("shipments"));
    setShipments((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index] };
      updated[index][field] = [...(prev[index][field] || [])];
      updated[index][field][arrayIndex] = value;
      return updated;
    });
  };

  // Add row to specific shipment
  const handleAddRowToShipment = (shipmentIndex) => {
    setManualFields((previous) => new Set(previous).add("shipments"));
    setShipments((prev) => {
      const updated = [...prev];
      updated[shipmentIndex] = { ...updated[shipmentIndex] };
      updated[shipmentIndex].commodity = [...updated[shipmentIndex].commodity];
      updated[shipmentIndex].weight = [...updated[shipmentIndex].weight];
      updated[shipmentIndex].unit = [...updated[shipmentIndex].unit];
      updated[shipmentIndex].package = [...updated[shipmentIndex].package];
      const currentRows = updated[shipmentIndex].commodity.length;

      updated[shipmentIndex].commodity[currentRows] = "";
      updated[shipmentIndex].weight[currentRows] = "";
      updated[shipmentIndex].unit[currentRows] = "";
      updated[shipmentIndex].package[currentRows] = "";

      return updated;
    });
  };

  // Remove row from specific shipment
  const handleRemoveRowFromShipment = (shipmentIndex, rowIndex) => {
    setManualFields((previous) => new Set(previous).add("shipments"));
    setShipments((prev) => {
      const updated = [...prev];
      updated[shipmentIndex] = { ...updated[shipmentIndex] };
      updated[shipmentIndex].commodity = updated[
        shipmentIndex
      ].commodity.filter((_, i) => i !== rowIndex);
      updated[shipmentIndex].weight = updated[shipmentIndex].weight.filter(
        (_, i) => i !== rowIndex
      );
      updated[shipmentIndex].unit = updated[shipmentIndex].unit.filter(
        (_, i) => i !== rowIndex
      );
      updated[shipmentIndex].package = updated[shipmentIndex].package.filter(
        (_, i) => i !== rowIndex
      );
      return updated;
    });
  };
  // Drag and Drop handlers
  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index);
    e.currentTarget.style.opacity = "0.5";
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, index) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== index) {
      const updatedStops = [...stops];
      const [movedItem] = updatedStops.splice(draggedIndex, 1);
      updatedStops.splice(index, 0, movedItem);
      setStops(updatedStops);
    }
    setDraggedIndex(null);
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = "1";
    setDraggedIndex(null);
  };
  const addStop = () => {
    const newStop = {
      stoptype: "Delivery", // Default value
      name: "",
      location: "",
      date: "",
      time: "",
    };
    setStops([...stops, newStop]);
  };

  const handleStopChange = (index, field, value) => {
    setManualFields((previous) => new Set(previous).add("stops"));
    const updatedStops = [...stops];
    updatedStops[index] = { ...updatedStops[index], [field]: value };
    setStops(updatedStops);
  };
  const [formData, setFormData] = useState({
    mode: "LOG",
    account_id: "",

    company: "",
    customerorderno: "",
    shipmenttype: "",
    commission: "",
    customer_id: "",
    broker_name: "",
    broker_contact: "",
    broker_address: "",
    broker_phone: "",
    broker_email: "",
    broker_mc_number: "",
    customer_name: "",
    carrier_name: "",
    carrier: "",
    carriers: "",

    loadtype: "",
    frieghton: "",
    salesman: "",
    scaleticketno: "",

    pickup_from: "",
    pickup_location_name: "",
    pickup_address: "",
    pickupdate: "",
    pickuptime: "",
    pickup_refno: "",
    pickup_desc: "",

    delivery: "",
    delivery_location_name: "",
    delivery_address: "",
    deliverydate: "",
    deliverytime: "",
    delivery_refno: "",
    dappointment: "NO", // ✅ ADD default
    delivery_desc: "",

    lat: "",
    lng: "",
    source_lat: "",
    source_lng: "",

    commodity: [""],
    weight: [""],
    unit: [""], // ✅ REQUIRED
    package: [""],

    trailortype: "",
    manifest: "NO",
    hazmat: "NO",
    addlcharge: "0",
    appt: "NO",
    pip: "NO",
    ctpat: "NO",
    custom_paper: "",

    loadno: "",

    rate: "",
    ratevalue: "",
    currency: "CAD",
    gross_amount: "",
    hst: "",
    hstamount: "",
    cst: "",
    cstamount: "",
    net_amount: "",
  });

  const [, setmessage] = useState();
  const [popup, setpopup] = useState(false);
  const tripSaveDialogRef = useRef(null);
  useEffect(() => {
    if (!popup) return undefined;
    const dialog = tripSaveDialogRef.current, previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog?.focus();
    const handleKey = event => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); setpopup(false); return; }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]')].filter(node => node.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) { event.preventDefault(); first.focus(); }
    };
    dialog?.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = previousOverflow; dialog?.removeEventListener('keydown', handleKey); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [popup]);
  const [saveError, setSaveError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [popup1, setpopup1] = useState(false);

  const normalizeShipments = () => {
    return shipments.map((s) => ({
      commodity: s.commodity,
      weight: s.weight,
      unit: s.unit,
      package: s.package,

      trailortype: s.trailortype || formData.trailortype || "",
      manifest: s.manifest || "NO",
      hazmat: s.hazmat || "NO",
      addlcharge: s.addlcharge || "0",
      appt: s.appt || "NO",
      pip: s.pip || "NO",
      ctpat: s.ctpat || "NO",
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setManualFields((previous) => new Set(previous).add(name));

    if (name === "delivery") {
      const selectedLocation = (data.locations || []).find((item) => String(item.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        delivery_location_name: selectedLocation ? selectedLocation.name : (value ? prev.delivery_location_name : ""),
        delivery_address: selectedLocation ? selectedLocation.address1 : (value ? prev.delivery_address : ""),
      }));
    } else if (name === "pickup_from") {
      const selectedLocation = (data.locations || []).find((item) => String(item.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        pickup_location_name: selectedLocation ? selectedLocation.name : (value ? prev.pickup_location_name : ""),
        pickup_address: selectedLocation ? selectedLocation.address1 : (value ? prev.pickup_address : ""),
      }));
    } else if (name === "carriers") {
      const selectedCarrier = (data.carriers || []).find((item) => String(item.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        carriers: value,
        carrier: selectedCarrier ? selectedCarrier.name : prev.carrier,
        carrier_name: selectedCarrier ? selectedCarrier.name : prev.carrier_name,
      }));
    } else if (name === "carrier_name") {
      setFormData((prev) => ({
        ...prev,
        carrier_name: value,
        carrier: value,
      }));
    } else if (name === "customer_id") {
      const selectedCustomer = (data.customers || []).find((item) => String(item.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        customer_id: value,
        broker_name: selectedCustomer ? getCustomerDisplayName(selectedCustomer) : prev.broker_name,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
    // Perform calculations if relevant fields change
    if (["gross_amount", "hst", "cst", "rate", "ratevalue"].includes(name)) {
      calculateAmounts(name, value);
    }
  };


  const applyOCRToAllFields = (ocrResponse) => {
    if (!ocrResponse) return;

    const mapped = mapOcrResponseToTripState({
      ocrResponse,
      referenceData: data,
      currentFormData: formData,
      currentShipments: shipments,
      manualFields,
      preserveExistingManual: showManualEntry,
    });

    const visibleBrokerOcrFields = Object.fromEntries(
      Object.entries(mapped.brokerInfo || {})
        .filter(([key, value]) => key !== "needsVerification" && value !== null && value !== undefined && String(value).trim() !== "")
        .map(([key, value]) => [key, String(value).trim()])
    );
    setOcrBrokerInfo(Object.keys(visibleBrokerOcrFields).length ? visibleBrokerOcrFields : null);

    const visibleCarrierOcrFields = Object.fromEntries(
      Object.entries(mapped.carrierInfo || {})
        .filter(([key, value]) => key !== "needsVerification" && value !== null && value !== undefined && String(value).trim() !== "")
        .map(([key, value]) => [key, String(value).trim()])
    );
    setOcrCarrierInfo(Object.keys(visibleCarrierOcrFields).length ? visibleCarrierOcrFields : null);

    setOcrBrokerCandidates(mapped.brokerCandidates);
    setSelectedOcrBrokerId(mapped.selectedBrokerId);
    setOcrVerification(mapped.verification);
    setOcrHasCurrency(mapped.hasExtractedCurrency);
    setPendingCompanyMatch(null);

    const notes = [];
    if (!mapped.formData.company) {
      notes.push("Select your authenticated IFM Company before saving.");
    }
    if (mapped.verification.roleSwapped) {
      notes.push("Broker and Carrier roles were verified using document labels.");
    }
    if (mapped.brokerInfo?.name && mapped.brokerCandidates.length === 0) {
      notes.push(`Broker "${mapped.brokerInfo.name}" is not in IFM records yet and will be saved or can be linked manually.`);
    }
    setOcrCustomerNotice(notes.join(" "));

    if (Array.isArray(mapped.stops) && mapped.stops.length > 0 && !manualFields.has("stops") && (!showManualEntry || stops.length === 0)) {
      setStops(mapped.stops);
    }

    setFormData((prev) => {
      const mappedValues = Object.fromEntries(
        Object.entries(mapped.formData || {}).map(([key, value]) => [key, value ?? prev[key] ?? ""])
      );
      const merged = { ...prev, ...mappedValues };
      manualFields.forEach((field) => {
        merged[field] = prev[field];
      });
      return merged;
    });

    if (mapped.shipments && !manualFields.has("shipments")) {
      setShipments(mapped.shipments);
    }

    const mappedFieldCount = [
      mapped.formData.loadno,
      mapped.formData.broker_name,
      mapped.formData.carrier_name,
      mapped.formData.pickup_location_name || mapped.formData.pickup_from,
      mapped.formData.pickup_address,
      mapped.formData.delivery_location_name || mapped.formData.delivery,
      mapped.formData.delivery_address,
      mapped.formData.rate,
    ].filter((val) => String(val || "").trim() !== "").length;

    if (mappedFieldCount > 0) {
      toast.success(`OCR processed successfully. Extracted ${mappedFieldCount} key details for review.`, {
        toastId: "trip-ocr-status",
      });
    } else {
      toast.warning("OCR processed, but no matching fields were detected. Review and enter manually.", {
        toastId: "trip-ocr-status",
      });
    }
  };

  const confirmOcrCompany = () => {
    if (!pendingCompanyMatch) return;
    const selected = pendingCompanyMatch.candidates.find(
      (candidate) => String(candidate.company.id) === pendingCompanyMatch.selectedId
    );
    if (!selected) return;
    setManualFields((previous) => new Set(previous).add("company"));
    setFormData((prev) => ({
      ...prev,
      company: selected.company.company_name,
      account_id: selected.company.account_id ? String(selected.company.account_id) : prev.account_id,
    }));
    setPendingCompanyMatch(null);
    setOcrCustomerNotice((prev) => prev.replace(/Company “[^”]+” was read but no similar company was found\. Select the correct company manually\.?\s*/g, ""));
    toast.success(`Company confirmed: ${selected.company.company_name}`);
  };

  const confirmOcrBroker = () => {
    if (!selectedOcrBrokerId) return;
    const selectedCustomer = (data.customers || []).find(
      (item) => String(item.id) === String(selectedOcrBrokerId)
    );
    setManualFields((previous) => {
      const next = new Set(previous);
      next.add("customer_id");
      if (selectedCustomer) next.add("broker_name");
      return next;
    });
    setFormData((previous) => ({
      ...previous,
      customer_id: String(selectedOcrBrokerId),
      broker_name: selectedCustomer ? getCustomerDisplayName(selectedCustomer) : previous.broker_name,
    }));
  };

  useEffect(() => {
    if (ocrResult && !isEditingOcr) {
      window.requestAnimationFrame?.(() => reviewHeadingRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
    }
  }, [ocrResult, isEditingOcr]);

  useEffect(() => {
    if ((!ocrResult && !ocrFile && manualFields.size === 0 && !isOcrLoading) || savedRecordId) return undefined;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [ocrResult, ocrFile, manualFields, savedRecordId, isOcrLoading]);


  const calculateAmounts = (name, value) => {
    const rate = parseFloat(name === "rate" ? value : formData.rate) || 0;
    const rateValue =
      parseFloat(name === "ratevalue" ? value : formData.ratevalue) || 0;

    // Calculate gross amount dynamically (treat blank/0 qty as flat rate = rate)
    const gross =
      name === "gross_amount"
        ? (parseFloat(value) || 0)
        : name === "rate" || name === "ratevalue"
        ? (rateValue > 0 ? rate * rateValue : rate)
        : (parseFloat(formData.gross_amount) || rate || 0);

    const hst = parseFloat(name === "hst" ? value : formData.hst) || 0;
    const cst = parseFloat(name === "cst" ? value : formData.cst) || 0;

    // Calculate HST and CST amounts
    const hstAmount = (gross * hst) / 100;
    const cstAmount = (gross * cst) / 100;

    // Calculate Net Amount
    const netAmount = gross + hstAmount + cstAmount;

    // Update formData with calculated values
    setFormData((prev) => ({
      ...prev,
      ...(name === "gross_amount" && !String(prev.rate || "").trim() ? { rate: gross ? gross.toFixed(2) : "" } : {}),
      gross_amount: gross.toFixed(2),
      hstamount: hstAmount.toFixed(2),
      cstamount: cstAmount.toFixed(2),
      net_amount: netAmount.toFixed(2),
    }));
  };
  



  // eslint-disable-next-line react-hooks/exhaustive-deps
   // Correctly placed
  

  useEffect(() => {
    axios
      .get(`${BASE_URL}api/getOrderData`)
      .then((res) => {
        const orderData = res?.data || {};
        const tenant = resolveAuthenticatedCompany(orderData);
        setdata(orderData);
        setFormData((prev) => ({
          ...prev,
          customerorderno: prev.customerorderno || orderData.triprno || "",
          loadno: prev.loadno || orderData.loadno || "",
          company: prev.company || tenant.company || "",
          account_id: prev.account_id || tenant.accountId || "",
        }));
      })
      .catch((error) => seterror(error));

    // Call handleAddRow if needed for initialization
    // handleAddRow(); 
    // Commented out because simply initializing state is safer than calling a state updater in effect without deps
    fetchPaperworks();
  }, []);

  const fetchPaperworks = async () => {
    try {
      const res = await axios.get(`${BASE_URL}api/listCustompapers`);
      const data = res.data;
      if (data.status === "success") setPaperworkList(data.data || []);
    } catch (err) {
      console.error(err);
    }
  };



  const extractApiErrorMessage = (errorOrPayload, fallback) => {
    const dataPayload = errorOrPayload?.response?.data || errorOrPayload || {};
    if (typeof dataPayload.message === "string" && dataPayload.message.trim()) {
      return dataPayload.message.trim();
    }
    if (dataPayload.errors && typeof dataPayload.errors === "object") {
      const messages = Object.values(dataPayload.errors).filter(Boolean);
      if (messages.length > 0) return messages.join(" ");
    }
    return fallback;
  };

  const submitTripRecord = async ({ assignAfterSave }) => {
    if (submittingRef.current || isSubmitting) return;
    if (assignAfterSave && savedRecordId) {
      navigate(`/trips/assign/${savedRecordId}`);
      return;
    }
    if (!assignAfterSave && ocrResult && savedRecordId) return;

    const tenantFallback = resolveAuthenticatedCompany(data || {});
    const canonicalForm = {
      ...formData,
      company: formData.company || tenantFallback.company || "",
      account_id: formData.account_id || tenantFallback.accountId || "",
    };

    const validation = validateTripForSave(canonicalForm);
    if (!validation.valid) {
      setSaveError(validation.summaryMessage);
      toast.error(validation.summaryMessage, {
        toastId: "trip-save-error",
        position: "top-right",
        autoClose: 4000,
        theme: "colored",
      });
      return;
    }

    submittingRef.current = true;
    setSaveError("");
    setIsSubmitting(true);

    const form = new FormData();
    Object.keys(canonicalForm).forEach((key) => {
      const value = canonicalForm[key];
      if (Array.isArray(value)) {
        value.forEach((item) => {
          form.append(`${key}[]`, item ?? "");
        });
      } else {
        form.append(key, value ?? "");
      }
    });

    form.append("userid", userdata?.id || "");
    form.append("mode", "LOG");
    form.append("client_request_id", `trip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    form.append("Location12", JSON.stringify(stops));
    form.append("shipments", JSON.stringify(normalizeShipments()));

    try {
      const response = await axios.post(`${BASE_URL}api/create`, form);
      const payload = response?.data || {};
      if (payload.status !== true || !payload.id) {
        const apiError = extractApiErrorMessage(
          payload,
          assignAfterSave
            ? "The trip could not be saved or assigned. Review required fields before retrying."
            : "The trip could not be saved. Review required fields before retrying."
        );
        setSaveError(apiError);
        toast.error(apiError, {
          toastId: "trip-save-error",
          position: "top-right",
          autoClose: 4000,
          theme: "colored",
        });
        return;
      }

      const resolvedCustId = payload.customer_id;
      const resolvedPickupId = payload.pickup_id ?? payload.pickup_from;
      const resolvedDeliveryId = payload.delivery_id ?? payload.delivery;
      setFormData((prev) => ({
        ...prev,
        company: canonicalForm.company,
        account_id: payload.account_id ? String(payload.account_id) : canonicalForm.account_id,
        customer_id: resolvedCustId ? String(resolvedCustId) : prev.customer_id,
        pickup_from: resolvedPickupId ? String(resolvedPickupId) : prev.pickup_from,
        delivery: resolvedDeliveryId ? String(resolvedDeliveryId) : prev.delivery,
      }));
      setmessage(payload.message);
      setSavedRecordId(payload.id);
      if (estimateSnapshotRef.current?.inputs) {
        axios
          .post(
            `${BASE_URL}api/dispatch/trip-estimate`,
            {
              save: true,
              tms_trip_id: String(payload.tmsTriptId || payload.trip_id || payload.id),
              order_id: payload.order_id || payload.id,
              inputs: estimateSnapshotRef.current.inputs,
              distance_source: routeCalcMetrics.source || "Trip Creation Calculator",
            },
            { withCredentials: true }
          )
          .catch(() => {});
      }
      setpopup(false);
      toast.success(payload.message || "Successfully created", {
        toastId: "trip-save-success",
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      if (assignAfterSave) {
        navigate(`/trips/assign/${payload.id}`);
      } else if (!ocrResult) {
        navigate(-1);
      }
    } catch (error) {
      const fallbackMsg = assignAfterSave
        ? "The trip could not be saved or assigned. Your entries are preserved. Check your connection before retrying."
        : "The trip could not be saved. Your entries are preserved. Check your connection before retrying.";
      const apiError = extractApiErrorMessage(error, fallbackMsg);
      setSaveError(apiError);
      toast.error(apiError, {
        toastId: "trip-save-error",
        position: "top-right",
        autoClose: 4000,
        theme: "colored",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleonSubmit = async (e) => {
    e.preventDefault();
    await submitTripRecord({ assignAfterSave: false });
  };

  const handleSaveAndAssign = async (e) => {
    e.preventDefault();
    await submitTripRecord({ assignAfterSave: true });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps


  

  const selectedCompanyRecord = (data.company_data || []).find(
    (company) => company.company_name === formData.company
  );
  const selectedBrokerRecord = (data.customers || []).find(
    (customer) => String(customer.id) === String(formData.customer_id)
  );
  const selectedCarrierRecord = (data.carriers || []).find(
    (carrier) => String(carrier.id) === String(formData.carriers)
  );
  const selectedPickupRecord = (data.locations || []).find(
    (location) => String(location.id) === String(formData.pickup_from)
  );
  const selectedDeliveryRecord = (data.locations || []).find(
    (location) => String(location.id) === String(formData.delivery)
  );
  const selectedTrailerRecord = (data.trailors || []).find(
    (trailer) => String(trailer.id) === String(formData.trailortype)
  );
  const companyDetails = (company) => Object.entries(company || {}).filter(
    ([key, value]) => !["id", "company_name"].includes(key.toLowerCase()) &&
      value !== null && value !== undefined && String(value).trim() !== "" &&
      ["string", "number", "boolean"].includes(typeof value)
  );
  const brokerDetails = (broker) => [
    ["Legal name", broker?.legal],
    ["Contact", broker?.contact || broker?.contact_name || broker?.contactperson || broker?.contact_person],
    ["Address", broker?.address1],
    ["Address line 2", broker?.address2],
    ["Phone", broker?.phone],
    ["Toll free", broker?.tollfree],
    ["Extension", broker?.ext],
    ["Email", broker?.email],
    ["Website", broker?.website],
    ["Pickup email", broker?.pickupmail],
    ["Delivery email", broker?.deliverymail],
    ["MC number", broker?.mc_number || broker?.mc || broker?.mcnumber],
  ].filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "");
  const tripSourceFields = {
    "Trip reference": ["customerorderno"],
    "Load ID": ["loadno"],
    "IFM Company": ["company"],
    Broker: ["broker_name", "customer_id"],
    Carrier: ["carrier_name", "carrier", "carriers"],
    "Pickup facility": ["pickup_location_name", "pickup_from"],
    "Pickup address": ["pickup_address"],
    "Delivery facility": ["delivery_location_name", "delivery"],
    "Delivery address": ["delivery_address"],
    "Shipment type": ["shipmenttype"],
    "Load type": ["loadtype"],
    Salesperson: ["salesman"],
    "Pickup date": ["pickupdate"],
    "Pickup time": ["pickuptime"],
    "Delivery date": ["deliverydate"],
    "Delivery time": ["deliverytime"],
    Appointment: ["dappointment", "appt"],
    Rate: ["rate"],
    Currency: ["currency"],
    "Gross amount": ["gross_amount"],
    HST: ["hst", "hstamount"],
    CST: ["cst", "cstamount"],
    "Net amount": ["net_amount"],
    "Pickup instructions": ["pickup_desc"],
    "Delivery instructions": ["delivery_desc"],
  };
  const resolvedPickupFacility = selectedPickupRecord?.name || formData.pickup_location_name || "";
  const resolvedDeliveryFacility = selectedDeliveryRecord?.name || formData.delivery_location_name || "";
  const resolvedBrokerDisplay = formData.broker_name || getCustomerName(selectedBrokerRecord);
  const resolvedCarrierDisplay = formData.carrier_name || formData.carrier || selectedCarrierRecord?.name || "";
  const resolvedCurrencyDisplay = manualFields.has("currency") || ocrHasCurrency ? formData.currency : "";

  const tripReviewGroups = [
    { title: "Trip Overview", fields: [
      { label: "Trip reference", value: formData.customerorderno || data.triprno },
      { label: "Load ID", value: formData.loadno },
      { label: "IFM Company", value: formData.company },
      { label: "Broker", value: resolvedBrokerDisplay },
      { label: "Carrier", value: resolvedCarrierDisplay },
      { label: "Shipment type", value: formData.shipmenttype },
      { label: "Load type", value: formData.loadtype },
      { label: "Salesperson", value: formData.salesman },
      { label: "Pickup facility", value: resolvedPickupFacility },
      { label: "Pickup address", value: formData.pickup_address },
      { label: "Pickup date", value: formData.pickupdate },
      { label: "Pickup time", value: formData.pickuptime },
      { label: "Delivery facility", value: resolvedDeliveryFacility },
      { label: "Delivery address", value: formData.delivery_address },
      { label: "Delivery date", value: formData.deliverydate },
      { label: "Delivery time", value: formData.deliverytime },
      { label: "Appointment", value: formData.dappointment || formData.appt },
    ] },
    { title: "Cargo & Equipment", fields: [
      { label: "Commodity", value: shipments.flatMap((shipment) => shipment.commodity || []) },
      { label: "Weight", value: shipments.flatMap((shipment) => shipment.weight || []) },
      { label: "Weight unit", value: shipments.flatMap((shipment) => shipment.unit || []) },
      { label: "Quantity / packages", value: shipments.flatMap((shipment) => shipment.package || []) },
      { label: "Equipment type", value: shipments.map((shipment) => shipment.trailortype || formData.trailortype) },
      { label: "Hazmat", value: shipments.map((shipment) => shipment.hazmat).filter(Boolean) },
      { label: "Manifest", value: shipments.map((shipment) => shipment.manifest).filter(Boolean) },
    ] },
    { title: "Rates & Charges", fields: [
      { label: "Rate", value: formData.rate || formData.gross_amount },
      { label: "Currency", value: resolvedCurrencyDisplay },
      { label: "Gross amount", value: formData.gross_amount },
      { label: "HST", value: formData.hstamount },
      { label: "CST", value: formData.cstamount },
      { label: "Net amount", value: formData.net_amount },
    ] },
    { title: "Documents, Notes & Special Instructions", fields: [
      { label: "Pickup instructions", value: formData.pickup_desc },
      { label: "Delivery instructions", value: formData.delivery_desc },
      { label: "Additional charge", value: shipments.map((shipment) => shipment.addlcharge).filter(Boolean) },
      { label: "Hazmat / handling notes", value: formData.frieghton },
    ] },
    { title: "Carrier Trip Assignment", fields: [
      { label: "Carrier", value: resolvedCarrierDisplay },
      { label: "IFM Company", value: formData.company },
      { label: "Driver", value: "" },
      { label: "Truck", value: "" },
      { label: "Trailer assignment", value: "" },
      { label: "Equipment type", value: formData.trailortype },
      { label: "Dispatch status", value: "" },
    ] },
  ].map((group) => ({
    ...group,
    fields: group.fields.map((field) => {
      const isManuallyEdited =
        (tripSourceFields[field.label] || []).some((key) => manualFields.has(key)) ||
        (group.title === "Cargo & Equipment" && manualFields.has("shipments"));
      const isVerifiedRecord =
        (field.label === "IFM Company" && Boolean(selectedCompanyRecord || formData.company)) ||
        (field.label === "Broker" && Boolean(selectedBrokerRecord)) ||
        (field.label === "Carrier" && Boolean(selectedCarrierRecord)) ||
        (field.label === "Pickup facility" && Boolean(selectedPickupRecord)) ||
        (field.label === "Delivery facility" && Boolean(selectedDeliveryRecord)) ||
        (field.label === "Equipment type" && Boolean(selectedTrailerRecord));
      const hasUncertainRole =
        (field.label === "Broker" && ocrVerification.broker === "Needs Verification") ||
        (field.label === "Carrier" && ocrVerification.carrier === "Needs Verification") ||
        (field.label === "Rate" && !String(field.value || "").trim()) ||
        (field.label === "Currency" && !String(field.value || "").trim());

      return {
        ...field,
        source: isManuallyEdited
          ? "Manual"
          : isVerifiedRecord
          ? "IFM Record"
          : ocrResult && String(field.value || "").trim()
          ? hasUncertainRole
            ? "Unverified"
            : "PDF Extracted"
          : ocrResult
          ? "Unverified"
          : "Manual",
        needsReview:
          hasUncertainRole ||
          (["Load ID", "IFM Company", "Broker", "Carrier", "Pickup facility", "Pickup address", "Delivery facility", "Delivery address", "Rate", "Currency"].includes(field.label) &&
            !String(field.value || "").trim()),
      };
    }),
  }));
  const tripReviewStops = stops.map((stop) => ({
    type: stop.stoptype,
    name: stop.name,
    address: stop.address,
    location: stop.location,
    date: stop.date || stop.stop_date,
    time: stop.time || stop.stop_time,
    timezone: stop.timezone,
    appointmentWindow: stop.appointmentWindow,
    contactName: stop.contactName,
    contactPhone: stop.contactPhone,
    reference: stop.reference || stop.refno,
    instructions: stop.instructions || stop.notes,
    source: manualFields.has("stops") ? "Manual" : stop.name && stop.address ? "PDF Extracted" : "Unverified",
    needsReview: !stop.address || !stop.name || stop.stoptype === "Type not identified",
  }));

  return (
    <div className="content-wrapper trip-create-page iso-ui iso-form-workspace iso-entry-page" data-iso-theme="light">
      <section className="content-header">
        <h1>Create trip <small>Enter shipment and route details</small></h1>
        <ol className="breadcrumb">
          <li>
            <Link to="#">
              <i className="fa fa-dashboard" /> Home
            </Link>
          </li>
          <li className="active">Trips</li>
        </ol>
      </section>
      <section className="content">
        <OcrDocumentIntake
          id="trip-ocr-document"
          file={ocrFile}
          scanning={isOcrLoading}
          scanError={ocrScanError}
          onFileSelected={handleOcrFileSelected}
          onRemoveFile={handleOcrFileRemoved}
          onScan={handleOcrUpload}
          onEnterManually={() => { setShowManualEntry(true); setIsEditingOcr(false); }}
        />
        {ocrResult && !isEditingOcr && (
          <>
          <OcrExtractionReview
            id="trip-review"
            title="Trip Review"
            sourceFile={ocrFile}
            normalized={ocrResult?.normalized}
            rawText={ocrResult?.document_ai?.raw_text || ocrResult?.data?.raw_text || ''}
            warnings={ocrResult?.warnings || []}
            companySection={{
              title: "IFM Company (Authenticated Tenant)",
              status: formData.company ? "Authenticated" : "Needs Selection",
              fields: [
                { label: "IFM Company", value: formData.company, source: selectedCompanyRecord ? "IFM Record" : "Manual", needsReview: !formData.company },
                { label: "Account ID", value: formData.account_id, source: formData.account_id ? "IFM Record" : "Manual", needsReview: false },
              ],
              options: data.company_data || [],
              selectedValue: formData.company,
              onSelect: (value) => {
                const matched = (data.company_data || []).find((c) => c.company_name === value);
                setManualFields((previous) => new Set(previous).add("company"));
                setFormData((prev) => ({
                  ...prev,
                  company: value,
                  account_id: matched?.account_id ? String(matched.account_id) : prev.account_id,
                }));
              },
              notice: "Resolved from your authenticated IFM tenant account. External Brokers and Carriers never overwrite your IFM company.",
            }}
            broker={{
              title: "Broker Information",
              status: ocrVerification.broker || (selectedBrokerRecord ? "Matched" : resolvedBrokerDisplay ? "New Broker (Created on Save)" : "Missing"),
              ocrFields: Object.entries(ocrBrokerInfo || {}).map(([key, value]) => ({
                label: key === "mcNumber" ? "MC Number" : key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
                value,
                source: "PDF Extracted",
                needsReview: key === "name" && ocrVerification.broker === "Needs Verification",
              })),
              candidates: ocrBrokerCandidates.map(({ id, name }) => ({ id, name })),
              selectedId: selectedOcrBrokerId,
              onSelect: setSelectedOcrBrokerId,
              onConfirm: confirmOcrBroker,
              allowManualSelect: true,
              allOptions: (data.customers || [])
                .map((customer) => ({ id: customer.id, name: getCustomerDisplayName(customer) }))
                .filter((opt) => opt.name),
              currentCustomerId: formData.customer_id,
              onChangeCustomerId: (val) => {
                const selectedCustomer = (data.customers || []).find((item) => String(item.id) === String(val));
                setManualFields((previous) => {
                  const next = new Set(previous);
                  next.add("customer_id");
                  if (selectedCustomer) next.add("broker_name");
                  return next;
                });
                setFormData((prev) => ({
                  ...prev,
                  customer_id: val,
                  broker_name: selectedCustomer ? getCustomerDisplayName(selectedCustomer) : prev.broker_name,
                }));
              },
              record: selectedBrokerRecord,
              recordFields: brokerDetails(selectedBrokerRecord).map(([label, value]) => ({ label, value, source: "IFM Record" })),
              notice: selectedBrokerRecord
                ? "Matched IFM broker/customer record. Carrier remains separate."
                : resolvedBrokerDisplay
                ? `Broker "${resolvedBrokerDisplay}" is ready to be saved/created automatically or linked to an existing IFM record.`
                : "Select an existing IFM broker/customer or enter the extracted Broker name in Edit Information.",
            }}
            carrier={{
              title: "Carrier Information",
              status: ocrVerification.carrier || (resolvedCarrierDisplay ? "PDF Extracted" : "Missing"),
              fields: [
                {
                  label: "Carrier Name",
                  value: resolvedCarrierDisplay,
                  source: selectedCarrierRecord ? "IFM Record" : manualFields.has("carrier_name") ? "Manual" : "PDF Extracted",
                  needsReview: !resolvedCarrierDisplay || ocrVerification.carrier === "Needs Verification",
                },
                ...(ocrCarrierInfo?.mcNumber ? [{ label: "Carrier MC Number", value: ocrCarrierInfo.mcNumber, source: "PDF Extracted", needsReview: false }] : []),
                ...(ocrCarrierInfo?.contact ? [{ label: "Carrier Contact", value: ocrCarrierInfo.contact, source: "PDF Extracted", needsReview: false }] : []),
                ...(ocrCarrierInfo?.phone ? [{ label: "Carrier Phone", value: ocrCarrierInfo.phone, source: "PDF Extracted", needsReview: false }] : []),
                ...(ocrCarrierInfo?.email ? [{ label: "Carrier Email", value: ocrCarrierInfo.email, source: "PDF Extracted", needsReview: false }] : []),
              ],
              notice: selectedCarrierRecord
                ? "Matched to an existing IFM carrier record."
                : "Carrier is tracked independently from IFM Company and Broker.",
            }}
            customerSection={{
              title: "Customer",
              status: formData.customer_name && formData.customer_name !== resolvedBrokerDisplay ? "PDF Extracted" : resolvedBrokerDisplay ? "Same as Broker" : "Not specified",
              fields: [
                {
                  label: "Customer Name",
                  value: formData.customer_name || resolvedBrokerDisplay,
                  source: manualFields.has("customer_name") ? "Manual" : selectedBrokerRecord ? "IFM Record" : "PDF Extracted",
                  needsReview: !formData.customer_name && !resolvedBrokerDisplay,
                },
              ],
            }}
            groups={tripReviewGroups}
            stops={tripReviewStops}
            extraFields={flattenOcrFields(ocrResult?.normalized || ocrResult?.gpt_response?.structured_json || ocrResult?.data || {})}
            persistenceNotice="IFM Company, Broker, Carrier, Pickup & Delivery Facilities/Addresses, Load #, Rate, and Stops are persisted when saving."
            savedRecordId={savedRecordId || undefined}
            savedLink={savedRecordId ? `/trips/assign/${savedRecordId}` : undefined}
            savedLinkLabel="Assign trip"
            onEdit={() => { setIsEditingOcr(true); setShowManualEntry(true); }}
            onReviewAndSave={() => setpopup(true)}
            isSaving={isSubmitting}
            headingRef={reviewHeadingRef}
          />
          {savedRecordId && <ShipmentDocuments orderId={savedRecordId} initialFile={ocrFile} initialOcr={ocrResult} />}
          </>
        )}
        {isEditingOcr && (
          <div className="ocr-review__actionbar">
            <button type="button" className="btn btn-primary" onClick={() => { setIsEditingOcr(false); setShowManualEntry(false); }}>
              Apply Changes / Back to Review
            </button>
          </div>
        )}
        {showManualEntry && (
          <EntryFormGuide
            kind="trip"
            values={{
              ...formData,
              customer_id: formData.customer_id || formData.broker_name || formData.customer_name,
              pickup_from: formData.pickup_from || (formData.pickup_location_name && formData.pickup_address ? formData.pickup_location_name : ""),
              delivery: formData.delivery || (formData.delivery_location_name && formData.delivery_address ? formData.delivery_location_name : ""),
            }}
            onReview={() => setpopup(true)}
          />
        )}
        {/* Small boxes (Stat box) */}
        <div className="row" hidden={!showManualEntry} style={!showManualEntry ? { display: "none" } : undefined}>
          <div className="col-md-12 col-xs-12">
            <div id="messages" />
            <div className="box">
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <h4 id="trip-customer-details">
                    <span className="label label-success">
                      CUSTOMER DETAILS
                    </span>
                  </h4>
                  <h3 align="center">TRIP # : {data && data.triprno}</h3>
                  {ocrCustomerNotice && <div className="alert alert-info" role="status">{ocrCustomerNotice}</div>}
                </div>
              </div>
              {/* /.box-header */}
              <form
                role="form"
                action=""
                method="post"
                encType="multipart/form-data"
              >
                <div className="box-body">
                  <div className="col-md-6 col-xs-12 pull pull-left">
                    <div className="col-md-12 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="company">Company</label>
                        <select
                          className="form-control"
                          id="company"
                          name="company"
                          value={formData.company}
                          onChange={handleInputChange}
                        >
                          <option value="">Select Company</option>
                          {formData.company && !data.company_data?.some((item) => item.company_name === formData.company) && (
                            <option value={formData.company}>{formData.company} (from OCR; review)</option>
                          )}
                          {data.company_data?.map((item) => (
                            <option key={item.id || item.company_name} value={item.company_name}>
                              {item.company_name}
                            </option>
                          ))}
                        </select>
                        {pendingCompanyMatch && (
                          <div className="alert alert-warning" role="status" style={{ marginTop: 10 }}>
                            <strong>Confirm company from OCR</strong>
                            <p style={{ margin: "6px 0" }}>
                              OCR read <strong>{pendingCompanyMatch.ocrName}</strong>. Choose the matching company and review its saved details before confirming.
                            </p>
                            <select
                              className="form-control"
                              aria-label="Suggested company matches"
                              value={pendingCompanyMatch.selectedId}
                              onChange={(event) => setPendingCompanyMatch((prev) => ({ ...prev, selectedId: event.target.value }))}
                            >
                              {pendingCompanyMatch.candidates.map(({ company, score }) => (
                                <option key={company.id} value={String(company.id)}>
                                  {company.company_name} ({Math.round(score * 100)}% similar)
                                </option>
                              ))}
                            </select>
                            {companyDetails(pendingCompanyMatch.candidates.find(
                              ({ company }) => String(company.id) === pendingCompanyMatch.selectedId
                            )?.company).length > 0 && (
                              <dl className="row" style={{ margin: "10px 0" }}>
                                {companyDetails(pendingCompanyMatch.candidates.find(
                                  ({ company }) => String(company.id) === pendingCompanyMatch.selectedId
                                )?.company).map(([key, value]) => (
                                  <React.Fragment key={key}>
                                    <dt className="col-sm-4">{key.replace(/_/g, " ")}</dt>
                                    <dd className="col-sm-8">{String(value)}</dd>
                                  </React.Fragment>
                                ))}
                              </dl>
                            )}
                            <button type="button" className="btn btn-primary btn-sm" onClick={confirmOcrCompany}>
                              Confirm this company
                            </button>{" "}
                            <button type="button" className="btn btn-default btn-sm" onClick={() => setPendingCompanyMatch(null)}>
                              Dismiss suggestion
                            </button>
                          </div>
                        )}
                        {!pendingCompanyMatch && selectedCompanyRecord && companyDetails(selectedCompanyRecord).length > 0 && (
                          <div className="well well-sm" aria-label="Selected company details" style={{ marginTop: 10, marginBottom: 0 }}>
                            <strong>Company details</strong>
                            <dl className="row" style={{ margin: "8px 0 0" }}>
                              {companyDetails(selectedCompanyRecord).map(([key, value]) => (
                                <React.Fragment key={key}>
                                  <dt className="col-sm-4">{key.replace(/_/g, " ")}</dt>
                                  <dd className="col-sm-8">{String(value)}</dd>
                                </React.Fragment>
                              ))}
                            </dl>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="col-md-12 col-xs-12">
                      <div className="form-group">
                        <label htmlFor="customerorderno">Customer Order / PO #</label>
                        <input
                          type="text"
                          className="form-control"
                          id="customerorderno"
                          name="customerorderno"
                          placeholder="Enter the customer's PO or order number"
                          autoComplete="off"
                          value={formData.customerorderno || ""}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                    <div className="col-md-6 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="shipmenttype">Shipment Type</label>
                        <select
                          className="form-control"
                          id="shipmenttype"
                          name="shipmenttype"
                          value={formData.shipmenttype}
                          onChange={handleInputChange}
                        >
                          <option value="Regular">Regular</option>
                          <option value="into Canada">into Canada</option>
                          <option value="into USA">into USA</option>
                          <option value="round">round</option>
                        </select>
                      </div>
                    </div>
                    <div className="col-md-6 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="commission">Commmission</label>
                        <select
                          className="form-control"
                          id="commission"
                          name="commission"
                          value={formData.commission}
                          onChange={handleInputChange}
                        >
                          <option value="Order">Order</option>
                        </select>
                      </div>
                    </div>
                    <div className="col-md-12 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="custom_paper">Custom Paper</label>
                        <select
                          className="form-control"
                          id="custom_paper"
                          name="custom_paper"
                          value={formData.custom_paper}
                          onChange={handleInputChange}
                        >
                          <option value="">-- Select Custom Paper --</option>
                          {paperworkList.map((paper) => (
                            <option key={paper.id} value={paper.id}>
                              {paper.custom_paper?.split("/").pop() || "Paper " + paper.id}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6 col-xs-12 pull pull-right">
                    <div className="col-md-12 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="customer_id">Brokers</label>
                        <select
                          className="form-control"
                          id="customer_id"
                          name="customer_id"
                          value={formData.customer_id}
                          onChange={handleInputChange}
                        >
                          <option value="">Select customer/broker</option>
                          {data.customers?.map((customer) => (
                            <option key={customer.id} value={customer.id}>{getCustomerName(customer)}</option>
                          ))}
                        </select>
                        <div style={{ marginTop: 8 }}>
                          <label htmlFor="broker_name">Broker Name (Extracted / New Broker)</label>
                          <input
                            type="text"
                            className="form-control"
                            id="broker_name"
                            name="broker_name"
                            placeholder="Enter Broker Name"
                            value={formData.broker_name || ""}
                            onChange={handleInputChange}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <label htmlFor="carriers">Carrier (IFM Record)</label>
                          <select
                            className="form-control"
                            id="carriers"
                            name="carriers"
                            value={formData.carriers || ""}
                            onChange={handleInputChange}
                          >
                            <option value="">Select Carrier (optional)</option>
                            {data.carriers?.map((carrierItem) => (
                              <option key={carrierItem.id} value={carrierItem.id}>{carrierItem.name}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <label htmlFor="carrier_name">Carrier Name (Assigned Carrier)</label>
                          <input
                            type="text"
                            className="form-control"
                            id="carrier_name"
                            name="carrier_name"
                            placeholder="Enter Carrier Name"
                            value={formData.carrier_name || formData.carrier || ""}
                            onChange={handleInputChange}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <label htmlFor="customer_name">Customer Name (if different from Broker)</label>
                          <input
                            type="text"
                            className="form-control"
                            id="customer_name"
                            name="customer_name"
                            placeholder="Optional Customer Name"
                            value={formData.customer_name || ""}
                            onChange={handleInputChange}
                          />
                        </div>
                        {selectedBrokerRecord && (
                          <div className="well well-sm" aria-label="Selected broker details" style={{ marginTop: 10, marginBottom: 0 }}>
                            <strong>{getCustomerName(selectedBrokerRecord)} details</strong>
                            {brokerDetails(selectedBrokerRecord).length > 0 ? (
                              <dl className="row" style={{ margin: "8px 0 0" }}>
                                {brokerDetails(selectedBrokerRecord).map(([label, value]) => (
                                  <React.Fragment key={label}>
                                    <dt className="col-sm-4">{label}</dt>
                                    <dd className="col-sm-8">{String(value)}</dd>
                                  </React.Fragment>
                                ))}
                              </dl>
                            ) : <p style={{ margin: "8px 0 0" }}>No additional broker contact details are available.</p>}
                          </div>
                        )}
                        {ocrBrokerInfo && (
                          <div className="alert alert-info" aria-label="Broker information read by OCR" style={{ marginTop: 10, marginBottom: 0 }}>
                            <strong>Broker information read from OCR</strong>
                            <dl className="row" style={{ margin: "8px 0 0" }}>
                              {Object.entries(ocrBrokerInfo).map(([key, value]) => (
                                <React.Fragment key={key}>
                                  <dt className="col-sm-4">{key.charAt(0).toUpperCase() + key.slice(1)}</dt>
                                  <dd className="col-sm-8">{value}</dd>
                                </React.Fragment>
                              ))}
                            </dl>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="col-md-3 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="loadtype">Load Type</label>
                        <select
                          className="form-control"
                          id="loadtype"
                          name="loadtype"
                          value={formData.loadtype}
                          onChange={handleInputChange}
                        >
                          <option value="">Select Load type</option>
                          <option value="FTL">FTL</option>
                          <option value="LTL">LTL</option>
                          <option value="single">Single </option>
                          <option value="team">Team (Option)</option>
                        </select>
                      </div>
                    </div>
                    <div className="col-md-3 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="frieghton">Frieght on</label>
                        <select
                          className="form-control"
                          id="frieghton"
                          name="frieghton"
                          value={formData.frieghton}
                          onChange={handleInputChange}
                        >
                          <option value="Order">Order</option>
                        </select>
                      </div>
                    </div>
                    <div className="col-md-3 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="salesman">Salesman</label>
                        <select
                          className="form-control"
                          id="salesman"
                          name="salesman"
                          value={formData.salesman}
                          onChange={handleInputChange}
                        >
                          <option value="">Select salesperson</option>
                          {data.customers?.map((item) => (
                            <option key={item.id} value={item.id}>{item.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="col-md-3 col-xs-12 pull pull-left">
                      <div className="form-group">
                          <label htmlFor="loadno">Load number</label>
                        <input
                          type="text"
                          className="form-control"
                            id="loadno"
                            name="loadno"
                          placeholder="Enter Load #"
                          autoComplete="off"
                            value={formData.loadno || ""}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                    <div className="col-md-3 col-xs-12 pull pull-left">
                      <div className="form-group">
                        <label htmlFor="scaleticketno">Scale . #</label>
                        <input
                          type="text"
                          className="form-control"
                          id="scaleticketno"
                          name="scaleticketno"
                          placeholder="Enter Scale Ticket #"
                          autoComplete="off"
                          value={
                            formData.scaleticketno
                              ? formData.scaleticketno
                              : (data && data.triprno) || ""
                          }
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                    {/*
          
           <div class="col-md-12 col-xs-12 pull pull-left">
          
          <div class="form-group">
            <label htmlFor="carrier_desc">Description</label>
            <textarea type="text" class="form-control" id="carrier_desc" name="carrier_desc"  autocomplete="off">
                              </textarea>
          </div> 
          </div>
          */}
                  </div>
                </div>
                {/*   
             <div class="col-md-4 col-xs-12 pull pull-left">
              <div class="form-group">
              <label htmlFor="weight">Weight</label>
               <select class="form-control" id="weight" name="weight">
                      
                      <option value="Gallons">Gallons</option>
                      <option value="Grams">Grams</option>
                      <option value="Kilograms">Kilograms</option>
                      <option value="MBF">MBF</option>
                      <option value="Metric Ton">Metric Ton</option>
                      <option value="Ounces">Ounces</option>
                      <option value="Pounds">Pounds</option>
                      <option value="Tons">Tons</option>

              </select>
              </div>
          </div>
          */}
                {/*
              <div class="col-md-3 col-xs-12 pull pull-left">
              <div class="form-group">
              <label htmlFor="measurement">Measurement*</label>
              <select class="form-control" id="measurement" name="measurement">
              <option value="Centimeter">Centimeter</option>
               <option value="Feet">Feet</option>
                <option value="Inches">Inches</option>
                 <option value="Meter">Meter</option>
               
              </select>
              </div>
          </div>
              
             <div class="col-md-3 col-xs-12 pull pull-left">
              
                  <div class="form-group">
                  <label htmlFor="l">L*</label>
                  <input type="text" class="form-control" id="l" name="l"  autocomplete="off">
                  </div>
              
              </div>
                 <div class="col-md-3 col-xs-12 pull pull-left">
              
                  <div class="form-group">
                  <label htmlFor="b">B*</label>
                  <input type="text" class="form-control" id="b" name="b"  autocomplete="off">
                  </div>
              
              </div>
                 <div class="col-md-3 col-xs-12 pull pull-left">
              
                  <div class="form-group">
                  <label htmlFor="h">H*</label>
                  <input type="text" class="form-control" id="h" name="h"  autocomplete="off">
                  </div>
              
              </div>
          
             
              
        
        <!--
          
           <div class="col-md-12 col-xs-12 pull pull-left">
          
          <div class="form-group">
            <label htmlFor="shipment_desc">Description</label>
            <textarea type="text" class="form-control" id="shipment_desc" name="shipment_desc" placeholder="Enter Shipment  Notes" autocomplete="off">
                              </textarea>
          </div> 
          </div>
          */}
              </form>
            </div>
            <div className="col-md-6 col-xs-12 pull pull-right">
              {/*
              <div class="col-md-3 col-xs-12 pull pull-left">
               <label for="store">Pack. Type</label>
              <div class="form-group">
              <input type="text" class="form-control"   name="carr_weight"  list="select-list-id1"/>
              </div>
              <datalist id="select-list-id1">
             
                     
                      <option value="Bag">Bag</option>
                      <option value="Bale">Bale</option>
                      <option value="Barrel">Barrel</option>
                      <option value="Basket">Basket</option>
                      <option value="Bin">Bin</option>
                      <option value="Bing Chest">Bing Chest</option>
                      <option value="Box">Box</option>
                      <option value="Bucket">Bucket</option>
                      <option value="Bundle">Bundle</option>
                      <option value="Can">Can</option>
                      <option value="Can Case">Can Case</option>
                      <option value="Carooy">Carooy</option>
                      <option value="Carcass">Carcass</option>
                      <option value="Carton">Carton</option>
                      <option value="Case">Case</option>
                      <option value="Cask">Cask</option>
                      <option value="Centimeter">Centimeter</option>
                      <option value="Chest">Chest</option>
                      <option value="Coil">Coil</option>
                      <option value="Container Bulk Cargo">Container Bulk Cargo</option>
                      <option value="Cord">Cord</option>
                      <option value="Crate">Crate</option>
                      
                      
                      <option value="Cyilnder">Cyilnder</option>
                      <option value="Drum">Drum</option>
                      <option value="Dry Bulk">Dry Bulk</option>
                      <option value="Feet">Feet</option>
                      <option value="Gallon">Gallon</option>
                      
                      <option value="Hamper">Hamper</option>
                      <option value="Heads of Beef">Heads of Beef</option>
                      <option value="Inches">Inches</option>
                      <option value="Keg">Keg</option>
                      <option value="Lift Van">Lift Van</option>
                      <option value="Liquid Bulk">Liquid Bulk</option>
                      <option value="Logos">Logos</option>
                      <option value="Lugs">Lugs</option>
                      <option value="Meter">Meter</option>
                      <option value="Package">Package</option>
                      <option value="Pail">Pail</option>
                      <option value="Parcel">Parcel</option>
                      <option value="Pieces">Pieces</option>
                      <option value="Private Vehicle">Private Vehicle</option>
                      
                      
                      <option value="Quarters of Beef">Quarters of Beef</option>
                      <option value="Reel">Reel</option>
                      <option value="Roll">Roll</option>
                      <option value="Sack">Sack</option>
                      <option value="Sheet">Sheet</option>
                      <option value="Side of Beef">Side of Beef</option>
                      <option value="Skid">Skid</option>
                      <option value="Tank">Tank</option>
                      <option value="Tin">Tin</option>
                      <option value="Tote Bin">Tote Bin</option>
                      <option value="Truck Load">Truck Load</option>
                      <option value="Tube">Tube</option>
                      <option value="Unit">Unit</option>
                      <option value="Vanpack">Vanpack</option>
                      
                      <option value="Vehicle">Vehicle</option>
                      <option value="Wooden Case">Wooden Case</option>

                                            
                          
                      
              </datalist>
              </div>
              
           */}
            </div>
            <div className="col-md-12 col-xs-12 pull pull-left">
              <div className="form-group">
                <h4 id="trip-route-details">
                  <span className="label label-success">
                    PICKUP/DELIVERY DETAIL
                  </span>
                </h4>
              </div>
            </div>
            <div className="col-md-6 col-xs-12 pull pull-left">
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="store">
                    Pickup From |{" "}
                    <Link to="/locations/create">Add Location</Link>{" "}
                  </label>
                  <select
                    className="form-control"
                    id="pickup_from"
                    value={formData.pickup_from}
                    onChange={handleInputChange}
                    name="pickup_from"
                  >
                    <option value="">Select Pickup Location</option>
                    {data.locations?.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="pickup_location_name">Pickup Facility Name</label>
                  <input
                    type="text"
                    className="form-control"
                    id="pickup_location_name"
                    name="pickup_location_name"
                    placeholder="Enter Pickup Facility Name"
                    autoComplete="off"
                    value={formData.pickup_location_name || ""}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="pickup_address">Pickup Address</label>
                  <input
                    type="text"
                    className="form-control"
                    id="pickup_address"
                    name="pickup_address"
                    autoComplete="off"
                    value={formData.pickup_address}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <div className="col-md-4 col-xs-12 pull pull-left">
                <label htmlFor="store">Pickup Date</label>
                <div className="input-group date">
                  <input
                    type="date"
                    name="pickupdate"
                    id="pickupdate"
                    className="form-control"
                    value={formData.pickupdate}
                    onChange={handleInputChange}
                  />
                  <div className="input-group-addon">
                    <span className="glyphicon glyphicon-th" />
                  </div>
                </div>
                <input
                  className="form-control"
                  type="time"
                  id="pickuptime"
                  placeholder="Set Time"
                  name="pickuptime"
                  value={formData.pickuptime}
                  onChange={handleInputChange}
                />
              </div>
              <div className="col-md-4 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="pickup_refno">Refrence No.*</label>
                  <input
                    type="text"
                    className="form-control"
                    id="pickup_refno"
                    name="pickup_refno"
                    autoComplete="off"
                    value={
                      formData.pickup_refno
                        ? formData.pickup_refno
                        : (data && data.triprno) || ""
                    }
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              {/* 
              <div class="col-md-6 col-xs-12 pull pull-left">
               <label for="store">Weight</label>
              <div class="form-group">
              <input type="text" class="form-control" placeholder="Search/Select  Values" list="select-list-id"/>
              </div>
              <datalist id="select-list-id">
             
               <option value="Gallons">Gallons</option>
                      <option value="Grams">Grams</option>
                      <option value="Kilograms">Kilograms</option>
                      <option value="MBF">MBF</option>
                      <option value="Metric Ton">Metric Ton</option>
                      <option value="Ounces">Ounces</option>
                      <option value="Pounds">Pounds</option>
                      <option value="Tons">Tons</option>
              </datalist>
              </div> */}
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="pickup_desc">Pickup Description</label>
                  <textarea
                    type="text"
                    className="form-control"
                    id="pickup_desc"
                    name="pickup_desc"
                    placeholder="Enter Pickup Notes"
                    autoComplete="off"
                    value={formData.pickup_desc}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
            </div>
            <div className="col-md-6 col-xs-12 pull pull-right">
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="delivery">Deliver To</label>
                  <select
                    className="form-control"
                    id="delivery"
                    name="delivery"
                    value={formData.delivery}
                    onChange={handleInputChange}
                  >
                    <option value="">Select Drop Location</option>
                    {data.locations?.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="delivery_location_name">Delivery Facility Name</label>
                  <input
                    type="text"
                    className="form-control"
                    id="delivery_location_name"
                    name="delivery_location_name"
                    placeholder="Enter Delivery Facility Name"
                    autoComplete="off"
                    value={formData.delivery_location_name || ""}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="delivery_address">Delivery Address</label>
                  <input
                    type="text"
                    className="form-control"
                    id="delivery_address"
                    name="delivery_address"
                    autoComplete="off"
                    value={formData.delivery_address}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <div className="col-md-4 col-xs-12 pull pull-left">
                <label htmlFor="store">Delivery Date</label>
                <div className="input-group date">
                  <input
                    type="date"
                    name="deliverydate"
                    id="deliverydate"
                    className="form-control"
                    value={formData.deliverydate}
                    onChange={handleInputChange}
                  />
                  <div className="input-group-addon">
                    <span className="glyphicon glyphicon-th" />
                  </div>
                </div>
                <input
                  className="form-control"
                  type="time"
                  id="deliverytime"
                  placeholder="Set Time"
                  name="deliverytime"
                  value={formData.deliverytime}
                  onChange={handleInputChange}
                />
              </div>
              <div className="col-md-4 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="delivery_refno">Refrence No.*</label>
                  <input
                    type="text"
                    className="form-control"
                    id="delivery_refno"
                    name="delivery_refno"
                    autoComplete="off"
                    value={
                      formData.delivery_refno
                        ? formData.delivery_refno
                        : (data && data.triprno) || ""
                    }
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              {/* 
              <div class="col-md-6 col-xs-12 pull pull-left">
               <label for="store">Weight</label>
              <div class="form-group">
              <input type="text" class="form-control" placeholder="Search/Select  Values" list="select-list-id"/>
              </div>
              <datalist id="select-list-id">
             
               <option value="Gallons">Gallons</option>
                      <option value="Grams">Grams</option>
                      <option value="Kilograms">Kilograms</option>
                      <option value="MBF">MBF</option>
                      <option value="Metric Ton">Metric Ton</option>
                      <option value="Ounces">Ounces</option>
                      <option value="Pounds">Pounds</option>
                      <option value="Tons">Tons</option>
              </datalist>
              </div> */}
              <div className="col-md-4 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="dappointment">Appointment</label>
                  <select
                    className="form-control"
                    id="dappointment"
                    name="dappointment"
                    value={formData.dappointment}
                    onChange={handleInputChange}
                  >
                    <option value="YES">YES</option>
                    <option value="NO">NO</option>
                  </select>
                </div>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="delivery_desc">Delivery Description</label>
                  <textarea
                    type="text"
                    className="form-control"
                    id="delivery_desc"
                    name="delivery_desc"
                    placeholder="Enter Delivery Notes"
                    autoComplete="off"
                    value={formData.delivery_desc}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <input
                type="hidden"
                className="form-control"
                id="lat"
                name="lat"
                autoComplete="off"
              />
              <input
                type="hidden"
                className="form-control"
                id="lng"
                name="lng"
                autoComplete="off"
              />
              <input
                type="hidden"
                className="form-control"
                id="source_lat"
                name="source_lat"
                autoComplete="off"
              />
              <input
                type="hidden"
                className="form-control"
                id="source_lng"
                name="source_lng"
                autoComplete="off"
              />
            </div>
          </div>
          {/* Add Pickup/Delivery Stops Button */}
          <div className="col-md-12 col-xs-12 pull pull-left">
            <div className="form-group">
              <button
                type="button"
                className="btn btn-info btn-sm"
                onClick={addStop}
              >
                Add Pickup/Delivery Stops
              </button>
            </div>
          </div>

          {/* Render Stops Dynamically */}
          {stops.map((stop, index) => (
            <div
              key={index}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              style={{
                marginTop: "15px",
                padding: "15px",
                border: "1px solid #ddd",
                borderRadius: "5px",
                backgroundColor: "#f9f9f9",
                cursor: "move",
                opacity: draggedIndex === index ? 0.5 : 1,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: "10px",
                }}
              >
                <span style={{ marginRight: "10px" }}>☰ Drag to reorder</span>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    const updatedStops = [...stops];
                    updatedStops.splice(index, 1);
                    setStops(updatedStops);
                  }}
                  style={{ marginLeft: "auto" }}
                >
                  Remove
                </button>
              </div>

              <div className="form-group">
                <label>Stop Type</label>
                <select
                  className="form-control"
                  value={stop.stoptype}
                  onChange={(e) =>
                    handleStopChange(index, "stoptype", e.target.value)
                  }
                >
                  <option value="Delivery">Delivery</option>
                  <option value="Pickup">Pickup</option>
                </select>
              </div>
              <div className="form-group">
                <label>Stop name</label>
                <input
                  className="form-control"
                  type="text"
                  placeholder="Company or location name"
                  value={stop.name || ""}
                  onChange={(e) => handleStopChange(index, "name", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Stop address / location</label>
                <input
                  className="form-control"
                  type="text"
                  list={`trip-stop-locations-${index}`}
                  placeholder="Enter or select a saved location"
                  value={stop.location || ""}
                  onChange={(e) => handleStopChange(index, "location", e.target.value)}
                />
                <datalist id={`trip-stop-locations-${index}`}>
                  {data.locations?.map((item) => (
                    <option key={item.id} value={item.address1 || item.name}>{item.name}</option>
                  ))}
                </datalist>
              </div>
              <div className="row">
                <div className="col-sm-6 form-group">
                  <label>Stop date</label>
                  <input className="form-control" type="date" value={stop.date || ""} onChange={(e) => handleStopChange(index, "date", e.target.value)} />
                </div>
                <div className="col-sm-6 form-group">
                  <label>Stop time</label>
                  <input className="form-control" type="time" value={stop.time || ""} onChange={(e) => handleStopChange(index, "time", e.target.value)} />
                </div>
              </div>
            </div>
          ))}
          <div className="col-md-12 col-xs-12 pull pull-left">
            <div
              id="manageTablestops_wrapper"
              className="dataTables_wrapper form-inline dt-bootstrap no-footer"
            >
              <div className="row">
                <div className="col-sm-6">
                  <div
                    className="dataTables_length"
                    id="manageTablestops_length"
                  >
                    <label>
                      Show{" "}
                      <select
                        name="manageTablestops_length"
                        aria-controls="manageTablestops"
                        className="form-control input-sm"
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>{" "}
                      entries
                    </label>
                  </div>
                </div>
                <div className="col-sm-6">
                  <div
                    id="manageTablestops_filter"
                    className="dataTables_filter"
                  >
                    <label>
                      Search:
                      <input
                        type="search"
                        className="form-control input-sm"
                        placeholder=""
                        aria-controls="manageTablestops"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <div className="row">
                <div className="col-sm-12">
                  <table
                    id="manageTablestops"
                    className="table table-bordered table-striped dataTable no-footer"
                    role="grid"
                    aria-describedby="manageTablestops_info"
                    style={{ width: 1260 }}
                  >
                    <thead>
                      <tr role="row">
                        <th
                          className="sorting"
                          tabIndex={0}
                          aria-controls="manageTablestops"
                          rowSpan={1}
                          colSpan={1}
                          aria-label="Type: activate to sort column ascending"
                          style={{ width: "494.2px" }}
                        >
                          Type
                        </th>
                        <th
                          className="sorting"
                          tabIndex={0}
                          aria-controls="manageTablestops"
                          rowSpan={1}
                          colSpan={1}
                          aria-label="Location: activate to sort column ascending"
                          style={{ width: 669 }}
                        >
                          Location
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="odd">
                        <td
                          valign="top"
                          colSpan={2}
                          className="dataTables_empty"
                        >
                          No data available in table
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="row">
                <div className="col-sm-5">
                  <div
                    className="dataTables_info"
                    id="manageTablestops_info"
                    role="status"
                    aria-live="polite"
                  >
                    Showing 0 to 0 of 0 entries
                  </div>
                </div>
                <div className="col-sm-7">
                  <div
                    className="dataTables_paginate paging_simple_numbers"
                    id="manageTablestops_paginate"
                  >
                    <ul className="pagination">
                      <li
                        className="paginate_button previous disabled"
                        id="manageTablestops_previous"
                      >
                        <Link
                          to="#"
                          aria-controls="manageTablestops"
                          data-dt-idx={0}
                          tabIndex={0}
                        >
                          Previous
                        </Link>
                      </li>
                      <li
                        className="paginate_button next disabled"
                        id="manageTablestops_next"
                      >
                        <Link
                          to="#"
                          aria-controls="manageTablestops"
                          data-dt-idx={1}
                          tabIndex={0}
                        >
                          Next
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-12 col-xs-12 pull pull-left">
            <div className="form-group">
              <h4 id="trip-shipment-details">
                <span className="label label-success">SHIPMENT DETAIL</span>
              </h4>
            </div>
          </div>

          {/* Add this button where you want the multiple shipments functionality */}
          <div className="col-md-12 col-xs-12 pull pull-left">
            <div className="form-group">
              <button
                type="button"
                className="btn btn-info"
                onClick={() => setShowShipmentsPopup(true)}
              >
                Manage Shipments ({shipments.length})
              </button>
            </div>
          </div>

          {/* Shipments Popup Modal */}
          {showShipmentsPopup && (
            <div
              className="modal show"
              style={{ display: "block" }}
              tabIndex={-1}
              role="dialog"
            >
              <div className="modal-dialog modal-lg" role="document">
                <div className="modal-content">
                  <div className="modal-header">
                    <h5 className="modal-title">Manage Shipments</h5>
                    <button
                      type="button"
                      className="close"
                      onClick={() => setShowShipmentsPopup(false)}
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                  <div className="modal-body">
                    {/* Shipment Tabs */}
                    <ul className="nav nav-tabs">
                      {shipments.map((_, index) => (
                        <li key={index} className="nav-item">
                          <button
                            className={`nav-link ${activeShipmentIndex === index ? "active" : ""
                              }`}
                            onClick={() => setActiveShipmentIndex(index)}
                          >
                            Shipment {index + 1}
                            {shipments.length > 1 && (
                              <span
                                className="badge badge-danger ml-2"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeShipment(index);
                                }}
                                style={{ cursor: "pointer" }}
                              >
                                ×
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                      <li className="nav-item">
                        <button
                          className="nav-link btn-success text-white"
                          onClick={addNewShipment}
                        >
                          + Add
                        </button>
                      </li>
                    </ul>

                    {/* Shipment Content */}
                    <div className="tab-content mt-3">
                      {shipments.map((shipment, index) => (
                        <div
                          key={index}
                          className={`tab-pane ${activeShipmentIndex === index ? "active" : ""
                            }`}
                        >
                          {/* Shipment Form - Similar to your existing shipment section */}
                          <div className="table-responsive">
                            <table className="table table-bordered">
                              <thead>
                                <tr>
                                  <th>Commodities</th>
                                  <th>Weight</th>
                                  <th>Unit</th>
                                  <th>Packages</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {shipment.commodity.map(
                                  (commodity, rowIndex) => (
                                    <tr key={rowIndex}>
                                      <td>
                                        <input
                                          type="text"
                                          placeholder="Enter Commodity"
                                          className="form-control"
                                          value={commodity}
                                          onChange={(e) =>
                                            handleShipmentArrayChange(
                                              index,
                                              "commodity",
                                              rowIndex,
                                              e.target.value
                                            )
                                          }
                                        />
                                      </td>
                                      <td>
                                        <input
                                          type="text"
                                          placeholder="Enter Weight"
                                          className="form-control"
                                          value={
                                            shipment.weight[rowIndex] || ""
                                          }
                                          onChange={(e) =>
                                            handleShipmentArrayChange(
                                              index,
                                              "weight",
                                              rowIndex,
                                              e.target.value
                                            )
                                          }
                                        />
                                      </td>
                                      <td>
                                        <select
                                          className="form-control"
                                          value={shipment.unit[rowIndex] || ""}
                                          onChange={(e) =>
                                            handleShipmentArrayChange(
                                              index,
                                              "unit",
                                              rowIndex,
                                              e.target.value
                                            )
                                          }
                                        >
                                          <option value="">Select Unit</option>
                                          <option value="Gallons">
                                            Gallons
                                          </option>
                                          <option value="KG">KG</option>
                                          <option value="TON">TON</option>
                                          <option value="Metric Ton">
                                            Metric Ton
                                          </option>
                                          <option value="Ounces">Ounces</option>
                                          <option value="MBF">MBF</option>
                                          <option value="Pounds">Pounds</option>
                                        </select>
                                      </td>
                                      <td>
                                        <input
                                          type="text"
                                          placeholder="Enter No. of Packages"
                                          className="form-control"
                                          value={
                                            shipment.package[rowIndex] || ""
                                          }
                                          onChange={(e) =>
                                            handleShipmentArrayChange(
                                              index,
                                              "package",
                                              rowIndex,
                                              e.target.value
                                            )
                                          }
                                        />
                                      </td>
                                      <td>
                                        {rowIndex > 0 && (
                                          <button
                                            type="button"
                                            className="btn btn-danger btn-sm"
                                            onClick={() =>
                                              handleRemoveRowFromShipment(
                                                index,
                                                rowIndex
                                              )
                                            }
                                          >
                                            X
                                          </button>
                                        )}
                                      </td>
                                    </tr>
                                  )
                                )}
                              </tbody>
                            </table>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleAddRowToShipment(index)}
                            >
                              + Add Row
                            </button>
                          </div>

                          {/* Other shipment fields */}
                          {/* <div className="row mt-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label>Trailer Type</label>
                      <select
                        className="form-control"
                        value={shipment.trailortype}
                        onChange={(e) => handleShipmentChange(index, 'trailortype', e.target.value)}
                      >
                        <option value="">Choose Trailer Type</option>
                        {data.trailors?.map(item => (
                          <option key={item.id} value={item.trailortype}>
                            {item.trailortype}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label>View Manifest</label>
                      <select
                        className="form-control"
                        value={shipment.manifest}
                        onChange={(e) => handleShipmentChange(index, 'manifest', e.target.value)}
                      >
                        <option value="YES">YES</option>
                        <option value="NO">NO</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label>Hazmat</label>
                      <select
                        className="form-control"
                        value={shipment.hazmat}
                        onChange={(e) => handleShipmentChange(index, 'hazmat', e.target.value)}
                      >
                        <option value="YES">YES</option>
                        <option value="NO">NO</option>
                      </select>
                    </div>
                  </div>
                </div> */}

                          {/* Add more shipment fields as needed */}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="modal-footer">
                {saveError && <Alert tone="danger" title="Trip save failed">{saveError} If a request timed out, check the list for an existing record before retrying.</Alert>}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setShowShipmentsPopup(false)}
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setShowShipmentsPopup(false)}
                    >
                      Save Shipments
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className="col-md-12 col-xs-12 pull pull-left">
            <div className="table-responsive">
              <table className="table table-bordered" id="dynamic_weight">
                <tbody>
                  <tr>
                    <td>
                      <div className="col-md-12 col-xs-12 pull pull-left">
                        <div className="form-group">
                          <label htmlFor="commodity[]">Commodities(s)</label>
                          <input
                            type="text"
                            className="form-control"
                            id="commodity[]"
                            name="commodity[]"
                            placeholder="Enter Commodity"
                            autoComplete="off"
                            value={formData.commodity}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="col-md-12 col-xs-12 pull pull-left">
                        <div className="form-group">
                          <label htmlFor="weight[]">Weight</label>
                          <input
                            type="text"
                            className="form-control"
                            id="weight[]"
                            name="weight[]"
                            placeholder="Enter Weight"
                            autoComplete="off"
                            value={formData.weight}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="col-md-12 col-xs-12 pull pull-left">
                        <div className="form-group">
                          <label htmlFor="unit[]">Packages(s)</label>
                          <select
                            className="form-control"
                            id="unit[]"
                            name="unit[]"
                            value={Array.isArray(formData.unit) ? (formData.unit[0] || "") : (formData.unit || "")}
                            onChange={(event) => setFormData((prev) => ({ ...prev, unit: [event.target.value] }))}
                          >
                            <option value="Gallons">Gallons</option>
                            <option value="Gallons">Gallons</option>
                            <option value="Grams">Grams</option>
                            <option value="KGs">KGs</option>
                            <option value="MBF">MBF</option>
                            <option value="Metric Ton">Metric Ton</option>
                            <option value="Ounces">Ounces</option>
                            <option value="Pounds">Pounds</option>
                            <option value="Tons">Tons</option>
                          </select>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="col-md-12 col-xs-12 pull pull-left">
                        <div className="form-group">
                          <label htmlFor="package[]">Packages(s)</label>
                          <input
                            type="text"
                            className="form-control"
                            id="package[]"
                            name="package[]"
                            autoComplete="off"
                            value={formData.package}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="col-md-12 col-xs-12 pull pull-left">
                        <div className="form-group">
                          <label htmlFor="username">Add Rows</label>
                          <button
                            type="button"
                            name="add1"
                            id="add1"
                            className="btn btn-success"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="trailortype">Selecct Trailor Type</label>
                  <select
                    className="form-control"
                    id="trailortype"
                    name="trailortype"
                    value={formData.trailortype}
                    onChange={handleInputChange}
                  >
                    <option value="" disabled>
                      Choose Trailor Type
                    </option>
                    {data.trailors?.map((item) => (
                      <option value={item.trailortype}>
                        {item.trailortype}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="manifest">View Manifest</label>
                  <select
                    className="form-control"
                    id="manifest"
                    name="manifest"
                    value={formData.manifest}
                    onChange={handleInputChange}
                  >
                    <option value="YES">YES</option>
                    <option value="NO">NO</option>
                  </select>
                </div>
              </div>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="hazmat">Hazmat</label>
                  <select
                    className="form-control"
                    id="hazmat"
                    name="hazmat"
                    value={formData.hazmat}
                    onChange={handleInputChange}
                  >
                    <option value="YES">YES</option>
                    <option value="NO">NO</option>
                  </select>
                </div>
              </div>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="addlcharge">Addl. Charges</label>
                  <input
                    type="text"
                    className="form-control"
                    id="addlcharge"
                    name="addlcharge"
                    autoComplete="off"
                    value={formData.addlcharge}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              {/*
               <div class="col-md-2 col-xs-12 pull pull-left">
              <div class="form-group">
              <label htmlFor="refer">Refer</label>
              <select class="form-control" id="refer" name="refer">
             <option value="C">C</option>
                <option value="F">F</option>
               
              </select>
              </div>
          </div>
          */}
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="appt">Delivery by APPT*</label>
                  <input
                    type="text"
                    className="form-control"
                    id="appt"
                    name="appt"
                    autoComplete="off"
                    value={formData.appt}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="pip">PIP</label>
                  <select
                    className="form-control"
                    id="pip"
                    name="pip"
                    value={formData.pip}
                    onChange={handleInputChange}
                  >
                    <option value="YES">YES</option>
                    <option value="NO">NO</option>
                  </select>
                </div>
              </div>
              <div className="col-md-3 col-xs-12 pull pull-left">
                <div className="form-group">
                  <label htmlFor="ctpat">CTPAT</label>
                  <select
                    className="form-control"
                    id="ctpat"
                    name="ctpat"
                    value={formData.ctpat}
                    onChange={handleInputChange}
                  >
                    <option value="YES">YES</option>
                    <option value="NO">NO</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="col-md-12 col-xs-12 pull pull-left">
              <div className="form-group">
                <h4 id="trip-revenue-details">
                  <span className="label label-success">REVENUE DETAILS</span>
                </h4>
              </div>
            </div>
            <div className="col-md-6 col-xs-12 pull pull-left">
              <div className="table-responsive">
                <label htmlFor="store">Revenue Item | Revenue Method</label>
                <div className="form-group">
                  <label htmlFor="currency">Revenue Currency</label>
                  <select className="form-control" id="currency" name="currency" value={formData.currency} onChange={handleInputChange}>
                    <option value="CAD">CAD — Canadian Dollar</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>
                <table className="table table-bordered" id="dynamic_field">
                  <tbody>
                    <tr>
                      {/*
              	<td><select name="revitem[]" class="form-control name_list" required >
						     <option value="na" disabled selected>Select Revenue Item</option>
						  <option value="Frieght Charge">Frieght Charge</option>
						  <option value="Fuel Surcharge">Fuel Surcharge</option>
						  </select> </td>	
					
              	<td><select name="ratemethod[]"  class="form-control name_list" required >
              	     <option value="na" disabled selected>Select Rate Type</option>
              	     <option value="Flat">Flat</option>   <option value="RateMile">RateMile</option>    <option value="RateHour">RateHour</option>  <option value="RateItem">RateItem</option>   <option value="Rate/Packages">Rate/Packages</option>   <option value="Rate/Weight">Rate/Weight</option>  <option value="MBF">MBF</option>
						  </select> </td> */}
                      <td>
                        <input
                          type="number"
                          name="rate"
                          placeholder={`Enter Rate (${formData.currency})`}
                          className="form-control name_list"
                          required=""
                          value={formData.rate}
                          onChange={handleInputChange}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          name="ratevalue"
                          placeholder="Enter Qty"
                          className="form-control name_list"
                          required=""
                          value={formData.ratevalue}
                          onChange={handleInputChange}
                        />{" "}
                      </td>
                      <td>
                        <button
                          type="button"
                          name="add"
                          id="add"
                          className="btn btn-success"
                        >
                          Add More
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="col-md-12 col-xs-12 pull pull-left">
                <table className="table">
                  <tbody>
                    <tr>
                      <th scope="row" />
                      <td />
                      <td />
                      <td>Gross Amount ({formData.currency})</td>
                      <td className="text-right">
                        {" "}
                        <input
                          type="number"
                          className="form-control"
                          id="gross_amount"
                          name="gross_amount"
                          autoComplete="off"
                          value={formData.gross_amount}
                          onChange={handleInputChange}
                        />
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" />
                      <td />
                      <td>HST(%)</td>
                      <td>
                        <input
                          type="number"
                          className="form-control"
                          id="hst"
                          name="hst"
                          autoComplete="off"
                          value={formData.hst}
                          onChange={handleInputChange}
                        />
                      </td>
                      <td>
                        {" "}
                        <input
                          type="number"
                          className="form-control"
                          id="hstamount"
                          name="hstamount"
                          autoComplete="off"
                          value={formData.hstamount}
                          onChange={handleInputChange}
                        />
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" />
                      <td />
                      <td>CST Amount(%)</td>
                      <td>
                        {" "}
                        <input
                          type="number"
                          className="form-control"
                          id="cst"
                          name="cst"
                          autoComplete="off"
                          value={formData.cst}
                          onChange={handleInputChange}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-control"
                          id="cstamount"
                          name="cstamount"
                          autoComplete="off"
                          value={formData.cstamount}
                          onChange={handleInputChange}
                        />
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" />
                      <td />
                      <td />
                      <td>Net Amount ({formData.currency})</td>
                      <td>
                        {" "}
                        <input
                          type="number"
                          className="form-control"
                          id="net_amount"
                          name="net_amount"
                          autoComplete="off"
                          value={formData.net_amount}
                          onChange={handleInputChange}
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          {/* /.box-body */}
          {/* /.box-body */}
        </div>
        {/* /.box */}
        <div className="text-center entry-footer-actions" hidden={!showManualEntry} style={!showManualEntry ? { display: "none" } : undefined}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setpopup(true)}
          >
            Review &amp; Save Trip
          </button>
          <button type="button" onClick={() => {
            if ((ocrResult || ocrFile || isOcrLoading || manualFields.size > 0) && !savedRecordId && !window.confirm("Leave this trip? Unsaved information will be lost.")) return;
            navigate(-1);
          }} className="btn btn-outline-secondary">
            Back
          </button>
        </div>
      </section>

      {popup && (
        <div
          className="modal show trip-save-review"
          ref={tripSaveDialogRef}
          style={{ display: "block" }}
          tabIndex={-1}
          role="dialog"
          aria-labelledby="trip-save-title"
          aria-modal="true"
        >
          <div
            className="modal-dialog trip-save-dialog"
            role="document"
          >
            <div className="modal-content">
              <div className="modal-header">
                <div className="trip-save-heading">
                  <p className="trip-save-eyebrow">TRIP REVIEW · FINAL CHECK</p>
                  <h2 className="modal-title" id="trip-save-title">Review route and save trip</h2>
                  <p className="trip-save-subtitle">Verify the appointment, route, cost and margin before saving.</p>
                </div>
                <button
                  type="button"
                  className="close"
                  data-dismiss="modal"
                  aria-label="Close"
                  onClick={() => setpopup(false)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="modal-body">
                <nav className="trip-save-progress" aria-label="Trip save review stages">
                  <span className="is-complete"><b>1</b>Trip summary</span>
                  <span className="is-active"><b>2</b>Route &amp; costs</span>
                  <span><b>3</b>Save or dispatch</span>
                </nav>
                <TripSaveSummary formData={formData} broker={resolvedBrokerDisplay} carrier={resolvedCarrierDisplay} pickupFacility={resolvedPickupFacility} deliveryFacility={resolvedDeliveryFacility} equipment={formData.trailortype || shipments?.[0]?.trailortype} currency={resolvedCurrencyDisplay || formData.currency}/>
                <div className="trip-save-workspace">
                <section className="trip-save-route" aria-label="Route planning and expenses">
                <header className="trip-save-panel-header"><div><span>ROUTE REVIEW</span><h3>Distance, tolls &amp; expenses</h3></div><span className="trip-save-panel-badge">MileMaker / Google</span></header>
                <Distancepopup
                  compact
                  key={`${formData.pickup_address}|${formData.delivery_address}|${stops.length}`}
                  closePopup={() => setpopup(false)}
                  places1={formData.pickup_address}
                  places2={formData.delivery_address}
                  places3={stops}
                  onRouteCalculated={(info) =>
                    setRouteCalcMetrics({
                      origin: info?.origin || null,
                      destination: info?.destination || null,
                      routePath: Array.isArray(info?.routePath) ? info.routePath : [],
                      distanceMiles: info?.distanceMiles ? String(info.distanceMiles) : "",
                      tolls: info?.cost !== undefined && info?.cost !== null ? String(info.cost) : "0",
                      source: info?.distanceUnit ? `Route (${info.distanceUnit})` : "MileMaker / Google",
                    })
                  }
                />
                </section>
                <TripWeatherPanel
                  route={routeCalcMetrics}
                  pickupDate={formData.pickupdate}
                  deliveryDate={formData.deliverydate}
                />
                <section className="trip-save-profit" aria-label="Trip profitability estimate">
                <header className="trip-save-panel-header"><div><span>FINANCIAL REVIEW</span><h3>Profitability estimate</h3></div><span className="trip-save-panel-badge">Planning only</span></header>
                <TripProfitabilityCalculator
                  initialRevenue={formData.rate || formData.gross_amount || formData.net_amount || ""}
                  initialLoadedMiles={routeCalcMetrics.distanceMiles}
                  initialTolls={routeCalcMetrics.tolls}
                  initialCurrency={resolvedCurrencyDisplay || formData.currency || "CAD"}
                  companyName={formData.company}
                  onEstimateChange={(draft) => {
                    estimateSnapshotRef.current = draft;
                  }}
                />
                </section>
                </div>
              </div>
              <div className="modal-footer">
                {saveError && <div className="trip-save-error"><Alert tone="danger" title="Trip save failed">{saveError}</Alert></div>}
                <p className="trip-save-footer-hint"><strong>Final check:</strong> route, rate, expenses and documents have been reviewed.</p>
                <div className="trip-save-footer-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    data-dismiss="modal"
                    onClick={() => setpopup(false)}
                  >
                    Back to review
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleonSubmit}
                    disabled={isSubmitting || Boolean(ocrResult && savedRecordId)}
                  >
                    {isSubmitting ? "Saving..." : "Save Trip"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={handleSaveAndAssign}
                    disabled={isSubmitting}
                  >
                    Save &amp; Assign Dispatch
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {popup1 && (
        // eslint-disable-next-line react/jsx-no-undef
        <Linkddstop setpopup1={setpopup1} popup1={popup1} />
      )}
    </div>
  );
};

export default Createtrips;
