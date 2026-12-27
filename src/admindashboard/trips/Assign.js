import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import TripRouteMapPanel from "./TripRouteMapPanel";
import { DeadheadSummary, DeadheadOptions } from './DeadheadMileage';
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

const AVAILABILITY_TONE = {
  AVAILABLE: "success",
  ASSIGNED: "warning",
  IN_PROGRESS: "danger",
};

const formatAvailabilityLabel = (item) => {
  if (!item) return "";
  const st = item.availability_status || "AVAILABLE";
  if (st === "AVAILABLE") return "Available";
  const ref = item.active_loadno || item.active_trip_ref || "";
  return ref ? `${st.replace("_", " ")} (${ref})` : st.replace("_", " ");
};

const ResourceFilterBox = ({
  title,
  badgeText,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  selectName,
  selectValue,
  onSelectChange,
  options,
  emptyLabel,
  renderOptionLabel,
  selectedItem,
}) => (
  <div
    style={{
      border: "1px solid var(--iso-border, #e2e8f0)",
      borderRadius: "10px",
      padding: "14px",
      background: "var(--iso-surface-raised, #f8fafc)",
    }}
  >
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "8px",
        marginBottom: "10px",
      }}
    >
      <strong style={{ fontSize: "14px", color: "var(--iso-text, #0f172a)" }}>
        {title}
      </strong>
      {selectedItem ? (
        <Badge tone={AVAILABILITY_TONE[selectedItem.availability_status] || "neutral"}>
          {formatAvailabilityLabel(selectedItem)}
        </Badge>
      ) : (
        <Badge tone="neutral">{badgeText}</Badge>
      )}
    </div>

    <div style={{ display: "grid", gap: "10px" }}>
      <Input
        label={`Filter ${title}`}
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={searchPlaceholder}
      />
      <Select
        label={`Select ${title}`}
        name={selectName}
        value={selectValue}
        onChange={onSelectChange}
      >
        <option value="">{emptyLabel}</option>
        {options.map((opt) => (
          <option key={opt.id} value={String(opt.id)}>
            {renderOptionLabel(opt)}
          </option>
        ))}
      </Select>
    </div>
  </div>
);

