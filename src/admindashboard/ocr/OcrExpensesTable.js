import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";

const EMPTY_FORM = {
  id: "",
  category: "GENERAL",
  sub_category: "General Operating",
  invoice_number: "",
  invoice_date: new Date().toISOString().slice(0, 10),
  due_date: "",
  po_number: "",
  vendor_name: "",
  vendor_phone: "",
  vendor_email: "",
  vendor_address: "",
  vendor_tax_id: "",
  asset_type: "NONE",
  truck_id: "",
  trailer_id: "",
  vehicle_unit: "",
  odometer_reading: "",
  odometer_unit: "km",
  engine_hours: "",
  currency: "CAD",
  subtotal: "",
  tax_amount: "",
  total_amount: "",
  payment_status: "PAID",
  payment_method: "Card",
  amount_paid: "",
  balance_due: "",
  jurisdiction: "ON",
  fuel_type: "Diesel",
  fuel_quantity: "",
  fuel_unit: "L",
  fuel_ppu: "",
  parts_cost: "",
  labour_cost: "",
  tire_cost: "",
  repair_summary: "",
  schedule_id: "",
  notes: "",
  line_items: [],
};

const CATEGORY_LABELS = {
  FUEL: "Fuel",
  REPAIR: "Repair & Maint.",
  TIRE: "Tires & Align.",
  GENERAL: "General Expense",
};

function categoryBadgeClass(cat) {
  if (cat === "FUEL") return "label label-info";
  if (cat === "REPAIR") return "label label-warning";
  if (cat === "TIRE") return "label label-primary";
  return "label label-default";
}

function statusBadgeClass(status) {
  if (status === "VERIFIED") return "label label-success";
  if (status === "PENDING_REVIEW") return "label label-warning";
  if (status === "REJECTED") return "label label-danger";
  return "label label-default";
}

