import { invoiceTripUrl } from '../invoices/invoiceWorkflowLinks';
import axios from "axios";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReactPaginate from "react-paginate";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { getLoadErrorMessage } from "../../services/loadErrors";
import { Alert, Button, Input, PageHeader, Select } from "../../design-system/components";
import WorkspaceSummary from "../../design-system/WorkspaceSummary";
import RecordInsights from '../../design-system/RecordInsights';
import TripMapDialog from "./TripMapDialog";
import SelectedTripProfitability from './SelectedTripProfitability.jsx';
import { profitabilityKey } from './useTripProfitability';
import { postProtected } from "../maintenance/maintenanceApi";
import "./trip-status-bar.css";
import { dispatchAttentionReasons, dispatchNextAction, exportTripRows } from "./tripOperationsModel";

const DISPATCH_MILESTONES = [
  { key: "ARRIVED_PICKUP", label: "Mark Arrived at Pickup" },
  { key: "LOADED", label: "Mark Loaded" },
  { key: "IN_TRANSIT", label: "Mark In Transit" },
  { key: "ARRIVED_DELIVERY", label: "Mark Arrived at Delivery" },
  { key: "DELIVERED", label: "Mark Delivered" },
  { key: "DOCUMENTS_RECEIVED", label: "Mark Docs Received" },
];

const TRIP_STAGES = [
  { key: "ASSIGNED", label: "Assigned" },
  { key: "ARRIVED_PICKUP", label: "At pickup" },
  { key: "LOADED", label: "Loaded" },
  { key: "IN_TRANSIT", label: "In transit" },
  { key: "ARRIVED_DELIVERY", label: "At delivery" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "DOCUMENTS_RECEIVED", label: "Documents" },
  { key: "COMPLETED", label: "Complete" },
];

const tripStageIndex = (trip) => {
  const status = String(trip?.status || "").toUpperCase();
  const milestone = String(trip?.dispatch_status || "").toUpperCase();
  if (status === "COMPLETED" || status === "COMPLETE" || milestone === "COMPLETED") return TRIP_STAGES.length - 1;
  const milestoneIndex = DISPATCH_MILESTONES.findIndex(({ key }) => key === milestone);
  if (milestoneIndex >= 0) return milestoneIndex + 1;
  return 0;
};

const TripStatusBar = ({ trip }) => {
  const status = String(trip?.status || "ACTIVE").toUpperCase();
  const cancelled = ["CANCELLED", "CANCELED"].includes(status);
  const splitParent = status === "SPLIT" || trip?.split_role === "PARENT";
  const stageIndex = tripStageIndex(trip);
  const currentLabel = cancelled ? "Cancelled" : splitParent ? "Split into A + B" : TRIP_STAGES[stageIndex].label;
  const value = cancelled ? 0 : splitParent ? 100 : Math.round((stageIndex / (TRIP_STAGES.length - 1)) * 100);

  return (
    <div className={`trip-status-bar${cancelled ? " is-cancelled" : ""}`}>
      <div className="trip-status-bar__heading">
        <strong>Trip status updates {trip?.split_role && trip.split_role !== "PARENT" ? <span className="label label-info ml-1">Leg {trip.split_role}</span> : null}{trip?.is_delayed ? <span className="label label-danger ml-1">Delayed</span> : null}</strong>
        <span>{cancelled ? "Cancelled" : `${currentLabel} · ${value}%`}</span>
      </div>
      <div className="trip-status-bar__track" role="progressbar" aria-label={`Trip status: ${currentLabel}`} aria-valuenow={value} aria-valuemin="0" aria-valuemax="100">
        <span style={{ width: `${value}%` }} />
      </div>
      <ol className="trip-status-bar__steps" aria-label="Trip milestone progress">
        {TRIP_STAGES.map(({ key, label }, index) => (
          <li key={key} className={splitParent || index < stageIndex ? "is-complete" : index === stageIndex ? "is-current" : ""}>
            <span>{index + 1}</span>{label}
          </li>
        ))}
      </ol>
      {splitParent && trip?.split_info && <div className="trip-status-split-links"><span>Operational work moved to</span><strong>{trip.split_info.leg_a_tms_trip_id}</strong><i className="fa fa-exchange" aria-hidden="true" /><strong>{trip.split_info.leg_b_tms_trip_id}</strong><small>{trip.split_info.transfer_address}</small></div>}
      {trip?.split_role && trip.split_role !== "PARENT" && trip?.parent_tms_trip_id && <div className="trip-status-leg-context"><span>Leg {trip.split_role}</span><strong>From {trip.parent_tms_trip_id}</strong><small>Transfer: {trip.transfer_address}</small></div>}
    </div>
  );
};