export default function Assigntrip() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [conflicts, setConflicts] = useState([]);
  const [allowConflictOverride, setAllowConflictOverride] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(true);
  const [deadheadOptions, setDeadheadOptions] = useState({});
  const [deadheadRecord, setDeadheadRecord] = useState({});

  const [tripData, setTripData] = useState(null);
  const [stops, setStops] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [carriers, setCarriers] = useState([]);

  const [truckSearch, setTruckSearch] = useState("");
  const [trailerSearch, setTrailerSearch] = useState("");
  const [driverSearch, setDriverSearch] = useState("");

  const [formData, setFormData] = useState({
    trucks: "",
    truckunitnumber: "",
    trailors: "",
    drivers: "",
    co_driver_id: "",
    city_driver_id: "",
    schedule_timezone: "",
    carriers: "",
    rate: "",
    cur: "CAD",
    remarks: "",
    msg: "",
  });

  const loadAssignmentData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setSaveError("");
    setConflicts([]);
    try {
      const encodedId = encodeURIComponent(id || "");
      const suffix = /^\d+$/.test(String(id || "")) ? "?source=trip" : "";
      const response = await axios.get(`${BASE_URL}api/tripassign/${encodedId}/1${suffix}`, {
        withCredentials: true,
      });
      const payload = response.data || {};
      if (!payload.product_data) {
        setLoadError(payload.error || payload.message || "Trip details could not be loaded.");
        return;
      }

      setTripData(payload.product_data);
      setStops(Array.isArray(payload.stops) ? payload.stops : []);
      setTrucks(Array.isArray(payload.trucks) ? payload.trucks : []);
      setTrailers(Array.isArray(payload.trailors) ? payload.trailors : []);
      setDrivers(Array.isArray(payload.drivers) ? payload.drivers : []);
      setCarriers(Array.isArray(payload.carriers) ? payload.carriers : []);

      const current = payload.current_assignment || {};
      setDeadheadOptions(payload.deadhead_options || {});
      setFormData({
        trucks: current.truck_id || "",
        truckunitnumber: current.truckunitnumber || payload.product_data.truckunitnumber || "",
        trailors: current.trailor_id || "",
        drivers: current.driver_id || "",
        co_driver_id: current.co_driver_id || "",
        city_driver_id: current.city_driver_id || "",
        schedule_timezone: "",
        carriers: current.carriers || "",
        rate: current.rate ?? payload.product_data.rate ?? "",
        cur: current.cur || payload.product_data.currency || "CAD",
        remarks: current.remarks ?? payload.product_data.remarks ?? "",
        msg: current.msg ?? payload.product_data.msg ?? "",
      });
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to load trip assignment details.";
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAssignmentData();
  }, [loadAssignmentData]);

  const deadheadRequest = JSON.stringify({ trucks: formData.trucks, trailors: formData.trailors, drivers: formData.drivers, deadhead: deadheadOptions });
  useEffect(() => {
    const selection = JSON.parse(deadheadRequest);
    if (!selection.drivers || !selection.trucks || loading) { setDeadheadRecord({}); return undefined; }
    const controller = new AbortController();
    setDeadheadRecord({ loading: true });
    const timer = setTimeout(async () => {
      try {
        const response = await axios.post(`${BASE_URL}api/tripassign/${encodeURIComponent(id)}/1`, selection, {
          withCredentials: true, signal: controller.signal,
          params: { ...(/^\d+$/.test(String(id)) ? { source: 'trip' } : {}), deadhead_preview: 1 },
        });
        if (!controller.signal.aborted) setDeadheadRecord(response.data?.status
          ? { data: response.data.deadhead } : { error: response.data?.message || 'Deadhead estimate unavailable.' });
      } catch (error) {
        if (!controller.signal.aborted) setDeadheadRecord({ error: error.response?.data?.message || 'Deadhead estimate unavailable.' });
      }
    }, 500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [deadheadRequest, id, loading]);

  const selectedTruck = useMemo(
    () => trucks.find((t) => String(t.id) === String(formData.trucks)) || null,
    [trucks, formData.trucks]
  );
  const selectedTrailer = useMemo(
    () => trailers.find((t) => String(t.id) === String(formData.trailors)) || null,
    [trailers, formData.trailors]
  );
  const selectedDriver = useMemo(
    () =>
      drivers.find(
        (d) =>
          String(d.id) === String(formData.drivers) ||
          (d.login_user_id && String(d.login_user_id) === String(formData.drivers))
      ) || null,
    [drivers, formData.drivers]
  );

  const filteredTrucks = useMemo(() => {
    const q = truckSearch.trim().toLowerCase();
    if (!q) return trucks;
    return trucks.filter((t) => {
      const text = [t.unit_number, t.truckunitnumber, t.unitno, t.name, t.plateno, t.make, t.model]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(q) || String(t.id) === String(formData.trucks);
    });
  }, [trucks, truckSearch, formData.trucks]);

  const filteredTrailers = useMemo(() => {
    const q = trailerSearch.trim().toLowerCase();
    if (!q) return trailers;
    return trailers.filter((t) => {
      const text = [t.unit_number, t.trailor, t.name, t.plateno, t.trailortype]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(q) || String(t.id) === String(formData.trailors);
    });
  }, [trailers, trailerSearch, formData.trailors]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter((d) => {
      const text = [d.full_name, d.fname, d.lname, d.phone, d.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(q) || String(d.id) === String(formData.drivers);
    });
  }, [drivers, driverSearch, formData.drivers]);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setSaveError("");
    setConflicts([]);
    setAllowConflictOverride(false);

    if (name === "trucks") {
      setDeadheadOptions(previous => ({ ...previous, profile: null }));
      const matched = trucks.find((t) => String(t.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        trucks: value,
        truckunitnumber: matched ? matched.unit_number || matched.truckunitnumber || matched.name || "" : "",
      }));
      return;
    }

    if (name === 'trailors') setDeadheadOptions(previous => ({ ...previous, profile: null }));
    if (name === 'drivers') setDeadheadOptions(previous => ({ ...previous, manual_origin: '', carrying_shipment: false }));
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSaveError("");

    if (!formData.trucks && !formData.trailors && !formData.drivers && !formData.carriers) {
      setSaveError("Select at least a truck, trailer, driver, or carrier before saving.");
      return;
    }

    if (formData.drivers && formData.co_driver_id && String(formData.drivers) === String(formData.co_driver_id)) {
      setSaveError("Co-driver cannot be the same as the primary driver.");
      return;
    }

    setIsSubmitting(true);
    try {
      const encodedId = encodeURIComponent(id || "");
      const suffix = /^\d+$/.test(String(id || "")) ? "?source=trip" : "";
      const payloadToSend = {
        ...formData,
        deadhead: deadheadOptions,
        confirm_conflict: allowConflictOverride ? 1 : 0,
      };
      const response = await axios.post(
        `${BASE_URL}api/tripassign/${encodedId}/1${suffix}`,
        payloadToSend,
        { withCredentials: true }
      );

      if (response.data?.status === true || response.data?.success) {
        toast.success(response.data?.message || response.data?.success || "Trip assigned successfully.", {
          position: "top-right",
          autoClose: 2500,
        });
        navigate(response.data?.redirect_to || "/triplist");
      } else {
        const errMsg = response.data?.message || response.data?.error || "Trip assignment could not be saved.";
        setSaveError(errMsg);
        toast.error(errMsg);
      }
    } catch (error) {
      const resData = error.response?.data || {};
      if (error.response?.status === 409 && Array.isArray(resData.conflicts)) {
        setConflicts(resData.conflicts);
      }
      const errMsg =
        resData.message ||
        resData.error ||
        "Error occurred while saving assignment. Please review and try again.";
      setSaveError(errMsg);
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeConflicts = useMemo(() => {
    const found = [];
    if (selectedTruck && selectedTruck.availability_status !== "AVAILABLE") {
      found.push(`Truck #${selectedTruck.unit_number}: ${formatAvailabilityLabel(selectedTruck)}`);
    }
    if (selectedTrailer && selectedTrailer.availability_status !== "AVAILABLE") {
      found.push(`Trailer #${selectedTrailer.unit_number}: ${formatAvailabilityLabel(selectedTrailer)}`);
    }
    if (selectedDriver && selectedDriver.availability_status !== "AVAILABLE") {
      found.push(`Driver ${selectedDriver.full_name}: ${formatAvailabilityLabel(selectedDriver)}`);
    }
    return found;
  }, [selectedTruck, selectedTrailer, selectedDriver]);

  return (
    <div className="content-wrapper iso-workspace" style={{ minHeight: 540, padding: "20px" }}>
      <PageHeader
        eyebrow="Dispatch & Fleet Operations"
        title={
          tripData?.tmsTriptId
            ? `Assign Resources · ${tripData.tmsTriptId}`
            : "Assign Trip Resources"
        }
        actions={
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {tripData && (
              <Button
                variant="secondary"
                onClick={() => setShowMapPreview((v) => !v)}
              >
                {showMapPreview ? "Hide Route Preview" : "Show Route Preview"}
              </Button>
            )}
            <Link to="/triplist" className="iso-button iso-button--secondary" style={{ textDecoration: "none" }}>
              Back to Manage Trips
            </Link>
          </div>
        }
      >
        Assign eligible fleet trucks, trailers, and drivers with live availability checks and synchronized Driver Portal dispatch.
      </PageHeader>

      <Alert tone="warning" title="HOS status: Not assessed.">
        Trip assignment does not evaluate driver hours. This resource availability check is not HOS or dispatch compliance clearance.{' '}
        <Link to="/sis/safety">Review SIS Safety requirements</Link>
      </Alert>

      {loadError && (
        <Alert
          tone="danger"
          title="Unable to load trip"
          action={
            <Button variant="secondary" onClick={loadAssignmentData}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {loading ? (
        <Card style={{ padding: "32px" }}>
          <EmptyState loading title="Loading trip assignment workspace...">
            Retrieving fleet trucks, trailers, drivers, and active trip schedules.
          </EmptyState>
        </Card>
      ) : tripData ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: showMapPreview ? "minmax(0, 1.45fr) minmax(320px, 1fr)" : "1fr",
            gap: "20px",
            alignItems: "start",
          }}
        >
          <div style={{ display: "grid", gap: "20px" }}>
            <Card style={{ padding: "18px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "14px",
                }}
              >
                <div>
                  <span style={{ fontSize: "12px", color: "var(--iso-muted, #64748b)", textTransform: "uppercase" }}>
                    Trip Summary
                  </span>
                  <h2 style={{ margin: "2px 0 0", fontSize: "18px" }}>
                    Load #{tripData.loadno || tripData.customer_orderno || tripData.id}
                  </h2>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <Badge tone="info">{tripData.dispatch_status || tripData.status || "ACTIVE"}</Badge>
                  {tripData.tmsTriptId && <Badge tone="neutral">{tripData.tmsTriptId}</Badge>}
                  {stops.length > 0 && <Badge tone="warning">{stops.length} Intermediate Stop(s)</Badge>}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "12px",
                  fontSize: "13px",
                }}
              >
                <div style={{ background: "var(--iso-surface-raised, #f8fafc)", padding: "12px", borderRadius: "8px" }}>
                  <div style={{ color: "var(--iso-muted, #64748b)", fontWeight: 600 }}>Pickup</div>
                  <div style={{ marginTop: "4px", fontWeight: 500 }}>
                    {tripData.pickuplocation || tripData.pickup_address || "Not specified"}
                  </div>
                  {(tripData.pickup_date || tripData.pickuptime) && (
                    <div style={{ marginTop: "4px", color: "var(--iso-muted, #64748b)" }}>
                      {tripData.pickup_date || ""} {tripData.pickuptime || ""}
                    </div>
                  )}
                </div>

                <div style={{ background: "var(--iso-surface-raised, #f8fafc)", padding: "12px", borderRadius: "8px" }}>
                  <div style={{ color: "var(--iso-muted, #64748b)", fontWeight: 600 }}>Delivery</div>
                  <div style={{ marginTop: "4px", fontWeight: 500 }}>
                    {tripData.deliverylocation || tripData.delivery_address || "Not specified"}
                  </div>
                  {(tripData.deliver_date || tripData.deliverytime) && (
                    <div style={{ marginTop: "4px", color: "var(--iso-muted, #64748b)" }}>
                      {tripData.deliver_date || ""} {tripData.deliverytime || ""}
                    </div>
                  )}
                </div>

                <div style={{ background: "var(--iso-surface-raised, #f8fafc)", padding: "12px", borderRadius: "8px" }}>
                  <div style={{ color: "var(--iso-muted, #64748b)", fontWeight: 600 }}>Rate & Commodity</div>
                  <div style={{ marginTop: "4px", fontWeight: 500 }}>
                    {tripData.rate ? `${tripData.currency || "CAD"} ${tripData.rate}` : "Rate unset"}
                  </div>
                  <div style={{ marginTop: "4px", color: "var(--iso-muted, #64748b)" }}>
                    {tripData.shipment_desc || "Standard Freight"}
                  </div>
                </div>
              </div>
            </Card>

            {(saveError || activeConflicts.length > 0 || conflicts.length > 0) && (
              <Alert
                tone={saveError ? "danger" : "warning"}
                title={saveError ? "Assignment check required" : "Resource availability notice"}
                action={
                  (conflicts.length > 0 || activeConflicts.length > 0) && (
                    <Button
                      variant="secondary"
                      onClick={() => setAllowConflictOverride((prev) => !prev)}
                    >
                      {allowConflictOverride ? "Override Armed" : "Allow Assignment Anyway"}
                    </Button>
                  )
                }
              >
                <div>{saveError || activeConflicts.join(" · ")}</div>
                {allowConflictOverride && (
                  <div style={{ marginTop: "6px", fontWeight: 600 }}>
                    Override enabled — click Save Assignment to confirm assignment despite busy schedule.
                  </div>
                )}
              </Alert>
            )}

            <Card style={{ padding: "20px" }}>
              <form onSubmit={handleSubmit}>
                <label>Appointment time zone for leave checks
                  <select name="schedule_timezone" className="form-control" value={formData.schedule_timezone} onChange={handleFieldChange}>
                    <option value="">Use saved facility time zones</option>
                    {['UTC','America/Toronto','America/Vancouver','America/Edmonton','America/Winnipeg','America/Halifax','America/St_Johns','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','America/Phoenix'].map(zone=><option key={zone}>{zone}</option>)}
                  </select>
                  <small>Review this when pickup or delivery has no saved time zone. Unverified overlap with approved time off blocks assignment.</small>
                </label>
                <div style={{ display: "grid", gap: "16px" }}>
                  <DeadheadSummary {...deadheadRecord} />
                  <DeadheadOptions value={deadheadOptions} onChange={setDeadheadOptions} />
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <ResourceFilterBox
                      title="Truck Unit"
                      badgeText={`${trucks.length} in Fleet`}
                      searchValue={truckSearch}
                      onSearchChange={setTruckSearch}
                      searchPlaceholder="Search truck unit #, make, plate..."
                      selectName="trucks"
                      selectValue={formData.trucks}
                      onSelectChange={handleFieldChange}
                      options={filteredTrucks}
                      emptyLabel="Select Truck Unit"
                      selectedItem={selectedTruck}
                      renderOptionLabel={(t) =>
                        `#${t.unit_number || t.truckunitnumber || t.id} · ${t.name || t.make || "Truck"}${t.plateno ? ` (${t.plateno})` : ""} — ${formatAvailabilityLabel(t)}`
                      }
                    />

                    <ResourceFilterBox
                      title="Trailer Unit"
                      badgeText={`${trailers.length} in Fleet`}
                      searchValue={trailerSearch}
                      onSearchChange={setTrailerSearch}
                      searchPlaceholder="Search trailer #, plate, type..."
                      selectName="trailors"
                      selectValue={formData.trailors}
                      onSelectChange={handleFieldChange}
                      options={filteredTrailers}
                      emptyLabel="Select Trailer Unit"
                      selectedItem={selectedTrailer}
                      renderOptionLabel={(t) =>
                        `#${t.unit_number || t.trailor || t.id}${t.trailortype ? ` (${t.trailortype})` : ""}${t.plateno ? ` · ${t.plateno}` : ""} — ${formatAvailabilityLabel(t)}`
                      }
                    />
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <ResourceFilterBox
                      title="Primary Driver"
                      badgeText={`${drivers.length} Active`}
                      searchValue={driverSearch}
                      onSearchChange={setDriverSearch}
                      searchPlaceholder="Search driver name or phone..."
                      selectName="drivers"
                      selectValue={formData.drivers}
                      onSelectChange={handleFieldChange}
                      options={filteredDrivers}
                      emptyLabel="Select Primary Driver"
                      selectedItem={selectedDriver}
                      renderOptionLabel={(d) =>
                        `${d.full_name || `${d.fname || ""} ${d.lname || ""}`.trim()}${d.phone ? ` (${d.phone})` : ""} — ${formatAvailabilityLabel(d)}`
                      }
                    />

                    <div
                      style={{
                        border: "1px solid var(--iso-border, #e2e8f0)",
                        borderRadius: "10px",
                        padding: "14px",
                        background: "var(--iso-surface-raised, #f8fafc)",
                        display: "grid",
                        gap: "10px",
                        alignContent: "start",
                      }}
                    >
                      <strong style={{ fontSize: "14px", color: "var(--iso-text, #0f172a)" }}>
                        Support & Carrier Options
                      </strong>
                      <Select
                        label="Co-Driver (Team Load)"
                        name="co_driver_id"
                        value={formData.co_driver_id}
                        onChange={handleFieldChange}
                      >
                        <option value="">None (Solo Driver)</option>
                        {drivers.map((d) => (
                          <option key={`co-${d.id}`} value={String(d.id)}>
                            {d.full_name} — {formatAvailabilityLabel(d)}
                          </option>
                        ))}
                      </Select>
                      <Select
                        label="City / Shuttle Driver (Optional)"
                        name="city_driver_id"
                        value={formData.city_driver_id}
                        onChange={handleFieldChange}
                      >
                        <option value="">None</option>
                        {drivers.map((d) => (
                          <option key={`city-${d.id}`} value={String(d.id)}>
                            {d.full_name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <Select
                      label="External Carrier (Optional)"
                      name="carriers"
                      value={formData.carriers}
                      onChange={handleFieldChange}
                    >
                      <option value="">Own Fleet (No External Carrier)</option>
                      {carriers.map((c) => (
                        <option key={`car-${c.id}`} value={String(c.id)}>
                          {c.name || c.carrier_name || `Carrier #${c.id}`}
                        </option>
                      ))}
                    </Select>

                    <Input
                      label="Rate / Linehaul Amount"
                      name="rate"
                      value={formData.rate}
                      onChange={handleFieldChange}
                      placeholder="e.g. 2450.00"
                    />

                    <Select
                      label="Currency"
                      name="cur"
                      value={formData.cur}
                      onChange={handleFieldChange}
                    >
                      <option value="CAD">CAD</option>
                      <option value="USD">USD</option>
                    </Select>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <Input
                      label="Dispatch Remarks"
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleFieldChange}
                      placeholder="Dispatch instructions, border notes, or dock details"
                    />
                    <Input
                      label="Driver Portal Instructions"
                      name="msg"
                      value={formData.msg}
                      onChange={handleFieldChange}
                      placeholder="Visible message on driver trip workflow"
                    />
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                      paddingTop: "12px",
                      borderTop: "1px solid var(--iso-border, #e2e8f0)",
                    }}
                  >
                    <span style={{ fontSize: "13px", color: "var(--iso-muted, #64748b)" }}>
                      Saving updates Manage Trips, Dispatch Board, and Driver Portal together.
                    </span>
                    <div style={{ display: "flex", gap: "10px" }}>
                      <Button
                        variant="secondary"
                        onClick={() => navigate("/triplist")}
                        disabled={isSubmitting}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? "Saving Assignment..." : "Save Assignment"}
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </Card>
          </div>

          {showMapPreview && (
            <div style={{ position: "sticky", top: "16px" }}>
              <TripRouteMapPanel selectedTrip={tripData} />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