const OcrExpensesTable = ({ embedded = false }) => {
  const [invoices, setInvoices] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [payables, setPayables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [searchText, setSearchText] = useState("");

  // Upload & Raw Text fallback
  const [uploadFile, setUploadFile] = useState(null);
  const [rawTextFallback, setRawTextFallback] = useState("");
  const [showRawTextBox, setShowRawTextBox] = useState(false);

  // Verification / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [activeInvoiceMeta, setActiveInvoiceMeta] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}api/expense-ocr/invoices`, {
        withCredentials: true,
      });
      if (res.data?.status) {
        setInvoices(res.data.invoices || []);
        setTrucks(res.data.trucks || []);
        setTrailers(res.data.trailers || []);
        setSchedules(res.data.schedules || []);
        setPayables(res.data.payables || []);
      }
    } catch (err) {
      console.error("Failed to load OCR expense invoices:", err);
      toast.error(err.response?.data?.message || "Could not load expense invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openVerifyModal = (inv) => {
    const ext = inv.verified_json || inv.extracted_json || {};
    setActiveInvoiceMeta(inv);
    setEditForm({
      id: inv.id || "",
      category: inv.category || "GENERAL",
      sub_category: inv.sub_category || "General Operating",
      invoice_number: inv.invoice_number || "",
      invoice_date: inv.invoice_date || new Date().toISOString().slice(0, 10),
      due_date: inv.due_date || "",
      po_number: inv.po_number || "",
      vendor_name: inv.vendor_name || "",
      vendor_phone: inv.vendor_phone || "",
      vendor_email: inv.vendor_email || "",
      vendor_address: inv.vendor_address || "",
      vendor_tax_id: inv.vendor_tax_id || "",
      asset_type: inv.asset_type || (inv.truck_id ? "TRUCK" : inv.trailer_id ? "TRAILER" : "NONE"),
      truck_id: inv.truck_id ? String(inv.truck_id) : "",
      trailer_id: inv.trailer_id ? String(inv.trailer_id) : "",
      vehicle_unit: inv.vehicle_unit || "",
      odometer_reading: inv.odometer_reading ? String(inv.odometer_reading) : "",
      odometer_unit: inv.odometer_unit || "km",
      engine_hours: inv.engine_hours ? String(inv.engine_hours) : "",
      currency: inv.currency || "CAD",
      subtotal: inv.subtotal ? String(inv.subtotal) : "",
      tax_amount: inv.tax_amount ? String(inv.tax_amount) : "",
      total_amount: inv.total_amount ? String(inv.total_amount) : "",
      payment_status: inv.payment_status || "PAID",
      payment_method: inv.payment_method || "Card",
      amount_paid: inv.amount_paid ? String(inv.amount_paid) : "",
      balance_due: inv.balance_due ? String(inv.balance_due) : "",
      jurisdiction: inv.jurisdiction || "ON",
      fuel_type: inv.fuel_type || "Diesel",
      fuel_quantity: inv.fuel_quantity ? String(inv.fuel_quantity) : "",
      fuel_unit: inv.fuel_unit || "L",
      fuel_ppu: inv.fuel_ppu ? String(inv.fuel_ppu) : "",
      parts_cost: inv.parts_cost ? String(inv.parts_cost) : "",
      labour_cost: inv.labour_cost ? String(inv.labour_cost) : "",
      tire_cost: inv.tire_cost ? String(inv.tire_cost) : "",
      repair_summary: inv.repair_summary || "",
      schedule_id: ext.schedule_id ? String(ext.schedule_id) : "",
      notes: inv.notes || "",
      line_items: Array.isArray(ext.line_items) ? ext.line_items : [],
    });
    setModalOpen(true);
  };

  const openManualModal = () => {
    setActiveInvoiceMeta(null);
    setEditForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const handleUploadScan = async (e) => {
    e.preventDefault();
    if (!uploadFile && !rawTextFallback.trim()) {
      toast.warning("Select an invoice PDF/image or paste invoice text.");
      return;
    }
    setScanning(true);
    try {
      const fd = new FormData();
      if (uploadFile) fd.append("file", uploadFile);
      if (rawTextFallback.trim()) fd.append("raw_text", rawTextFallback.trim());
      const res = await axios.post(`${BASE_URL}ocr/invoice_scan`, fd, {
        withCredentials: true,
      });
      if (res.data?.status && res.data?.invoice) {
        toast.success(res.data.message || "Invoice scanned.");
        setUploadFile(null);
        setRawTextFallback("");
        await loadData();
        openVerifyModal(res.data.invoice);
      } else {
        toast.error(res.data?.error || "Could not extract invoice.");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || "Invoice OCR scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleVerifySave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let res;
      if (editForm.id) {
        res = await axios.post(`${BASE_URL}api/expense-ocr/verify`, editForm, {
          withCredentials: true,
        });
      } else {
        res = await axios.post(
          `${BASE_URL}api/expense-ocr/create`,
          { ...editForm, verify_immediately: true },
          { withCredentials: true }
        );
      }
      if (res.data?.status) {
        toast.success(res.data.message || "Invoice verified and modules updated.");
        if (res.data.odometer_sync?.skip_reason) {
          toast.info(res.data.odometer_sync.skip_reason);
        }
        setModalOpen(false);
        await loadData();
      } else {
        toast.error(res.data?.message || "Verification failed.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving verified invoice.");
    } finally {
      setSaving(false);
    }
  };

  const addLineItem = () => {
    setEditForm((prev) => ({
      ...prev,
      line_items: [
        ...(prev.line_items || []),
        { item_type: prev.category === "TIRE" ? "TIRE" : "PART", description: "", part_number: "", qty: 1, unit_cost: 0, line_total: 0 },
      ],
    }));
  };

  const updateLineItem = (idx, field, value) => {
    setEditForm((prev) => {
      const next = [...(prev.line_items || [])];
      const item = { ...next[idx], [field]: value };
      if (field === "qty" || field === "unit_cost") {
        item.line_total = Number(((Number(item.qty) || 0) * (Number(item.unit_cost) || 0)).toFixed(2));
      }
      next[idx] = item;
      return { ...prev, line_items: next };
    });
  };

  const removeLineItem = (idx) => {
    setEditForm((prev) => ({
      ...prev,
      line_items: prev.line_items.filter((_, i) => i !== idx),
    }));
  };

  const filteredInvoices = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (categoryFilter !== "ALL" && inv.category !== categoryFilter) return false;
      if (statusFilter !== "ALL" && inv.verification_status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && inv.payment_status !== paymentFilter) return false;
      if (assetFilter !== "ALL") {
        const [aType, aId] = assetFilter.split(":");
        if (aType === "TRUCK" && String(inv.truck_id || "") !== aId) return false;
        if (aType === "TRAILER" && String(inv.trailer_id || "") !== aId) return false;
      }
      if (q) {
        const hay = `${inv.invoice_number || ""} ${inv.vendor_name || ""} ${inv.vehicle_unit || ""} ${inv.repair_summary || ""} ${inv.sub_category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, categoryFilter, statusFilter, paymentFilter, assetFilter, searchText]);

  const kpis = useMemo(() => {
    const total = invoices.reduce((s, r) => s + (Number(r.total_amount) || 0), 0);
    const pendingReview = invoices.filter((r) => r.verification_status === "PENDING_REVIEW").length;
    const openPayables = payables.filter((p) => p.status !== "PAID").reduce((s, p) => s + (Number(p.balance_due) || 0), 0);
    const maintSynced = invoices.filter((r) => Number(r.linked_maintenance_id) > 0).length;
    const iftaSynced = invoices.filter((r) => Number(r.linked_ifta_fuel_id) > 0).length;
    return { total, pendingReview, openPayables, maintSynced, iftaSynced };
  }, [invoices, payables]);

  const assetSchedules = useMemo(() => {
    if (editForm.asset_type === "TRUCK" && editForm.truck_id) {
      return schedules.filter((s) => s.asset_type === "TRUCK" && String(s.asset_id) === String(editForm.truck_id));
    }
    if (editForm.asset_type === "TRAILER" && editForm.trailer_id) {
      return schedules.filter((s) => s.asset_type === "TRAILER" && String(s.asset_id) === String(editForm.trailer_id));
    }
    return [];
  }, [schedules, editForm.asset_type, editForm.truck_id, editForm.trailer_id]);

  const content = (
    <div className="iso-workspace">
      {/* KPI Summary Band */}
      <section className="iso-workspace-summary" aria-label="Invoice OCR Summary">
        <article className="iso-card">
          <span>Total Uploaded Invoices</span>
          <strong>{invoices.length} (${kpis.total.toFixed(2)})</strong>
        </article>
        <article className="iso-card">
          <span>Pending OCR Verification</span>
          <strong style={{ color: kpis.pendingReview > 0 ? "#d97706" : "#15803d" }}>{kpis.pendingReview}</strong>
        </article>
        <article className="iso-card">
          <span>Synced to Maintenance / IFTA</span>
          <strong>{kpis.maintSynced} Maint · {kpis.iftaSynced} IFTA</strong>
        </article>
        <article className="iso-card">
          <span>Unpaid Balance (Accounts Payable)</span>
          <strong style={{ color: kpis.openPayables > 0 ? "#dc2626" : "#15803d" }}>${kpis.openPayables.toFixed(2)}</strong>
        </article>
      </section>

      {/* Upload & Auto-OCR Box */}
      <div className="box box-primary" style={{ marginBottom: 18 }}>
        <div className="box-header with-border" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <h3 className="box-title" style={{ margin: 0 }}>Smart Invoice Upload &amp; Auto-OCR Routing</h3>
            <small className="text-muted">Upload once — extract vendor, vehicle, odometer, taxes &amp; payment; auto-sync Expenses, IFTA, Fleet Maintenance &amp; Accounts Payable without duplication.</small>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-default btn-sm" onClick={() => setShowRawTextBox((v) => !v)}>
              {showRawTextBox ? "Hide Text Paste" : "Paste Invoice Text"}
            </button>
            <button type="button" className="btn btn-success btn-sm" onClick={openManualModal}>
              + Manual Invoice
            </button>
          </div>
        </div>
        <div className="box-body">
          <form onSubmit={handleUploadScan} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.tiff,.webp"
              className="form-control"
              style={{ maxWidth: 360 }}
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            />
            <button type="submit" className="btn btn-primary" disabled={scanning}>
              {scanning ? "Extracting Invoice OCR..." : "Upload & Extract with OCR"}
            </button>
          </form>
          {showRawTextBox && (
            <textarea
              className="form-control"
              rows={4}
              style={{ marginTop: 10 }}
              placeholder="Paste invoice text here (optional fallback or testing without file upload)..."
              value={rawTextFallback}
              onChange={(e) => setRawTextFallback(e.target.value)}
            />
          )}
        </div>
      </div>

      {/* Filters + Invoices Table */}
      <div className="box">
        <div className="box-body">
          <div className="iso-workspace-filters">
            <div className="iso-field">
              <label className="iso-field__label">Search</label>
              <input
                type="text"
                className="iso-control"
                placeholder="Vendor, Invoice #, Unit #, Repair..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Category</label>
              <select className="iso-control" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="ALL">All Categories</option>
                <option value="FUEL">Fuel (IFTA + Expense)</option>
                <option value="REPAIR">Repair (Maintenance + Expense)</option>
                <option value="TIRE">Tire (Maintenance + Expense)</option>
                <option value="GENERAL">General Expense</option>
              </select>
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Verification</label>
              <select className="iso-control" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="VERIFIED">Verified &amp; Synced</option>
              </select>
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Payment</label>
              <select className="iso-control" value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
                <option value="ALL">All Payments</option>
                <option value="PAID">Paid</option>
                <option value="UNPAID">Unpaid (AP)</option>
                <option value="PARTIAL">Partial</option>
              </select>
            </div>
            <div className="iso-field">
              <label className="iso-field__label">Truck / Trailer</label>
              <select className="iso-control" value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)}>
                <option value="ALL">All Assets</option>
                {trucks.map((t) => (
                  <option key={`t-${t.id}`} value={`TRUCK:${t.id}`}>
                    Truck: {t.truckunitnumber || t.unitno || t.name || `#${t.id}`}
                  </option>
                ))}
                {trailers.map((tr) => (
                  <option key={`tr-${tr.id}`} value={`TRAILER:${tr.id}`}>
                    Trailer: {tr.trailor || tr.plateno || `#${tr.id}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <p>Loading expense invoices...</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered table-striped">
                <thead>
                  <tr>
                    <th>Date / Inv #</th>
                    <th>Vendor &amp; Category</th>
                    <th>Asset &amp; Odometer</th>
                    <th>Tax / Total</th>
                    <th>Payment</th>
                    <th>Connected Modules (Single Record)</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan="8" align="center">No expense invoices found. Upload an invoice above to extract automatically.</td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>
                          <strong>{inv.invoice_date || "—"}</strong>
                          <div className="text-muted" style={{ fontSize: 12 }}>
                            {inv.invoice_number ? `#${inv.invoice_number}` : `Draft #${inv.id}`}
                          </div>
                          {inv.duplicate_of_id ? (
                            <span className="label label-danger">Dup of #{inv.duplicate_of_id}</span>
                          ) : null}
                        </td>
                        <td>
                          <strong>{inv.vendor_name || "Unknown Vendor"}</strong>
                          <div style={{ marginTop: 4 }}>
                            <span className={categoryBadgeClass(inv.category)}>{CATEGORY_LABELS[inv.category] || inv.category}</span>{" "}
                            <small className="text-muted">{inv.sub_category}</small>
                          </div>
                          {inv.repair_summary && (
                            <div className="text-muted" style={{ fontSize: 12, marginTop: 3 }}>{inv.repair_summary}</div>
                          )}
                        </td>
                        <td>
                          {inv.vehicle_unit ? (
                            <strong>{inv.asset_type}: {inv.vehicle_unit}</strong>
                          ) : (
                            <span className="text-muted">Unassigned</span>
                          )}
                          <div className="text-muted" style={{ fontSize: 12 }}>
                            Odo: {inv.odometer_reading ? `${inv.odometer_reading} ${inv.odometer_unit || "km"}` : "—"}
                            {inv.engine_hours ? ` · ${inv.engine_hours} hrs` : ""}
                          </div>
                        </td>
                        <td>
                          <strong>{inv.currency || "CAD"} ${Number(inv.total_amount || 0).toFixed(2)}</strong>
                          <div className="text-muted" style={{ fontSize: 12 }}>
                            Sub: ${Number(inv.subtotal || 0).toFixed(2)} · Tax: ${Number(inv.tax_amount || 0).toFixed(2)}
                          </div>
                        </td>
                        <td>
                          <span className={inv.payment_status === "PAID" ? "label label-success" : "label label-danger"}>
                            {inv.payment_status}
                          </span>
                          {Number(inv.balance_due) > 0 && (
                            <div className="text-danger" style={{ fontSize: 12 }}>Due: ${Number(inv.balance_due).toFixed(2)}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {inv.linked_expense_id ? <span className="label label-default">Exp #{inv.linked_expense_id}</span> : null}
                            {inv.linked_ifta_fuel_id ? (
                              <Link to="/ifta/fuel" className="label label-info">IFTA Fuel #{inv.linked_ifta_fuel_id}</Link>
                            ) : null}
                            {inv.linked_maintenance_id ? (
                              <Link to="/maintenance/records" className="label label-warning">Maint #{inv.linked_maintenance_id}</Link>
                            ) : null}
                            {inv.linked_payable_id ? (
                              <Link to="/accountspayablereceivablelist" className="label label-danger">AP #{inv.linked_payable_id}</Link>
                            ) : null}
                            {!inv.linked_expense_id && <span className="text-muted">Awaiting verify</span>}
                          </div>
                        </td>
                        <td>
                          <span className={statusBadgeClass(inv.verification_status)}>{inv.verification_status}</span>
                        </td>
                        <td>
                          <button type="button" className="btn btn-primary btn-xs" onClick={() => openVerifyModal(inv)}>
                            {inv.verification_status === "VERIFIED" ? "Edit / Re-Sync" : "Verify & Sync"}
                          </button>
                          {inv.file_path && (
                            <a
                              href={`${BASE_URL}${inv.file_path}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-default btn-xs"
                              style={{ marginLeft: 4 }}
                            >
                              File
                            </a>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Verification & Correction Modal */}
      {modalOpen && (
        <div className="modal fade in" style={{ display: "block", backgroundColor: "rgba(15,23,42,0.55)", overflowY: "auto" }}>
          <div className="modal-dialog modal-lg" style={{ width: "92%", maxWidth: 960, margin: "24px auto" }}>
            <div className="modal-content">
              <div className="modal-header">
                <button type="button" className="close" onClick={() => setModalOpen(false)}>×</button>
                <h4 className="modal-title">
                  {editForm.id ? `Verify & Route Invoice #${editForm.id}` : "New Expense Invoice"}
                </h4>
              </div>
              <form onSubmit={handleVerifySave}>
                <div className="modal-body" style={{ maxHeight: "75vh", overflowY: "auto" }}>
                  {activeInvoiceMeta?.duplicate_of_id ? (
                    <div className="alert alert-warning">
                      Possible duplicate of Invoice #{activeInvoiceMeta.duplicate_of_id}. Verify invoice number &amp; date before syncing.
                    </div>
                  ) : null}

                  <div className="row">
                    <div className="col-md-3 form-group">
                      <label>Category</label>
                      <select
                        className="form-control"
                        value={editForm.category}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                      >
                        <option value="FUEL">FUEL (IFTA + Expense)</option>
                        <option value="REPAIR">REPAIR (Maintenance + Expense)</option>
                        <option value="TIRE">TIRE (Maintenance + Expense)</option>
                        <option value="GENERAL">GENERAL (Expense Category)</option>
                      </select>
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Sub-Category</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editForm.sub_category}
                        onChange={(e) => setEditForm({ ...editForm, sub_category: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Invoice #</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editForm.invoice_number}
                        onChange={(e) => setEditForm({ ...editForm, invoice_number: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3 form-group">
                      <label>Invoice Date *</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        value={editForm.invoice_date}
                        onChange={(e) => setEditForm({ ...editForm, invoice_date: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="row">
                    <div className="col-md-4 form-group">
                      <label>Vendor Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        value={editForm.vendor_name}
                        onChange={(e) => setEditForm({ ...editForm, vendor_name: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4 form-group">
                      <label>Vendor Address</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editForm.vendor_address}
                        onChange={(e) => setEditForm({ ...editForm, vendor_address: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4 form-group">
                      <label>Vendor Phone / Tax ID</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editForm.vendor_phone || editForm.vendor_tax_id}
                        onChange={(e) => setEditForm({ ...editForm, vendor_phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="row">
                    <div className="col-md-3 form-group">
                      <label>Asset Type</label>
                      <select
                        className="form-control"
                        value={editForm.asset_type}
                        onChange={(e) => setEditForm({ ...editForm, asset_type: e.target.value, truck_id: "", trailer_id: "" })}
                      >
                        <option value="NONE">None / Company General</option>
                        <option value="TRUCK">Truck</option>
                        <option value="TRAILER">Trailer</option>
                      </select>
                    </div>
                    <div className="col-md-3 form-group">
                      <label>{editForm.asset_type === "TRAILER" ? "Select Trailer" : "Select Truck"}</label>
                      {editForm.asset_type === "TRAILER" ? (
                        <select
                          className="form-control"
                          value={editForm.trailer_id}
                          onChange={(e) => setEditForm({ ...editForm, trailer_id: e.target.value })}
                        >
                          <option value="">-- Select Trailer --</option>
                          {trailers.map((tr) => (
                            <option key={tr.id} value={tr.id}>{tr.trailor || tr.plateno || `Trailer #${tr.id}`}</option>
                          ))}
                        </select>
                      ) : (
                        <select
                          className="form-control"
                          disabled={editForm.asset_type === "NONE"}
                          value={editForm.truck_id}
                          onChange={(e) => setEditForm({ ...editForm, truck_id: e.target.value })}
                        >
                          <option value="">-- Select Truck --</option>
                          {trucks.map((t) => (
                            <option key={t.id} value={t.id}>{t.truckunitnumber || t.unitno || t.name || `Truck #${t.id}`}</option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Odometer Reading</label>
                      <input
                        type="number"
                        step="0.01"
                        className="form-control"
                        value={editForm.odometer_reading}
                        onChange={(e) => setEditForm({ ...editForm, odometer_reading: e.target.value })}
                      />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Unit</label>
                      <select
                        className="form-control"
                        value={editForm.odometer_unit}
                        onChange={(e) => setEditForm({ ...editForm, odometer_unit: e.target.value })}
                      >
                        <option value="km">km</option>
                        <option value="mi">mi</option>
                      </select>
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Engine Hours</label>
                      <input
                        type="number"
                        step="0.1"
                        className="form-control"
                        value={editForm.engine_hours}
                        onChange={(e) => setEditForm({ ...editForm, engine_hours: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Taxes & Payment */}
                  <div className="row">
                    <div className="col-md-2 form-group">
                      <label>Currency</label>
                      <select className="form-control" value={editForm.currency} onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}>
                        <option value="CAD">CAD</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Subtotal</label>
                      <input type="number" step="0.01" className="form-control" value={editForm.subtotal} onChange={(e) => setEditForm({ ...editForm, subtotal: e.target.value })} />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Tax</label>
                      <input type="number" step="0.01" className="form-control" value={editForm.tax_amount} onChange={(e) => setEditForm({ ...editForm, tax_amount: e.target.value })} />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Total *</label>
                      <input type="number" step="0.01" required className="form-control" value={editForm.total_amount} onChange={(e) => setEditForm({ ...editForm, total_amount: e.target.value })} />
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Payment Status</label>
                      <select className="form-control" value={editForm.payment_status} onChange={(e) => setEditForm({ ...editForm, payment_status: e.target.value })}>
                        <option value="PAID">PAID</option>
                        <option value="UNPAID">UNPAID (Send to AP)</option>
                        <option value="PARTIAL">PARTIAL (Send to AP)</option>
                      </select>
                    </div>
                    <div className="col-md-2 form-group">
                      <label>Due Date</label>
                      <input type="date" className="form-control" value={editForm.due_date} onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })} />
                    </div>
                  </div>

                  {/* Fuel Details */}
                  {editForm.category === "FUEL" && (
                    <div className="well" style={{ padding: 12 }}>
                      <strong>IFTA Fuel Sync Details</strong>
                      <div className="row" style={{ marginTop: 8 }}>
                        <div className="col-md-3 form-group">
                          <label>Jurisdiction (State/Prov)</label>
                          <input type="text" maxLength={4} className="form-control" value={editForm.jurisdiction} onChange={(e) => setEditForm({ ...editForm, jurisdiction: e.target.value.toUpperCase() })} />
                        </div>
                        <div className="col-md-3 form-group">
                          <label>Quantity</label>
                          <input type="number" step="0.01" className="form-control" value={editForm.fuel_quantity} onChange={(e) => setEditForm({ ...editForm, fuel_quantity: e.target.value })} />
                        </div>
                        <div className="col-md-2 form-group">
                          <label>Unit</label>
                          <select className="form-control" value={editForm.fuel_unit} onChange={(e) => setEditForm({ ...editForm, fuel_unit: e.target.value })}>
                            <option value="L">Litres (L)</option>
                            <option value="GAL">Gallons (US)</option>
                          </select>
                        </div>
                        <div className="col-md-2 form-group">
                          <label>PPU</label>
                          <input type="number" step="0.0001" className="form-control" value={editForm.fuel_ppu} onChange={(e) => setEditForm({ ...editForm, fuel_ppu: e.target.value })} />
                        </div>
                        <div className="col-md-2 form-group">
                          <label>Fuel Type</label>
                          <input type="text" className="form-control" value={editForm.fuel_type} onChange={(e) => setEditForm({ ...editForm, fuel_type: e.target.value })} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Maintenance / Repair / Tire Details */}
                  {(editForm.category === "REPAIR" || editForm.category === "TIRE") && (
                    <div className="well" style={{ padding: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>Fleet Maintenance Auto-Generation Details</strong>
                        <button type="button" className="btn btn-default btn-xs" onClick={addLineItem}>+ Add Part / Labour Line</button>
                      </div>
                      <div className="row" style={{ marginTop: 8 }}>
                        <div className="col-md-6 form-group">
                          <label>Work / Repair Summary</label>
                          <input type="text" className="form-control" value={editForm.repair_summary} onChange={(e) => setEditForm({ ...editForm, repair_summary: e.target.value })} />
                        </div>
                        <div className="col-md-2 form-group">
                          <label>Parts Cost</label>
                          <input type="number" step="0.01" className="form-control" value={editForm.parts_cost} onChange={(e) => setEditForm({ ...editForm, parts_cost: e.target.value })} />
                        </div>
                        <div className="col-md-2 form-group">
                          <label>Labour Cost</label>
                          <input type="number" step="0.01" className="form-control" value={editForm.labour_cost} onChange={(e) => setEditForm({ ...editForm, labour_cost: e.target.value })} />
                        </div>
                        <div className="col-md-2 form-group">
                          <label>Tire Cost</label>
                          <input type="number" step="0.01" className="form-control" value={editForm.tire_cost} onChange={(e) => setEditForm({ ...editForm, tire_cost: e.target.value })} />
                        </div>
                      </div>
                      {assetSchedules.length > 0 && (
                        <div className="form-group">
                          <label>Link &amp; Complete Preventive Schedule (Optional — auto-advances next service due)</label>
                          <select className="form-control" value={editForm.schedule_id} onChange={(e) => setEditForm({ ...editForm, schedule_id: e.target.value })}>
                            <option value="">-- Do not advance schedule --</option>
                            {assetSchedules.map((s) => (
                              <option key={s.id} value={s.id}>{s.plan_name} ({s.computed_status})</option>
                            ))}
                          </select>
                        </div>
                      )}
                      {editForm.line_items?.length > 0 && (
                        <table className="table table-condensed table-bordered" style={{ background: "#fff", marginTop: 8 }}>
                          <thead>
                            <tr>
                              <th>Type</th>
                              <th>Description</th>
                              <th>Part #</th>
                              <th>Qty</th>
                              <th>Unit Cost</th>
                              <th>Line Total</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {editForm.line_items.map((li, idx) => (
                              <tr key={idx}>
                                <td>
                                  <select className="form-control input-sm" value={li.item_type} onChange={(e) => updateLineItem(idx, "item_type", e.target.value)}>
                                    <option value="PART">PART</option>
                                    <option value="LABOUR">LABOUR</option>
                                    <option value="TIRE">TIRE</option>
                                    <option value="FLUID">FLUID</option>
                                    <option value="FEE">FEE</option>
                                  </select>
                                </td>
                                <td><input type="text" className="form-control input-sm" value={li.description} onChange={(e) => updateLineItem(idx, "description", e.target.value)} /></td>
                                <td><input type="text" className="form-control input-sm" value={li.part_number || ""} onChange={(e) => updateLineItem(idx, "part_number", e.target.value)} /></td>
                                <td><input type="number" step="0.01" className="form-control input-sm" value={li.qty} onChange={(e) => updateLineItem(idx, "qty", e.target.value)} /></td>
                                <td><input type="number" step="0.01" className="form-control input-sm" value={li.unit_cost} onChange={(e) => updateLineItem(idx, "unit_cost", e.target.value)} /></td>
                                <td><input type="number" step="0.01" className="form-control input-sm" value={li.line_total} onChange={(e) => updateLineItem(idx, "line_total", e.target.value)} /></td>
                                <td><button type="button" className="btn btn-danger btn-xs" onClick={() => removeLineItem(idx)}>×</button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-default" onClick={() => setModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Syncing Connected Modules..." : "Verify & Sync Modules"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="content-wrapper" style={{ padding: 20 }}>
      <section className="content-header" style={{ paddingLeft: 0 }}>
        <h1>Expense Invoices &amp; OCR Verification <small>Single-Record Auto Categorization</small></h1>
      </section>
      {content}
    </div>
  );
};

export default OcrExpensesTable;
