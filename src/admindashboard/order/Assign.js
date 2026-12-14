import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from "../../design-system/components";

const Assignorder = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    mode: "",
    carriers: "",
    remarks: "",
    msg: "",
    rate: "",
    cur: "USD",
    scaleticketno: "",
    pickupLocation: "",
    deliveryLocation: "",
    pickupDate: "",
    deliveryDate: "",
    customerName: "",
    tmsTriptId: "",
  });

  const [carriersList, setCarriersList] = useState([]);
  const [carrierSearch, setCarrierSearch] = useState("");
  const [showCarriers, setShowCarriers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchCarriers = async () => {
    try {
      const response = await axios.get(`${BASE_URL}api/getOrderData`, {
        withCredentials: true,
      });
      const carriersData = response.data;
      setCarriersList(Array.isArray(carriersData?.carriers) ? carriersData.carriers : []);
    } catch (error) {
      console.error("Error fetching carriers:", error);
    }
  };

  useEffect(() => {
    let active = true;
    const loadAssignOrder = async () => {
      setLoading(true);
      setLoadError("");
      setSubmitError("");
      try {
        const response = await axios.get(`${BASE_URL}api/assign/${id}`, {
          withCredentials: true,
        });
        if (!active) return;

        const carriers = Array.isArray(response.data?.carriers) ? response.data.carriers : [];
        if (carriers.length > 0) {
          setCarriersList(carriers);
        }

        const product = response.data?.product_data;
        if (!product) {
          setLoadError("Order details not found.");
          return;
        }

        const initialMode = product.mode === "CARRIER" || product.mode === "LOG" ? product.mode : "";
        const initialCarrier =
          product.carriers && String(product.carriers) !== "0" ? String(product.carriers) : "";

        setFormData({
          mode: initialMode,
          carriers: initialMode === "CARRIER" ? initialCarrier : "",
          remarks: product.remarks && product.remarks !== "na" ? product.remarks : "",
          msg: product.msg && product.msg !== "na" ? product.msg : "",
          rate: product.rate ?? "",
          cur: product.currency || "USD",
          scaleticketno: product.customer_orderno || product.loadno || "",
          pickupLocation: product.pickuplocation || product.pickup_address || "",
          deliveryLocation: product.deliverylocation || product.delivery_address || "",
          pickupDate: product.pickup_date || "",
          deliveryDate: product.deliver_date || "",
          customerName: product.customername || product.customer_name || "",
          tmsTriptId: product.tmsTriptId || "",
        });
        setShowCarriers(initialMode === "CARRIER");

        if (initialMode === "CARRIER" && carriers.length === 0) {
          fetchCarriers();
        }
      } catch (error) {
        if (!active) return;
        const msg =
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to load order details.";
        setLoadError(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAssignOrder();
    return () => {
      active = false;
    };
  }, [id]);

  const filteredCarriers = useMemo(() => {
    const q = carrierSearch.trim().toLowerCase();
    if (!q) return carriersList;
    return carriersList.filter((c) => {
      const label = [c.name, c.carrier_name, c.mc_number, c.dot_number, c.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return label.includes(q) || String(c.id) === String(formData.carriers);
    });
  }, [carriersList, carrierSearch, formData.carriers]);

  const handleModeSelect = (nextMode) => {
    const isCarrier = nextMode === "CARRIER";
    setSubmitError("");
    setFormData((prev) => ({
      ...prev,
      mode: nextMode,
      carriers: isCarrier ? prev.carriers : "",
    }));
    setShowCarriers(isCarrier);
    if (isCarrier && carriersList.length === 0) {
      fetchCarriers();
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSubmitError("");
    if (name === "mode") {
      handleModeSelect(value);
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    if (!formData.mode) {
      setSubmitError("Please select a transport mode before saving.");
      return;
    }
    if (formData.mode === "CARRIER" && !formData.carriers) {
      setSubmitError("Please select an approved external carrier.");
      return;
    }
    if (!String(formData.remarks || "").trim()) {
      setSubmitError("Please enter assignment remarks or dispatch description.");
      return;
    }

    setIsSubmitting(true);
    try {
      const dataToSend = new FormData();
      dataToSend.append("mode", formData.mode);
      dataToSend.append("carriers", formData.mode === "CARRIER" ? formData.carriers : "");
      dataToSend.append("remarks", formData.remarks.trim());
      dataToSend.append("msg", String(formData.msg || "").trim());
      dataToSend.append("rate", formData.rate);
      dataToSend.append("cur", formData.cur);

      const response = await axios.post(`${BASE_URL}api/assign/${id}`, dataToSend, {
        withCredentials: true,
      });

      if (response.data?.success) {
        toast.success(response.data.message || "Order assigned successfully.");
        if (formData.mode === "CARRIER" && response.data.url) {
          const opened = window.open(response.data.url, "_blank", "noopener,noreferrer");
          if (!opened) {
            window.location.href = response.data.url;
            return;
          }
          navigate("/orderlist");
        } else {
          navigate("/triplist");
        }
      } else {
        const msg = response.data?.error || response.data?.message || "Failed to assign order.";
        setSubmitError(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error.response?.data?.error ||
        error.response?.data?.message ||
        "Error submitting the order assignment.";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 520, padding: "20px" }}>
      <PageHeader
        eyebrow="Dispatch & Order Routing"
        title={formData.scaleticketno ? `Assign Order · ${formData.scaleticketno}` : "Assign Order"}
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {formData.tmsTriptId && (
              <Link
                to={`/trips/assign/${encodeURIComponent(formData.tmsTriptId)}`}
                className="iso-button iso-button--secondary"
                style={{ textDecoration: "none" }}
              >
                Open Fleet Resource Assign
              </Link>
            )}
            <Link to="/orderlist" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Back to Orders
            </Link>
          </div>
        }
      >
        Choose whether this order runs on company fleet assets (Logistics) or an external partner carrier, confirm linehaul terms, and hand off cleanly to dispatch.
      </PageHeader>

      {loadError && (
        <Alert tone="danger" title="Order load failed">
          {loadError}
        </Alert>
      )}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Loading order assignment details...">
            Retrieving customer route details, rate terms, and approved carrier list.
          </EmptyState>
        </Card>
      ) : !loadError ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.35fr) minmax(280px, 0.85fr)",
            gap: "20px",
            alignItems: "start",
          }}
        >
          <Card style={{ padding: "20px" }}>
            {submitError && (
              <Alert tone="danger" title="Please check required fields">
                {submitError}
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ display: "grid", gap: "18px" }}>
                <div>
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "var(--iso-text, #0f172a)",
                      marginBottom: "8px",
                    }}
                  >
                    Transport Execution Mode
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleModeSelect("LOG")}
                      style={{
                        textAlign: "left",
                        padding: "14px",
                        borderRadius: "10px",
                        border:
                          formData.mode === "LOG"
                            ? "2px solid var(--iso-primary, #1d4ed8)"
                            : "1px solid var(--iso-border, #cbd5e1)",
                        background:
                          formData.mode === "LOG"
                            ? "rgba(29, 78, 216, 0.06)"
                            : "var(--iso-surface, #ffffff)",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>Own Fleet / Logistics (LOG)</strong>
                        {formData.mode === "LOG" && <Badge tone="info">Selected</Badge>}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--iso-muted, #64748b)", marginTop: "4px" }}>
                        Send directly to Manage Trips to assign company truck, trailer, and driver.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleModeSelect("CARRIER")}
                      style={{
                        textAlign: "left",
                        padding: "14px",
                        borderRadius: "10px",
                        border:
                          formData.mode === "CARRIER"
                            ? "2px solid var(--iso-primary, #1d4ed8)"
                            : "1px solid var(--iso-border, #cbd5e1)",
                        background:
                          formData.mode === "CARRIER"
                            ? "rgba(29, 78, 216, 0.06)"
                            : "var(--iso-surface, #ffffff)",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>External Carrier Tender</strong>
                        {formData.mode === "CARRIER" && <Badge tone="info">Selected</Badge>}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--iso-muted, #64748b)", marginTop: "4px" }}>
                        Assign a third-party carrier and generate the carrier rate confirmation PDF.
                      </div>
                    </button>
                  </div>
                </div>

                {showCarriers && (
                  <div
                    style={{
                      border: "1px solid var(--iso-border, #e2e8f0)",
                      borderRadius: "10px",
                      padding: "14px",
                      background: "var(--iso-surface-raised, #f8fafc)",
                      display: "grid",
                      gap: "10px",
                    }}
                  >
                    <Input
                      label="Search Carriers"
                      value={carrierSearch}
                      onChange={(e) => setCarrierSearch(e.target.value)}
                      placeholder="Filter carriers by name, MC/DOT, or email..."
                    />
                    <Select
                      label="Select External Carrier"
                      name="carriers"
                      value={formData.carriers}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select Carrier</option>
                      {filteredCarriers.map((carrier) => (
                        <option key={carrier.id} value={String(carrier.id)}>
                          {carrier.name || carrier.carrier_name || `Carrier #${carrier.id}`}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <Input
                    label="Rate / Agreed Charge"
                    name="rate"
                    value={formData.rate}
                    onChange={handleChange}
                    placeholder="e.g. 1850.00"
                  />
                  <Select label="Currency" name="cur" value={formData.cur} onChange={handleChange}>
                    <option value="USD">USD</option>
                    <option value="CAD">CAD</option>
                  </Select>
                </div>

                <Input
                  label="Assignment Description / Remarks *"
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleChange}
                  placeholder="Enter assignment instructions or rate confirmation notes"
                  required
                />

                <Input
                  label="Driver / Carrier Dispatch Message"
                  name="msg"
                  value={formData.msg}
                  onChange={handleChange}
                  placeholder="Optional reference number, appointment ID, or special handling note"
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "10px",
                    paddingTop: "12px",
                    borderTop: "1px solid var(--iso-border, #e2e8f0)",
                  }}
                >
                  <Button
                    variant="secondary"
                    onClick={() => navigate("/orderlist")}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Saving Assignment..." : "Save Order Assignment"}
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          <Card style={{ padding: "18px", display: "grid", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "16px" }}>Order Snapshot</strong>
              <Badge tone="neutral">ID #{id}</Badge>
            </div>

            <div style={{ display: "grid", gap: "10px", fontSize: "13px" }}>
              <div>
                <div style={{ color: "var(--iso-muted, #64748b)" }}>Order / Load #</div>
                <div style={{ fontWeight: 600 }}>{formData.scaleticketno || "—"}</div>
              </div>
              {formData.customerName && (
                <div>
                  <div style={{ color: "var(--iso-muted, #64748b)" }}>Customer / Broker</div>
                  <div style={{ fontWeight: 600 }}>{formData.customerName}</div>
                </div>
              )}
              <div>
                <div style={{ color: "var(--iso-muted, #64748b)" }}>Pickup</div>
                <div style={{ fontWeight: 500 }}>{formData.pickupLocation || "Not specified"}</div>
                {formData.pickupDate && (
                  <div style={{ color: "var(--iso-muted, #64748b)" }}>{formData.pickupDate}</div>
                )}
              </div>
              <div>
                <div style={{ color: "var(--iso-muted, #64748b)" }}>Delivery</div>
                <div style={{ fontWeight: 500 }}>{formData.deliveryLocation || "Not specified"}</div>
                {formData.deliveryDate && (
                  <div style={{ color: "var(--iso-muted, #64748b)" }}>{formData.deliveryDate}</div>
                )}
              </div>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
};

export default Assignorder;