const Triplist = () => {
  const [list, setList] = useState([]);
  const [cancellingId, setCancellingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [driverFilter, setDriverFilter] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [workflowTrip, setWorkflowTrip] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [workflowError, setWorkflowError] = useState('');
  const [milestoneNote, setMilestoneNote] = useState('');
  const [confirmDeliveredCheck, setConfirmDeliveredCheck] = useState(false);
  const [exceptionOverride, setExceptionOverride] = useState(false);
  const [exceptionReason, setExceptionReason] = useState('');
  const [showMissingDocsPanel, setShowMissingDocsPanel] = useState(false);
  const [workflowSaving, setWorkflowSaving] = useState(false);
  const [selectedMapTrip, setSelectedMapTrip] = useState(null);
  const [showSyncMap, setShowSyncMap] = useState(false);
  const [profitSelection, setProfitSelection] = useState([]);
  const [profitabilityDrafts, setProfitabilityDrafts] = useState({});
  const [trackingLinks, setTrackingLinks] = useState([]);
  const [trackingUrl, setTrackingUrl] = useState('');
  const [trackingBusy, setTrackingBusy] = useState(false);
  const updateProfitabilityDraft = useCallback((key, draft) => {
    setProfitabilityDrafts(current => ({ ...current, [key]: draft }));
  }, []);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await axios.get(`${BASE_URL}api/tipsfetchProductData/1`, { withCredentials: true });
      const rows = Array.isArray(response.data) ? response.data : [];
      setList(rows);
      if (rows.length > 0) {
        setSelectedMapTrip((curr) => curr || rows.find((r) => r.pickup_address && r.delivery_address) || rows[0]);
      }
    } catch (error) {
      setLoadError(getLoadErrorMessage(error, 'Trips'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);
  const handlePageClick = ({ selected }) => {
    setCurrentPage(selected);
  };

  const handleCancel = async (item) => {
    const currentStatus = (item.status || '').toUpperCase();

    // Prevent cancelling completed trips
    if (currentStatus === 'COMPLETED') {
      toast.error('Cannot cancel a COMPLETED trip. Contact admin for adjustments.');
      return;
    }
    if (currentStatus === 'CANCELLED') {
      toast.info('This trip is already cancelled.');
      return;
    }
    if (currentStatus === 'IN_PROGRESS') {
      toast.warning('Trip is currently IN PROGRESS. Ask the driver to pause it first before cancelling.');
      return;
    }

    const reason = window.prompt(
      `Cancel trip "${item.customer_orderno || item.id}"?\n\nEnter a reason (optional):`
    );
    if (reason === null) return; // user clicked Cancel in prompt

    if (cancellingId === item.id) return;
    setCancellingId(item.id);

    try {
      const res = await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: 'fms_trips', reason }).toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      );
      if (res.data.status) {
        // Update local state to reflect CANCELLED status (don't remove from list)
        setList(list.map(t => t.id === item.id ? { ...t, status: 'CANCELLED' } : t));
        toast.success('Trip cancelled successfully. Historical records are preserved.');
      } else {
        toast.error(res.data.message || 'Failed to cancel trip');
      }
    } catch (error) {
      console.error('Error cancelling trip:', error);
      toast.error(error.response?.data?.message || 'Error cancelling trip');
    } finally {
      setCancellingId(null);
    }
  };


  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(parseInt(e.target.value, 10));
    setCurrentPage(0);
  };

  const openWorkflowModal = async (item, focusDocs = false) => {
    const tripKey = item.tmsTriptId || '';
    if (!tripKey) {
      toast.error('This trip has no canonical tmsTriptId.');
      return;
    }
    setWorkflowTrip(item);
    setReadiness(null);
    setWorkflowError('');
    setMilestoneNote('');
    setConfirmDeliveredCheck(false);
    setExceptionOverride(false);
    setExceptionReason('');
    setShowMissingDocsPanel(focusDocs);
    setReadinessLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}api/dispatch/readiness/${encodeURIComponent(tripKey)}`, {
        withCredentials: true,
      });
      if (res.data?.status) {
        setReadiness(res.data);
        const tracking = await axios.get(`${BASE_URL}api/tracking/${encodeURIComponent(tripKey)}/links`, { withCredentials: true });
        setTrackingLinks(tracking.data?.links || []);
        setTrackingUrl('');
      } else {
        setWorkflowError(res.data?.message || 'Could not load trip completion readiness.');
      }
    } catch (err) {
      setWorkflowError(err.response?.data?.message || 'Could not load trip completion checklist.');
    } finally {
      setReadinessLoading(false);
    }
  };

  const createTrackingLink = async () => {
    if (!workflowTrip?.tmsTriptId || trackingBusy) return;
    setTrackingBusy(true);
    try {
      const reply = await postProtected(`api/tracking/${encodeURIComponent(workflowTrip.tmsTriptId)}/create`, { valid_days: 7 });
      const url = `${window.location.origin}${reply.data.tracking_url}`;
      setTrackingUrl(url);
      await navigator.clipboard?.writeText(url);
      const list = await axios.get(`${BASE_URL}api/tracking/${encodeURIComponent(workflowTrip.tmsTriptId)}/links`, { withCredentials: true });
      setTrackingLinks(list.data?.links || []);
      toast.success("Customer tracking link created and copied.");
    } catch (error) { toast.error(error.response?.data?.message || "Could not create tracking link."); }
    finally { setTrackingBusy(false); }
  };

  const revokeTrackingLink = async (id) => {
    setTrackingBusy(true);
    try {
      await postProtected(`api/tracking/links/${id}/revoke`, {});
      setTrackingLinks(current => current.map(link => String(link.id) === String(id) ? { ...link, revoked_at: new Date().toISOString() } : link));
      toast.success("Tracking link revoked.");
    } catch (error) { toast.error(error.response?.data?.message || "Could not revoke tracking link."); }
    finally { setTrackingBusy(false); }
  };

  const syncUpdatedTripRow = (tripKey, nextFields) => {
    setList((prev) =>
      prev.map((row) =>
        String(row.tmsTriptId) === String(tripKey) ? { ...row, ...nextFields } : row
      )
    );
  };

  const handleMilestoneUpdate = async (milestoneKey) => {
    if (!workflowTrip?.tmsTriptId || workflowSaving) return;
    setWorkflowSaving(true);
    setWorkflowError('');
    try {
      const res = await axios.post(
        `${BASE_URL}api/dispatch/milestone`,
        {
          tms_trip_id: workflowTrip.tmsTriptId,
          milestone: milestoneKey,
          note: milestoneNote,
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        setReadiness(res.data);
        setMilestoneNote('');
        syncUpdatedTripRow(workflowTrip.tmsTriptId, {
          status: res.data.trip?.status || 'IN_PROGRESS',
          dispatch_status: res.data.trip?.dispatch_status || milestoneKey,
        });
        toast.success(res.data.message || `Updated milestone to ${milestoneKey}.`);
      } else {
        setWorkflowError(res.data?.message || 'Could not update milestone.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update trip milestone.';
      setWorkflowError(msg);
      toast.error(msg);
    } finally {
      setWorkflowSaving(false);
    }
  };

  const handleCompleteTrip = async () => {
    if (!workflowTrip?.tmsTriptId || workflowSaving) return;
    setWorkflowSaving(true);
    setWorkflowError('');
    try {
      const res = await axios.post(
        `${BASE_URL}api/dispatch/complete`,
        {
          tms_trip_id: workflowTrip.tmsTriptId,
          confirm_delivered: confirmDeliveredCheck,
          exception_override: exceptionOverride,
          exception_reason: exceptionReason,
          note: milestoneNote,
        },
        { withCredentials: true }
      );
      if (res.data?.status) {
        setReadiness(res.data);
        syncUpdatedTripRow(workflowTrip.tmsTriptId, {
          status: 'COMPLETED',
          dispatch_status: 'COMPLETED',
          final_status: 1,
        });
        toast.success(res.data.message || 'Trip completed successfully.');
        setWorkflowTrip(null);
      } else {
        setWorkflowError(res.data?.message || 'Could not complete trip.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not complete trip.';
      setWorkflowError(msg);
      toast.error(msg);
    } finally {
      setWorkflowSaving(false);
    }
  };

  const query = searchTerm.trim().toLowerCase();
  const driverQ = driverFilter.trim().toLowerCase();
  const carrierQ = carrierFilter.trim().toLowerCase();
  const filteredTrips = list.filter((trip) => {
    const matchesSearch = !query || [
      trip.customer_orderno,
      trip.loadno,
      trip.company,
      trip.pickup_address,
      trip.delivery_address,
      trip.status,
      trip.id,
      trip.tmsTriptId,
      trip.driver_id,
      trip.driver_name,
      trip.driver_phone,
      trip.carrier_name,
      trip.truck_number,
      trip.trailer_number,
    ].some((value) => String(value || '').toLowerCase().includes(query));
    const matchesDriver = !driverQ || String(trip.driver_name || trip.driver || '').toLowerCase().includes(driverQ);
    const matchesCarrier = !carrierQ || String(trip.carrier_name || trip.carrier || '').toLowerCase().includes(carrierQ);
    const status = String(trip.status || 'ACTIVE').trim().toUpperCase();
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'active' && ['ACTIVE', 'IN_PROGRESS'].includes(status))
      || (statusFilter === 'paused' && status === 'PAUSED')
      || (statusFilter === 'completed' && status === 'COMPLETED')
      || (statusFilter === 'cancelled' && ['CANCELLED', 'CANCELED'].includes(status))
      || (statusFilter === 'split' && status === 'SPLIT')
      || (statusFilter === 'legs' && ['A', 'B'].includes(trip.split_role))
      || (statusFilter === 'attention' && dispatchAttentionReasons(trip).length > 0);
    return matchesSearch && matchesDriver && matchesCarrier && matchesStatus;
  });

  const offset = currentPage * itemsPerPage;
  const currentItems = filteredTrips.slice(offset, offset + itemsPerPage);
  const pageCount = Math.ceil(filteredTrips.length / itemsPerPage);
  const selectedProfitTrips = [...new Map(list.filter(trip => profitSelection.includes(profitabilityKey(trip))).map(trip => [profitabilityKey(trip), trip])).values()];
  const tripCounts = useMemo(() => list.reduce((counts, trip) => {
    const status = String(trip.status || 'ACTIVE').trim().toUpperCase();
    counts.total += 1;
    if (['ACTIVE', 'IN_PROGRESS'].includes(status)) counts.active += 1;
    else if (status === 'PAUSED') counts.paused += 1;
    else if (status === 'COMPLETED') counts.completed += 1;
    else if (['CANCELLED', 'CANCELED'].includes(status)) counts.cancelled += 1;
    else if (status === 'SPLIT') counts.split += 1;
    if (['A', 'B'].includes(trip.split_role)) counts.legs += 1;
    return counts;
  }, { total: 0, active: 0, paused: 0, completed: 0, cancelled: 0, split: 0, legs: 0 }), [list]);

  return (
    <div className="content-wrapper iso-ui iso-workspace dispatch-profit-board" data-iso-theme="light">
      <PageHeader title="Manage Trips" actions={<div className="d-flex gap-2"><Button variant="secondary" onClick={() => exportTripRows(filteredTrips)} disabled={!filteredTrips.length}>Export view</Button><Button variant="secondary" onClick={loadTrips} disabled={loading}>Refresh</Button><Link to="/createtrips" className="iso-button iso-button--primary">Create trip</Link></div>}>Review dispatch status, routes, assignments, and trip documents.</PageHeader>
      <SelectedTripProfitability trips={selectedProfitTrips} pageTrips={currentItems} drafts={profitabilityDrafts} hiddenCount={selectedProfitTrips.filter(trip => !filteredTrips.some(row => profitabilityKey(row) === profitabilityKey(trip))).length} onClear={() => setProfitSelection([])} />
      <section className="content">
        <div className="row">
          <div className="col-md-12 col-xs-12">
            <div id="messages" />
            <WorkspaceSummary items={[["All trips",tripCounts.total],["Needs attention",list.filter(trip => dispatchAttentionReasons(trip).length > 0).length],["Active / in progress",tripCounts.active],["Split legs",tripCounts.legs],["Split parents",tripCounts.split],["Completed",tripCounts.completed],["Cancelled",tripCounts.cancelled]]} unavailable={loading || Boolean(loadError)} />
            <RecordInsights title="Trip analytics" getDate={row=>row.pickup_date} dateLabel="Scheduled pickups by date" rows={filteredTrips} loading={loading} unavailable={Boolean(loadError)} secondaryLabel="Recorded dispatch stage" getSecondary={row => row.dispatch_status} workflow={['Assignment','Pickup','In transit','Delivery','Proof of delivery','Profitability review']} />
            {loadError && <Alert tone="danger" title="Trips unavailable" action={<Button variant="secondary" onClick={loadTrips}>Try again</Button>}>{loadError}</Alert>}
            <div className="box trip-board-card">
              <div className="box-header">
                <h3 className="box-title">Trip board</h3><div className="text-muted small">{filteredTrips.length} matching · {tripCounts.active} active · {tripCounts.paused} paused</div>
              </div>
              <div className="box-body">
                <div className="iso-workspace-filters">
                  <Input label="Search trips" type="search" placeholder="Order, company, address or trip ID" value={searchTerm} onChange={(e)=>{setSearchTerm(e.target.value);setCurrentPage(0);}} />
                  <Input label="Filter driver" type="search" placeholder="Driver name..." value={driverFilter} onChange={(e)=>{setDriverFilter(e.target.value);setCurrentPage(0);}} />
                  <Input label="Filter carrier" type="search" placeholder="Carrier name..." value={carrierFilter} onChange={(e)=>{setCarrierFilter(e.target.value);setCurrentPage(0);}} />
                  <Select label="Trip status" value={statusFilter} onChange={(e)=>{setStatusFilter(e.target.value);setCurrentPage(0);}}><option value="all">All statuses</option><option value="attention">Needs dispatcher attention</option><option value="active">Active or in progress</option><option value="legs">Split legs A / B</option><option value="split">Split parent trips</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></Select>
                  <Select label="Rows per page" value={itemsPerPage} onChange={handleItemsPerPageChange}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></Select>
                  <div className="iso-workspace-filter-actions">
                    <Button variant="secondary" disabled={!selectedMapTrip || loading || Boolean(loadError)} onClick={() => setShowSyncMap(true)}>
                      Open Route Map
                    </Button>
                    <Button variant="secondary" onClick={()=>{setSearchTerm('');setDriverFilter('');setCarrierFilter('');setStatusFilter('all');setCurrentPage(0);}} disabled={!searchTerm && !driverFilter && !carrierFilter && statusFilter==='all'}>Clear filters</Button>
                  </div>
                </div>
                {showSyncMap && selectedMapTrip && (
                  <TripMapDialog trip={selectedMapTrip} trips={currentItems} profitabilityDrafts={profitabilityDrafts} onEstimateChange={updateProfitabilityDraft} onSelect={setSelectedMapTrip} onClose={() => setShowSyncMap(false)} />
                )}
                <div
                  id="manageTable_wrapper"
                  className="dataTables_wrapper form-inline dt-bootstrap no-footer"
                >
                  <div className="row">
                    <div className="col-sm-12">
                      <div className="table-responsive">
                      <table
                        id="manageTable"
                        className="table table-bordered table-striped dataTable no-footer"
                        role="grid"
                        aria-describedby="manageTable_info"
                        style={{ width: '100%', minWidth: 1280 }}
                      >
                        <thead>
                          <tr role="row">
                            <th scope="col"><input type="checkbox" aria-label="Select all trips on this page" checked={currentItems.length > 0 && currentItems.every(trip => profitSelection.includes(profitabilityKey(trip)))} disabled={!currentItems.length || loading || Boolean(loadError)} onChange={event => {
                              const keys = currentItems.map(profitabilityKey);
                              setProfitSelection(current => event.target.checked ? [...new Set([...current, ...keys])] : current.filter(key => !keys.includes(key)));
                            }} /> Trip / order</th>
                            <th scope="col">Customer &amp; Carrier</th>
                            <th scope="col">Pickup Date &amp; Time</th>
                            <th scope="col">Delivery Date &amp; Time</th>
                            <th scope="col">Assigned Driver</th>
                            <th scope="col">Assigned Truck</th>
                            <th scope="col">Documents</th>
                            <th className="trip-actions-heading">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loading && <tr><td colSpan={8} className="text-center text-muted p-4"><i className="fa fa-spinner fa-spin" /> Loading trips…</td></tr>}
                          {!loading && !loadError && currentItems.length === 0 && (
                            <tr><td colSpan={8} className="text-center text-muted p-4">No trips match these filters. Adjust the search or clear filters.</td></tr>
                          )}
                          {!loading && !loadError && currentItems.map((item) => {
                            const isMapSelected = selectedMapTrip && String(selectedMapTrip.id) === String(item.id);
                            const attention = dispatchAttentionReasons(item);
                            const nextAction = dispatchNextAction(item);
                            return (
                            <React.Fragment key={item.id}>
                            <tr
                              role="row"
                              className={`${isMapSelected ? "info " : ""}${attention.length ? "trip-row-needs-attention" : ""}`}
                              style={{ cursor: "pointer" }}
                              onClick={() => {
                                setSelectedMapTrip(item);
                                setShowSyncMap(true);
                              }}
                            >
                              <td><input type="checkbox" aria-label={`Select trip ${item.tmsTriptId || item.id}`} checked={profitSelection.includes(profitabilityKey(item))} onClick={event => event.stopPropagation()} onChange={() => setProfitSelection(current => current.includes(profitabilityKey(item)) ? current.filter(key => key !== profitabilityKey(item)) : [...current, profitabilityKey(item)])} />{' '}<strong>{item.customer_orderno || item.loadno || `Trip ${item.id}`}</strong>{item.split_role && <span className={`label ${item.split_role === 'PARENT' ? 'label-default' : 'label-info'} ml-1`}>{item.split_role === 'PARENT' ? 'Split parent' : `Leg ${item.split_role}`}</span>}<div className="small text-muted">Trip ID {item.tmsTriptId || item.id}{item.order_id ? ` · Order #${item.order_id}` : ''}{item.planned_miles ? ` · ${Number(item.planned_miles).toLocaleString()} mi` : ''}</div></td>
                              <td>
                                <div>{item.company || item.customer_name || '—'}</div>
                                <div className="small text-muted">
                                  {item.carrier_name ? (
                                    item.carrier_id ? <Link to={`/carriers/edit/${item.carrier_id}`} onClick={(e) => e.stopPropagation()}><strong>{item.carrier_name}</strong></Link> : <strong>{item.carrier_name}</strong>
                                  ) : 'Carrier not assigned'}
                                </div>
                              </td>
                              <td style={{ minWidth: 210 }}>
                                <div><strong>{item.pickup_date ? String(item.pickup_date).slice(0, 10) : '—'}</strong> {item.pickuptime ? <span className="badge bg-light text-dark border">{item.pickuptime}</span> : ''}</div>
                                <div className="small text-muted"><i className="fa fa-circle text-success" /> {item.pickup_address || 'Pickup not set'}</div>
                              </td>
                              <td style={{ minWidth: 210 }}>
                                <div><strong>{item.deliver_date || item.delivery_date ? String(item.deliver_date || item.delivery_date).slice(0, 10) : '—'}</strong> {item.deliverytime ? <span className="badge bg-light text-dark border">{item.deliverytime}</span> : ''}</div>
                                <div className="small text-muted"><i className="fa fa-map-marker text-danger" /> {item.delivery_address || 'Delivery not set'}</div>
                              </td>
                              <td>
                                <strong>{item.driver_name || item.driver || (item.driver_id && String(item.driver_id) !== '0' ? `Driver ${item.driver_id}` : 'Unassigned')}</strong>
                                {item.driver_record_id && (
                                  <div onClick={(e) => e.stopPropagation()}><Link to={`/driveredit/${item.driver_record_id}`} className="small">View driver</Link></div>
                                )}
                                {item.driver_phone && <div className="small text-muted">{item.driver_phone}</div>}
                                {item.assigned_date && <div className="small text-muted">Assigned: {String(item.assigned_date).slice(0, 10)}</div>}
                              </td>
                              <td>
                                <strong>{item.truck_number || item.truckunitnumber || 'Unassigned'}</strong>
                                <div className="small text-muted">Trailer: {item.trailer_number || item.trailortype || '—'}</div>
                              </td>
                              <td>{item.custom_paper_name || item.custom_paper ? <span className="label label-info">{item.custom_paper_name || item.custom_paper}</span> : <span className="text-muted">No document attached</span>}{!!attention.length && <div className="trip-attention-list">{attention.slice(0, 2).map(reason => <span key={reason}>{reason}</span>)}</div>}</td>
                              <td className="trip-actions-cell" style={{ opacity: item.status === 'CANCELLED' ? 0.65 : 1 }} onClick={(e) => e.stopPropagation()}>
                                <div className="trip-actions-primary">
                                <Link to={nextAction.to} className={`btn btn-sm btn-${nextAction.tone === 'primary' ? 'primary' : nextAction.tone === 'danger' ? 'danger' : nextAction.tone === 'warning' ? 'warning' : 'info'}`}>
                                  {nextAction.label}
                                </Link>
                                <button
                                  type="button"
                                  className={`btn btn-sm ${isMapSelected ? 'btn-primary' : 'btn-default'}`}
                                  onClick={() => {
                                    setSelectedMapTrip(item);
                                    setShowSyncMap(true);
                                  }}
                                >
                                  Show on Map
                                </button>
                                {!['COMPLETED', 'CANCELLED', 'CANCELED', 'SPLIT'].includes(String(item.status || '').toUpperCase()) && item.tmsTriptId && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => openWorkflowModal(item, false)}
                                    >
                                      <i className="fa fa-pencil" /> Update / Complete Trip
                                    </button>
                                  </>
                                )}
                                {String(item.status || '').toUpperCase() === 'COMPLETED' && item.tmsTriptId && (
                                  <button
                                    type="button"
                                    className="btn btn-default btn-sm"
                                    onClick={() => openWorkflowModal(item, true)}
                                  >
                                    Audit History
                                  </button>
                                )}
                                {String(item.status || '').toUpperCase() === 'SPLIT' && (
                                  <Link to={`/trips/split/${encodeURIComponent(item.trip_row_id || item.tmsTriptId || item.id)}`} className="btn btn-default btn-sm">
                                    <i className="fa fa-code-fork" /> View A / B split
                                  </Link>
                                )}
                                </div>
                                <details className="trip-actions-more">
                                  <summary>More actions</summary>
                                  <div className="trip-actions-menu">
                                <Link
                                  to={`/trips/update/${item.id}`}
                                  className="btn btn-default btn-sm"
                                >
                                  <i className="fa fa-edit" /> Edit
                                </Link>
                                <a
                                  target="_blank"
                                  rel="noreferrer"
                                  href={`${BASE_URL}pdf/invoice_log.php?id=${encodeURIComponent(item.order_id || item.id)}${item.trip_row_id ? `&trip_id=${encodeURIComponent(item.trip_row_id)}` : ''}`}
                                  className="btn btn-danger btn-sm"
                                >
                                  Dispatch
                                </a>
                                {item.tmsTriptId && (
                                  <Link
                                    to={`/tripviewer/${item.tmsTriptId}`}
                                    className="btn btn-default btn-sm"
                                  >
                                    Map
                                  </Link>
                                )}
                                <Link to={invoiceTripUrl(item.tmsTriptId)} className="btn btn-warning btn-sm">Invoice</Link>
                                <Link
                                  to={`/trips/assign/${encodeURIComponent(item.tmsTriptId || item.id)}`}
                                  className="btn btn-success btn-sm"
                                >
                                  Assign
                                </Link>
                                {String(item.status || '').toUpperCase() !== 'SPLIT' && <Link
                                  to={`/trips/split/${encodeURIComponent(item.trip_row_id || item.tmsTriptId || item.id)}`}
                                  className="btn btn-sm btn-warning"
                                >
                                  <i className="fa fa-code-fork" /> Split into A / B
                                </Link>}
                                <Link
                                  to={`/trips/add-stop/${item.id}`}
                                  className="btn btn-sm btn-info"
                                >
                                  Add Stop
                                </Link>
                                <Link
                                  to={`/trips/review/${encodeURIComponent(item.tmsTriptId || item.id)}`}
                                  className="btn btn-sm btn-primary"
                                >
                                  Review P&amp;L
                                </Link>
                                {/* Safe Cancel — replaces hard delete */}
                                {item.status !== 'CANCELLED' && item.status !== 'COMPLETED' && (
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    title="Cancel this trip (records preserved)"
                                    onClick={() => handleCancel(item)}
                                    disabled={cancellingId === item.id}
                                  >
                                    <i className={`fa ${cancellingId === item.id ? 'fa-spinner fa-spin' : 'fa-ban'}`} /> Cancel
                                  </button>
                                )}
                                  </div>
                                </details>
                              </td>
                            </tr>
                            <tr className="trip-status-row">
                              <td colSpan={8}><TripStatusBar trip={item} /></td>
                            </tr>
                            </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <div className="col-sm-5">
                      <div
                        className="dataTables_info"
                        id="manageTable_info"
                        role="status"
                        aria-live="polite"
                      >
                        Showing {filteredTrips.length ? offset + 1 : 0} to{" "}
                        {Math.min(offset + itemsPerPage, filteredTrips.length)} of{" "}
                        {filteredTrips.length} entries
                      </div>
                    </div>
                    <div className="col-sm-7">
                      <ReactPaginate forcePage={pageCount > 0 ? currentPage : undefined} renderOnZeroPageCount={null}                         previousLabel={"Previous"}
                        nextLabel={"Next"}
                        breakLabel={"..."}
                        breakClassName={"break-me"}
                        pageCount={pageCount}
                        marginPagesDisplayed={2}
                        pageRangeDisplayed={5}
                        onPageChange={handlePageClick}
                        containerClassName={"pagination"}
                        subContainerClassName={"pages pagination"}
                        activeClassName={"active"}
                      />
                    </div>
                  </div>
                </div>
              </div>
              {/* /.box-body */}
            </div>
            {/* /.box */}
          </div>
          {/* col-md-12 */}
        </div>
        {/* /.row */}
      </section>

      {workflowTrip && (
        <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.45)' }} role="dialog" aria-modal="true" aria-labelledby="trip-workflow-modal-title">
          <div className="modal-dialog modal-lg" style={{ maxWidth: 880 }}>
            <div className="modal-content">
              <div className="modal-header">
                <h4 className="modal-title" id="trip-workflow-modal-title">
                  Dispatch Status &amp; Completion — {workflowTrip.customer_orderno || workflowTrip.loadno || workflowTrip.tmsTriptId}
                </h4>
                <button type="button" className="close" aria-label="Close modal" disabled={workflowSaving} onClick={() => setWorkflowTrip(null)}>
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="modal-body" style={{ maxHeight: '75vh', overflowY: 'auto' }}>
                {workflowError && <Alert tone="danger" title="Dispatch action issue">{workflowError}</Alert>}
                {readinessLoading ? (
                  <p className="text-muted">Loading readiness, documents, and audit trail…</p>
                ) : readiness ? (
                  <>
                    <div className="well well-sm">
                      <strong>Current Trip State:</strong> {readiness.trip?.status} ·{" "}
                      <strong>Milestone:</strong> {readiness.trip?.dispatch_status || 'CREATED'} ·{" "}
                      <strong>Delivery Confirmed:</strong> {readiness.delivery_confirmed ? 'Yes' : 'No'} ·{" "}
                      <strong>POD Uploaded:</strong> {readiness.has_pod ? 'Yes' : 'Missing'}
                    </div>
                    <TripStatusBar trip={readiness.trip} />
                    <section className="panel panel-default p-3" style={{ border: '1px solid #ddd', borderRadius: 6, marginBottom: 12 }}>
                      <strong>Customer tracking access</strong>
                      <p className="small text-muted mb-2">Create a seven-day, read-only shipment link. It excludes rates, driver contact details, exact GPS, internal notes and compliance conclusions.</p>
                      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
                        <button type="button" className="btn btn-default btn-sm" disabled={trackingBusy} onClick={createTrackingLink}>{trackingBusy ? 'Creating…' : 'Create & copy tracking link'}</button>
                        {trackingUrl && <input aria-label="Customer tracking URL" className="form-control input-sm" readOnly value={trackingUrl} style={{ minWidth: 360, flex: 1 }} onFocus={event => event.target.select()} />}
                      </div>
                      {!!trackingLinks.length && <ul className="list-unstyled mb-0">{trackingLinks.slice(0,5).map(link => <li key={link.id} className="d-flex justify-content-between align-items-center gap-2 py-1">
                        <span className="small">Created {new Date(link.created_at).toLocaleString()} · {link.revoked_at ? 'Revoked' : new Date(link.expires_at).getTime() <= Date.now() ? 'Expired' : `Expires ${new Date(link.expires_at).toLocaleString()}`} · {link.view_count} views</span>
                        {!link.revoked_at && new Date(link.expires_at).getTime() > Date.now() && <button type="button" className="btn btn-danger btn-xs" disabled={trackingBusy} onClick={() => revokeTrackingLink(link.id)}>Revoke</button>}
                      </li>)}</ul>}
                    </section>

                    {String(readiness.trip?.status || '').toUpperCase() !== 'COMPLETED' && (
                      <>
                        <div className="form-group">
                          <label htmlFor="dispatch-milestone-note">Reason / Dispatcher Note (logged with user &amp; timestamp)</label>
                          <input
                            id="dispatch-milestone-note"
                            type="text"
                            className="form-control"
                            placeholder="Optional note for milestone change"
                            value={milestoneNote}
                            onChange={(e) => setMilestoneNote(e.target.value)}
                            disabled={workflowSaving}
                          />
                        </div>

                        <div className="mb-3">
                          <strong>Dispatch Milestone Controls:</strong>
                          <div className="d-flex flex-wrap gap-2 mt-2">
                            {DISPATCH_MILESTONES.map((m) => (
                              <button
                                key={m.key}
                                type="button"
                                className={`btn btn-sm ${readiness.trip?.dispatch_status === m.key ? 'btn-primary' : 'btn-default'}`}
                                disabled={workflowSaving}
                                onClick={() => handleMilestoneUpdate(m.key)}
                              >
                                {m.label}
                              </button>
                            ))}
                            <button
                              type="button"
                              className="btn btn-sm btn-warning"
                              onClick={() => setShowMissingDocsPanel((v) => !v)}
                            >
                              Review Missing Documents ({(readiness.missing_documents || []).length})
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    {(showMissingDocsPanel || (readiness.missing_items || []).length > 0) && (
                      <div className={`alert ${(readiness.missing_items || []).length > 0 ? 'alert-warning' : 'alert-success'}`}>
                        <strong>Documents &amp; Completion Checklist:</strong>
                        {(readiness.missing_items || []).length > 0 ? (
                          <ul className="mb-2 mt-1">
                            {readiness.missing_items.map((item, idx) => <li key={idx}>{item}</li>)}
                          </ul>
                        ) : (
                          <p className="mb-1 mt-1">All required delivery and POD requirements are satisfied.</p>
                        )}

                        {!!readiness.communications?.length && (
                          <section className="panel panel-default p-3" style={{ border: '1px solid #ddd', borderRadius: 6, marginBottom: 12 }}>
                            <strong>Customer communications history</strong>
                            <p className="small text-muted">Email attempts and tracking-link access are shown separately from operational milestone evidence.</p>
                            <div className="table-responsive"><table className="table table-condensed">
                              <thead><tr><th>Time</th><th>Channel</th><th>Status / target</th><th>Attempts / detail</th></tr></thead>
                              <tbody>{readiness.communications.map(item => <tr key={`${item.kind}-${item.id}`}>
                                <td>{item.at ? new Date(item.at).toLocaleString() : '—'}</td>
                                <td>{item.kind === 'MILESTONE_EMAIL' ? `${item.milestone || 'Status'} email` : `Customer tracking link${item.customer_acknowledged?' · viewed':' · not viewed yet'}`}</td>
                                <td><span className={`label ${item.status === 'SENT' || item.status === 'ACTIVE' ? 'label-success' : item.status === 'FAILED' || item.status === 'EXPIRED' ? 'label-warning' : 'label-default'}`}>{item.status}</span><div className="small text-muted">{item.target}</div></td>
                                <td>{item.kind === 'CUSTOMER_TRACKING_LINK' ? `${item.attempts} views` : `${item.attempts} attempts`}{item.first_viewed_at ? <div className="small text-success">First viewed {new Date(item.first_viewed_at).toLocaleString()}</div> : null}{item.error ? <div className="small text-danger">{item.error}</div> : null}{item.next_attempt_at ? <div className="small text-muted">Next/expiry: {new Date(item.next_attempt_at).toLocaleString()}</div> : null}</td>
                              </tr>)}</tbody>
                            </table></div>
                          </section>
                        )}
                        <div className="small">
                          Attached documents ({(readiness.documents || []).length}):{" "}
                          {(readiness.documents || []).length > 0
                            ? readiness.documents.map((d) => `${d.imagetype} (#${d.id})`).join(', ')
                            : 'None'}
                        </div>
                      </div>
                    )}

                    {String(readiness.trip?.status || '').toUpperCase() !== 'COMPLETED' && (
                      <div className="panel panel-default p-3" style={{ border: '1px solid #ddd', borderRadius: 6, marginBottom: 12 }}>
                        <strong>Finalize Trip Completion</strong>
                        <p className="small text-muted mb-2">Operational trip completion does not close or alter invoice payments or driver payroll settlement.</p>
                        {!readiness.delivery_confirmed && (
                          <label className="d-flex align-items-center gap-2 mb-2">
                            <input type="checkbox" checked={confirmDeliveredCheck} onChange={(e) => setConfirmDeliveredCheck(e.target.checked)} disabled={workflowSaving} />
                            <span>Confirm delivery milestone as Delivered now</span>
                          </label>
                        )}
                        {(readiness.missing_items || []).length > 0 && (
                          <>
                            <label className="d-flex align-items-center gap-2 mb-2">
                              <input type="checkbox" checked={exceptionOverride} onChange={(e) => setExceptionOverride(e.target.checked)} disabled={workflowSaving} />
                              <span>Complete with documented exception (when driver POD/update is delayed)</span>
                            </label>
                            {exceptionOverride && (
                              <input
                                type="text"
                                className="form-control mb-2"
                                placeholder="Required documented exception reason (min 5 chars)"
                                value={exceptionReason}
                                onChange={(e) => setExceptionReason(e.target.value)}
                                disabled={workflowSaving}
                              />
                            )}
                          </>
                        )}
                        <button type="button" className="btn btn-success" disabled={workflowSaving} onClick={handleCompleteTrip}>
                          {workflowSaving ? 'Completing...' : 'Complete Trip'}
                        </button>
                      </div>
                    )}

                    <div>
                      <strong>Milestone &amp; Completion Audit History</strong>
                      <table className="table table-condensed table-striped mt-1 mb-0">
                        <thead>
                          <tr><th>When</th><th>Actor</th><th>Change</th><th>Reason / Note</th></tr>
                        </thead>
                        <tbody>
                          {(readiness.history || []).length > 0 ? readiness.history.map((h) => (
                            <tr key={h.id}>
                              <td><small>{h.created_at}</small></td>
                              <td><small>{h.actor_name || `User ${h.actor_user_id}`} ({h.actor_role})</small></td>
                              <td><small>{h.previous_status || '—'} → <strong>{h.new_status}</strong></small></td>
                              <td><small>{h.note || '—'}</small></td>
                            </tr>
                          )) : (
                            <tr><td colSpan={4} className="text-muted text-center">No status events recorded yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : null}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-default" disabled={workflowSaving} onClick={() => setWorkflowTrip(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Triplist;
