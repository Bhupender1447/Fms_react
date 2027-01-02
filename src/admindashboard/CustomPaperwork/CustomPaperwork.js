import { useCustomsAccount } from '../borderconnect/useCustomsWorkspace';
import { Select, Alert } from '../../design-system/components';
import React, { useState, useEffect, useMemo, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import AssignForm from "./AssignForm";
import CustomsPageHeader from '../borderconnect/CustomsPageHeader';

const DOC_TYPES = [
  "Commercial Invoice",
  "Bill of Lading",
  "Packing List",
  "Certificate of Origin",
  "Customs Invoice (B3 / CI1)",
  "POD",
  "BOL",
  "Other",
];

const PaperThumb = ({ doc, onPreview }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [mime, setMime] = useState("");
  const [failed, setFailed] = useState(false);

  const needsAuth =
    Boolean(doc.requires_auth) ||
    String(doc.custom_paper || "").includes("maps/trip/document/");

  useEffect(() => {
    let active = true;
    let createdUrl = null;
    setFailed(false);
    setBlobUrl(null);
    if (!doc.custom_paper || !needsAuth) return undefined;

    axios
      .get(doc.custom_paper, { responseType: "blob", withCredentials: true })
      .then((res) => {
        if (!active) return;
        const type = res.data?.type || "";
        setMime(type);
        createdUrl = URL.createObjectURL(res.data);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc.custom_paper, needsAuth]);

  const src = needsAuth ? blobUrl : doc.custom_paper;
  const isPdf =
    mime.includes("pdf") ||
    String(doc.custom_paper || "").toLowerCase().endsWith(".pdf");

  if (!doc.custom_paper) return <span className="text-muted small">—</span>;
  if (failed) {
    return (
      <a
        href={doc.custom_paper}
        target="_blank"
        rel="noreferrer"
        className="btn btn-outline-secondary btn-sm"
      >
        Open
      </a>
    );
  }
  if (needsAuth && !src) {
    return <span className="text-muted small">Loading...</span>;
  }
  if (isPdf) {
    return (
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        onClick={() => onPreview(src, true, doc)}
      >
        View PDF
      </button>
    );
  }
  return (
    <img
      src={src}
      alt={doc.type || "Paperwork"}
      style={{
        width: "60px",
        height: "60px",
        objectFit: "cover",
        cursor: "pointer",
        borderRadius: "4px",
        border: "1px solid #dee2e6",
      }}
      onClick={() => onPreview(src, false, doc)}
    />
  );
};

const CustomPaperwork = ({ accountId }) => {
  const api = useMemo(() => ({
    get: (url, config = {}) => axios.get(url, { ...config, withCredentials: true, params: { ...config.params, account_id: accountId } }),
    post: async (url, body, config = {}) => {
      const { data } = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true });
      if (!data?.token) throw new Error("A valid request token is required. Reload and try again.");
      return axios.post(url, body, { ...config, withCredentials: true, params: { ...config.params, account_id: accountId }, headers: { ...config.headers, "X-IFM-CSRF": data.token } });
    }
  }), [accountId]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const defaultUserId = "";

  const [paperworkList, setPaperworkList] = useState([]);
  const [formData, setFormData] = useState({
    id: "",
    driver_id: "",
    broker_id: "",
    forward_date: todayStr,
    upload_date: todayStr,
    user_id: defaultUserId,
    custom_paper: null,
    trip_id: "",
    type: "",
  });
  const [showModal, setShowModal] = useState(false);
  const [isUpdate, setIsUpdate] = useState(false);
  const [brokers, setBrokers] = useState([]);
  const [previewState, setPreviewState] = useState({ url: null, isPdf: false, doc: null });
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [trips, setTrips] = useState([]);
  const [selectedTripFilter, setSelectedTripFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrState, setOcrState] = useState("NOT_RUN");
  const [ocrExtractedJson, setOcrExtractedJson] = useState(null);
  const [missingByTrip, setMissingByTrip] = useState({});
  const [ocrEditDoc, setOcrEditDoc] = useState(null);
  const [ocrEditForm, setOcrEditForm] = useState({ type: "", order_id: "", trip_id: "", review_status: "VERIFIED", review_note: "", extracted_text: "" });
  const [savingOcrEdit, setSavingOcrEdit] = useState(false);

  const fetchDrivers = useCallback(async () => {
    try {
      const res = await api.get(`${BASE_URL}api/fetchdriversProductData`, {
        withCredentials: true,
      });
      if (Array.isArray(res.data)) {
        setDrivers(res.data);
      }
    } catch (err) {
      console.error("Error fetching drivers:", err);
    }
  }, [api]);

  const fetchTrips = useCallback(async () => {
    try {
      const res = await api.get(`${BASE_URL}api/customs/sources`, {
        withCredentials: true,
      });
      setTrips(Array.isArray(res.data?.trips) ? res.data.trips : []);
    } catch (err) {
      console.error("Error fetching trips:", err);
    }
  }, [api]);

  const fetchPaperworks = useCallback(async () => {
    try {
      const res = await api.get(`${BASE_URL}api/listCustompapers`, {
        withCredentials: true,
      });
      const data = res.data;
      if (data?.status === "success") {
        setPaperworkList(Array.isArray(data.data) ? data.data : []);
        setMissingByTrip(data.missing_by_trip && typeof data.missing_by_trip === "object" ? data.missing_by_trip : {});
      }
    } catch (err) {
      console.error("Error fetching paperwork:", err);
    }
  }, [api]);

  const fetchBrokers = useCallback(async () => {
    try {
      const res = await api.get(`${BASE_URL}api/listBrokers`, {
        withCredentials: true,
      });
      const data = res.data;
      if (data?.status === "success") {
        setBrokers(Array.isArray(data.data) ? data.data : []);
      }
    } catch (err) {
      console.error("Error fetching brokers:", err);
    }
  }, [api]);

  useEffect(() => {
    fetchDrivers();
    fetchPaperworks();
    fetchTrips();
    fetchBrokers();
  }, [fetchDrivers, fetchPaperworks, fetchTrips, fetchBrokers]);

  const onClose = () => {
    setShowAssignModal(false);
    setSelectedDoc(null);
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: files ? files[0] : value,
    }));
  };

  const resetForm = () => {
    setFormData({
      id: "",
      driver_id: "",
      broker_id: "",
      forward_date: todayStr,
      upload_date: todayStr,
      user_id: defaultUserId,
      custom_paper: null,
      trip_id: "",
      type: "",
    });
    setOcrStatus("");
    setIsUpdate(false);
  };

  const handleOcrScan = async () => {
    if (!formData.custom_paper || !(formData.custom_paper instanceof File)) {
      alert("Please select a file first, then click Scan with OCR.");
      return;
    }
    setOcrLoading(true);
    setOcrStatus("Scanning document with OCR...");
    try {
      const fd = new FormData();
      fd.append("file", formData.custom_paper);
      fd.append("module_type", "custom_paperwork");
      fd.append(
        "prompt",
        'Extract customs/trip paperwork details into JSON with exact keys: {"document_type":"e.g. Commercial Invoice, Bill of Lading, Packing List, Certificate of Origin, Customs Invoice (B3 / CI1), POD, BOL","trip_id":"Trip ID like PTV_... or ISV_...","load_number":"Load number","order_number":"Order reference","broker_name":"Customs broker company name","driver_name":"Driver full name","upload_date":"YYYY-MM-DD","pars_paps_number":"PARS or PAPS or transaction number","port_of_entry":"Port of entry"}. Return ONLY JSON.'
      );
      const res = await api.post(
        `${BASE_URL}OCRController/simple_openai_process`,
        fd,
        { withCredentials: true }
      );
      const extracted = res.data?.gpt_response?.structured_json || {};
      if (!res.data?.success || !Object.keys(extracted).length) {
        setOcrState("FAILED");
        setOcrExtractedJson({ raw_error: res.data?.error || "No structured fields extracted" });
        setOcrStatus(res.data?.error || "OCR completed but no structured fields matched.");
        return;
      }
      setOcrState("PROCESSED");
      setOcrExtractedJson(extracted);

      const rawDocType = String(extracted.document_type || "").toLowerCase();
      const matchedType =
        DOC_TYPES.find((t) => rawDocType && t.toLowerCase().includes(rawDocType)) ||
        (rawDocType.includes("b3") || rawDocType.includes("ci1") || rawDocType.includes("custom")
          ? "Customs Invoice (B3 / CI1)"
          : rawDocType.includes("lading") || rawDocType.includes("bol")
            ? "Bill of Lading"
            : rawDocType.includes("pod") || rawDocType.includes("delivery")
              ? "POD"
              : rawDocType.includes("packing")
                ? "Packing List"
                : rawDocType.includes("origin")
                  ? "Certificate of Origin"
                  : rawDocType.includes("invoice")
                    ? "Commercial Invoice"
                    : "");

      const brokerName = String(extracted.broker_name || "").trim().toLowerCase();
      const matchedBroker = brokerName
        ? brokers.find((b) => String(b.Broker || "").toLowerCase().includes(brokerName) || brokerName.includes(String(b.Broker || "").toLowerCase()))
        : null;

      const driverName = String(extracted.driver_name || "").trim().toLowerCase();
      const matchedDriver = driverName
        ? drivers.find((d) => {
            const full = `${d.fname || ""} ${d.lname || ""}`.trim().toLowerCase();
            return full && (full.includes(driverName) || driverName.includes(full));
          })
        : null;

      const tripNeedles = [extracted.trip_id, extracted.load_number, extracted.order_number]
        .filter(Boolean)
        .map((s) => String(s).trim().toLowerCase());
      const matchedTrip = tripNeedles.length
        ? trips.find((t) =>
            [t.id, t.tmsTriptId, t.loadno, t.customer_orderno]
              .filter(Boolean)
              .some((v) => tripNeedles.some((n) => String(v).toLowerCase() === n || String(v).toLowerCase().includes(n)))
          )
        : null;

      const dateMatch = String(extracted.upload_date || "").match(/\d{4}-\d{2}-\d{2}/);

      setFormData((prev) => ({
        ...prev,
        type: matchedType || prev.type,
        broker_id: matchedBroker ? String(matchedBroker.id) : prev.broker_id,
        driver_id: matchedDriver ? String(matchedDriver.id) : prev.driver_id,
        trip_id: matchedTrip ? String(matchedTrip.id) : prev.trip_id,
        upload_date: dateMatch ? dateMatch[0] : prev.upload_date || todayStr,
      }));

      const highlights = [
        matchedType && `Type: ${matchedType}`,
        matchedBroker && `Broker: ${matchedBroker.Broker}`,
        matchedTrip && `Trip: ${matchedTrip.tmsTriptId || matchedTrip.loadno || matchedTrip.id}`,
        matchedDriver && `Driver: ${matchedDriver.fname} ${matchedDriver.lname}`,
        extracted.pars_paps_number && `PARS/PAPS: ${extracted.pars_paps_number}`,
      ].filter(Boolean);

      setOcrStatus(
        highlights.length
          ? `OCR extracted: ${highlights.join(" | ")}`
          : "OCR scan completed. Please verify fields below."
      );
    } catch (err) {
      setOcrState("FAILED");
      setOcrExtractedJson({ raw_error: err.response?.data?.error || err.message || "OCR request failed" });
      setOcrStatus(err.response?.data?.error || "OCR scan failed. You can still fill fields manually.");
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveOcrCorrection = async (e) => {
    e.preventDefault();
    if (!ocrEditDoc) return;
    setSavingOcrEdit(true);
    try {
      let parsedJson = ocrEditDoc.ocr_extracted_json || {};
      if (ocrEditForm.extracted_text.trim()) {
        try {
          parsedJson = JSON.parse(ocrEditForm.extracted_text);
        } catch {
          toast.error("Extracted JSON must be valid JSON.");
          setSavingOcrEdit(false);
          return;
        }
      }
      const res = await api.post(`${BASE_URL}api/custompaper/save-ocr`, {
        id: ocrEditDoc.id,
        expected_revision: ocrEditDoc.review_revision || 0,
        type: ocrEditForm.type,
        order_id: ocrEditForm.order_id || null,
        trip_id: ocrEditForm.trip_id || null,
        ocr_status: "CORRECTED",
        ocr_extracted_json: parsedJson,
        review_status: ocrEditForm.review_status,
        review_note: ocrEditForm.review_note,
      }, { withCredentials: true });
      if (res.data?.status === "success" || res.data?.status === true) {
        toast.success("OCR extraction & document review saved.");
        setOcrEditDoc(null);
        await fetchPaperworks();
      } else {
        toast.error(res.data?.message || "Failed to save OCR correction.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving OCR correction.");
    } finally {
      setSavingOcrEdit(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.custom_paper && !isUpdate) {
      alert("Please upload a document file.");
      return;
    }

    const fd = new FormData();
    fd.append("driver_id", formData.driver_id || "0");
    fd.append("broker_id", formData.broker_id || "0");
    const matchedTripRow = trips.find((t) => String(t.id) === String(formData.trip_id));
    if (matchedTripRow?.order_id) {
      fd.append("order_id", String(matchedTripRow.order_id));
    }
    fd.append("ocr_status", ocrState);
    if (ocrExtractedJson) {
      fd.append("ocr_extracted_json", JSON.stringify(ocrExtractedJson));
    }
    fd.append("forward_date", formData.forward_date || formData.upload_date || todayStr);
    fd.append("upload_date", formData.upload_date || todayStr);
    fd.append("user_id", formData.user_id || defaultUserId);
    fd.append("trip_id", formData.trip_id || "0");
    fd.append("type", formData.type || "Customs Paperwork");

    if (formData.custom_paper) fd.append("custom_paper", formData.custom_paper);

    if (isUpdate) {
      fd.append("id", formData.id);
      if (!formData.custom_paper) {
        const oldFile = paperworkList.find((p) => p.id === formData.id)?.custom_paper || "";
        fd.append("old_custom_paper", oldFile);
      }
    }

    try {
      const res = await api.post(
        isUpdate ? `${BASE_URL}api/updateCustompaper` : `${BASE_URL}api/addCustompaper`,
        fd,
        { withCredentials: true }
      );
      const data = res.data;
      if (data?.status === "success") {
        alert(data.message);
        fetchPaperworks();
        resetForm();
        setShowModal(false);
      } else {
        alert("Error: " + (data?.message || "Failed to save paperwork."));
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to save paperwork.");
    }
  };

  const findTripForDoc = (doc) => {
    const keys = [doc.trip_id, doc.tms_trip_id, doc.loadno]
      .filter((k) => k !== undefined && k !== null && String(k).trim() !== "" && String(k) !== "0")
      .map((k) => String(k).trim());
    return trips.find((t) =>
      keys.some((k) => String(t.id) === k || String(t.tmsTriptId) === k || String(t.loadno) === k)
    );
  };

  const filteredDocs = paperworkList.filter((doc) => {
    if (sourceFilter !== "ALL" && String(doc.source || "MANUAL") !== sourceFilter) {
      return false;
    }
    if (!selectedTripFilter) return true;
    const selectedTrip = trips.find((t) => String(t.id) === String(selectedTripFilter));
    return (
      String(doc.trip_id) === String(selectedTripFilter) ||
      (selectedTrip?.tmsTriptId && String(doc.tms_trip_id) === String(selectedTrip.tmsTriptId)) ||
      (selectedTrip?.loadno && String(doc.loadno) === String(selectedTrip.loadno))
    );
  });

  const groupedEntries = (() => {
    const map = new Map();
    filteredDocs.forEach((doc) => {
      const tripInfo = findTripForDoc(doc);
      const key =
        tripInfo?.id
          ? `trip_${tripInfo.id}`
          : doc.tms_trip_id && String(doc.tms_trip_id) !== "0"
            ? `tms_${doc.tms_trip_id}`
            : doc.trip_id && String(doc.trip_id) !== "0"
              ? `id_${doc.trip_id}`
              : "unassigned";
      if (!map.has(key)) {
        map.set(key, { key, tripInfo, docs: [], maxTs: 0 });
      }
      const grp = map.get(key);
      grp.docs.push(doc);
      const ts = Number(doc.sort_ts) || (doc.upload_date ? Date.parse(doc.upload_date) / 1000 : 0) || 0;
      if (ts > grp.maxTs) grp.maxTs = ts;
    });

    const groups = Array.from(map.values());
    groups.forEach((g) => {
      g.docs.sort((a, b) => {
        const ta = Number(a.sort_ts) || (a.upload_date ? Date.parse(a.upload_date) / 1000 : 0) || 0;
        const tb = Number(b.sort_ts) || (b.upload_date ? Date.parse(b.upload_date) / 1000 : 0) || 0;
        return tb - ta;
      });
    });
    groups.sort((a, b) => {
      if (a.key === "unassigned" && b.key !== "unassigned") return 1;
      if (b.key === "unassigned" && a.key !== "unassigned") return -1;
      return b.maxTs - a.maxTs;
    });
    return groups;
  })();

  return (
    <div className="content-wrapper p-3 p-md-4" style={{ minHeight: 440 }}>
      <CustomsPageHeader title="Customs Paperwork">Upload originals, preserve OCR extraction and link customs documents to saved orders and trips.</CustomsPageHeader>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3 p-3 bg-light border rounded">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="btn btn-success"
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
          >
            + Add New Paperwork
          </button>
          <div className="btn-group btn-group-sm" role="group" aria-label="Document source filter">
            {[
              { id: "ALL", label: `All (${paperworkList.length})` },
              { id: "APP", label: "Driver App Uploads" },
              { id: "MANUAL", label: "Customs / Manual" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn ${sourceFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setSourceFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="d-flex align-items-center gap-2" style={{ minWidth: 260, maxWidth: "100%" }}>
          <label className="mb-0 text-nowrap fw-semibold">Filter by Trip:</label>
          <select
            className="form-select"
            style={{ minWidth: 220, maxWidth: 420 }}
            value={selectedTripFilter}
            onChange={(e) => setSelectedTripFilter(e.target.value)}
          >
            <option value="">-- All Trips --</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tmsTriptId || t.customer_orderno} {t.loadno ? `(Load #${t.loadno})` : ""} - {t.pickup_address} to {t.delivery_address}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-bordered align-middle">
          <thead className="table-light">
            <tr>
              <th>Trip / Order</th>
              <th>Source</th>
              <th>Driver</th>
              <th>Broker / Company</th>
              <th>Document Type</th>
              <th>File</th>
              <th>Upload Date</th>
              <th>Forward Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {groupedEntries.length === 0 ? (
              <tr>
                <td colSpan="9" className="text-center py-4 text-muted">
                  No documents found
                </td>
              </tr>
            ) : (
              groupedEntries.map(({ key, tripInfo, docs }) => {
                const sample = docs[0] || {};
                const tripLabel = tripInfo
                  ? `${tripInfo.tmsTriptId || tripInfo.customer_orderno}${tripInfo.loadno ? ` (Load #${tripInfo.loadno})` : ""} — ${tripInfo.pickup_address || ""} to ${tripInfo.delivery_address || ""}`
                  : sample.tms_trip_id
                    ? `${sample.tms_trip_id}${sample.loadno ? ` (Load #${sample.loadno})` : ""} — ${sample.pickup_address || ""} to ${sample.delivery_address || ""}`
                    : "Unassigned / General";

                return (
                  <React.Fragment key={key}>
                    <tr className="table-secondary">
                      <td colSpan="9" className="fw-bold">
                        Trip: {tripLabel} <span className="badge bg-dark ms-2">{docs.length}</span>
                        {(() => {
                          const miss = missingByTrip[sample.tms_trip_id] || missingByTrip[tripInfo?.tmsTriptId] || [];
                          return miss.length > 0 ? (
                            <span className="badge bg-danger ms-2">Missing: {miss.join(", ")}</span>
                          ) : null;
                        })()}
                      </td>
                    </tr>
                    {docs.map((doc) => {
                      const localDriver = drivers.find((d) => String(d.id) === String(doc.driver_id));
                      const driverDisplay =
                        doc.driver_name && doc.driver_name !== "Unknown Driver"
                          ? doc.driver_name
                          : localDriver
                            ? `${localDriver.fname} ${localDriver.lname}`
                            : "Unknown Driver";

                      const localBroker = brokers.find((b) => String(b.id) === String(doc.broker_id));
                      const brokerDisplay =
                        doc.broker_name && doc.broker_name !== "Unknown Broker"
                          ? doc.broker_name
                          : localBroker
                            ? localBroker.Broker
                            : "Unknown Broker";

                      return (
                        <tr key={doc.id}>
                          <td>
                            <div className="fw-semibold">
                              {doc.tms_trip_id || tripInfo?.tmsTriptId || tripInfo?.customer_orderno || "N/A"}
                            </div>
                            {(doc.loadno || tripInfo?.loadno) && (
                              <div className="small text-muted">Load #{doc.loadno || tripInfo?.loadno}</div>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${doc.source === "APP" ? "bg-info text-dark" : "bg-secondary"}`}>
                              {doc.source === "APP" ? "Driver App" : "Customs / Manual"}
                            </span>
                          </td>
                          <td>{driverDisplay}</td>
                          <td>{brokerDisplay}</td>
                          <td>
                            <div>{doc.type}</div>
                            {doc.remarks && <div className="small text-muted">{doc.remarks}</div>}
                            {doc.ocr_status && doc.ocr_status !== "NOT_RUN" && (
                              <div className="mt-1">
                                <span className={`badge ${doc.ocr_status === "FAILED" ? "bg-danger" : doc.ocr_status === "CORRECTED" ? "bg-success" : "bg-info text-dark"}`}>
                                  OCR: {doc.ocr_status}
                                </span>
                              </div>
                            )}
                          </td>
                          <td>
                            <PaperThumb
                              doc={doc}
                              onPreview={(url, isPdf, clickedDoc) => {
                                setPreviewState({ url, isPdf, doc: clickedDoc });
                                setShowPreviewModal(true);
                              }}
                            />
                          </td>
                          <td>{doc.upload_date || "—"}</td>
                          <td>{doc.forward_date || "—"}</td>
                          <td className="d-flex flex-wrap gap-1">
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => {
                                setSelectedTripId(doc.tms_trip_id || doc.trip_id);
                                setSelectedDoc(doc);
                                setShowAssignModal(true);
                              }}
                            >
                              Assign / Email
                            </button>
                            {doc.source !== "APP" && (
                              <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                onClick={() => {
                                  setOcrEditDoc(doc);
                                  let prettyJson = "";
                                  if (doc.ocr_extracted_json) {
                                    prettyJson = typeof doc.ocr_extracted_json === "string"
                                      ? doc.ocr_extracted_json
                                      : JSON.stringify(doc.ocr_extracted_json, null, 2);
                                  }
                                  setOcrEditForm({
                                    type: doc.type || "",
                                    order_id: doc.order_id || "",
                                    trip_id: doc.trip_id || "",
                                    review_status: doc.review_status || "VERIFIED",
                                    review_note: doc.review_note || "",
                                    extracted_text: prettyJson || "{\n  \"document_type\": \"" + (doc.type || "") + "\"\n}",
                                  });
                                }}
                              >
                                Verify OCR
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1050 }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">{isUpdate ? "Update" : "Add"} Paperwork (with OCR)</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleSubmit}>
                  <div className="mb-3 p-2 border rounded bg-light">
                    <label className="form-label fw-semibold">1. Upload Document &amp; Optional OCR Auto-Fill</label>
                    <div className="input-group">
                      <input
                        type="file"
                        name="custom_paper"
                        accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
                        onChange={handleChange}
                        className="form-control"
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleOcrScan}
                        disabled={ocrLoading}
                      >
                        {ocrLoading ? "Scanning OCR..." : "Scan Paperwork (OCR)"}
                      </button>
                    </div>
                    {ocrStatus && <div className="small text-info mt-1">{ocrStatus}</div>}
                  </div>

                  <div className="row g-2">
                    <div className="col-md-6">
                      <label className="form-label small mb-1">Driver</label>
                      <select
                        className="form-select"
                        name="driver_id"
                        value={formData.driver_id}
                        onChange={handleChange}
                      >
                        <option value="">-- Select Driver --</option>
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.fname} {d.lname} {d.company ? `(${d.company})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small mb-1">Broker</label>
                      <select
                        className="form-select"
                        name="broker_id"
                        value={formData.broker_id}
                        onChange={handleChange}
                      >
                        <option value="">-- Select Broker --</option>
                        {brokers.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.Broker}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small mb-1">Trip / Load</label>
                      <select
                        className="form-select"
                        name="trip_id"
                        value={formData.trip_id}
                        onChange={handleChange}
                      >
                        <option value="">-- Select Trip --</option>
                        {trips.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.tmsTriptId || t.customer_orderno} {t.loadno ? `(Load #${t.loadno})` : ""} ({t.pickup_address})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small mb-1">Document Type</label>
                      <select
                        className="form-select"
                        name="type"
                        value={formData.type}
                        onChange={handleChange}
                      >
                        <option value="">-- Select Type --</option>
                        {DOC_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small mb-1">Upload Date</label>
                      <input type="date" name="upload_date" value={formData.upload_date} onChange={handleChange} className="form-control" />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small mb-1">Forward Date</label>
                      <input type="date" name="forward_date" value={formData.forward_date} onChange={handleChange} className="form-control" />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small mb-1">User ID</label>
                      <input type="text" placeholder="User ID" name="user_id" value={formData.user_id} onChange={handleChange} className="form-control" />
                    </div>
                  </div>

                  <div className="modal-footer px-0 pb-0 mt-3">
                    <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                    <button type="submit" className="btn btn-success">{isUpdate ? "Update" : "Add"}</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPreviewModal && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.6)", zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {previewState.doc?.type || "Document Preview"} {previewState.doc?.tms_trip_id ? `— ${previewState.doc.tms_trip_id}` : ""}
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowPreviewModal(false)}></button>
              </div>
              <div className="modal-body text-center">
                {previewState.isPdf ? (
                  <iframe
                    src={previewState.url}
                    title="PDF Preview"
                    style={{ width: "100%", height: "75vh", border: "none" }}
                  />
                ) : (
                  <img
                    src={previewState.url}
                    alt="Preview"
                    style={{ width: "100%", height: "auto", maxHeight: "80vh", objectFit: "contain" }}
                  />
                )}
              </div>
              <div className="modal-footer">
                {previewState.url && (
                  <a href={previewState.url} download={`paperwork_${previewState.doc?.id || "doc"}`} className="btn btn-primary btn-sm">
                    Download
                  </a>
                )}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPreviewModal(false)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAssignModal && (
        <AssignForm accountId={accountId} onClose={onClose} selectedTripId={selectedTripId} selectedDoc={selectedDoc} />
      )}

      {ocrEditDoc && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1065 }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Verify &amp; Correct OCR / Paperwork (#{ocrEditDoc.id})</h5>
                <button type="button" className="btn-close" onClick={() => setOcrEditDoc(null)} />
              </div>
              <form onSubmit={handleSaveOcrCorrection}>
                <div className="modal-body">
                  <div className="row g-2 mb-2">
                    <div className="col-md-4">
                      <label className="form-label small">Document Type</label>
                      <select className="form-select form-select-sm" value={ocrEditForm.type} onChange={(e) => setOcrEditForm((p) => ({ ...p, type: e.target.value }))}>
                        <option value="">-- Select --</option>
                        {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Trip</label>
                      <select className="form-select form-select-sm" value={ocrEditForm.trip_id} onChange={(e) => setOcrEditForm((p) => ({ ...p, trip_id: e.target.value }))}>
                        <option value="">-- Unlinked --</option>
                        {trips.map((t) => <option key={t.id} value={t.id}>{t.tmsTriptId || t.loadno || `Trip #${t.id}`}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Review Status</label>
                      <select className="form-select form-select-sm" value={ocrEditForm.review_status} onChange={(e) => setOcrEditForm((p) => ({ ...p, review_status: e.target.value }))}>
                        <option value="VERIFIED">VERIFIED</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="NEEDS_CORRECTION">NEEDS_CORRECTION</option>
                        <option value="PENDING">PENDING</option>
                      </select>
                    </div>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Extracted OCR JSON Data</label>
                    <textarea
                      className="form-control font-monospace"
                      rows={6}
                      value={ocrEditForm.extracted_text}
                      onChange={(e) => setOcrEditForm((p) => ({ ...p, extracted_text: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="customs-document-review-note" className="form-label small">Review Note (10–500 characters)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      id="customs-document-review-note" minLength={10} maxLength={500} required
                      value={ocrEditForm.review_note}
                      onChange={(e) => setOcrEditForm((p) => ({ ...p, review_note: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOcrEditDoc(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={savingOcrEdit}>
                    {savingOcrEdit ? "Saving..." : "Save OCR Verification"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function CustomsPaperworkWorkspace() {
  const context = useCustomsAccount();
  return <>
    <div className="content-wrapper customs-workspace" style={{ paddingBottom: 0 }}>
      <Select label="Company account" value={context.account} onChange={event => context.setAccount(event.target.value)}><option value="">Choose a company</option>{context.accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</Select>
      {context.error && <Alert tone="danger" title="Paperwork unavailable">{context.error}</Alert>}
      {!context.account && <><CustomsPageHeader title="Customs Paperwork" /><p>Choose an authorized company to view and upload its documents.</p></>}
    </div>
    {context.account && <CustomPaperwork key={context.account} accountId={context.account} />}
  </>;
}
