/* eslint-disable jsx-a11y/no-redundant-roles */
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import "../../design-system/forms.css";

const TRAILER_TYPES = [
  "BOX TRUCK",
  'Dry VAN 53"',
  'Refirigrated Trailors/Reefers Vn 53"',
  'Refirigrated Trailors/Reefers Vn 28"',
  "Flatbed Trailors",
  "Step Deck/Single Drop Trailors",
  "Low Boy or Double-Drop Trailors",
  "RGN OR Removable GooSeneck Trailors",
  "Constoga or Curtainside Trailors",
  "Sprinter VAN",
  "20 feet sea container(closed top)",
  "20 feet sea container(open top)",
  "40 feet sea container(closed top)",
  "40 feet sea container(open top)",
  "Auto Carrier Trailer",
  "Beverage Rack Trailer",
  "Chassis",
  "Container(closed top)",
  "Container(open top)",
  "Double-drop trailer",
  "Drop back Trailer",
];

const STATE_OPTIONS = [
  { value: "AB", label: "Alberta (AB)" },
  { value: "BC", label: "British Columbia (BC)" },
  { value: "MB", label: "Manitoba (MB)" },
  { value: "NB", label: "New Brunswick (NB)" },
  { value: "NL", label: "Newfoundland and Labrador (NL)" },
  { value: "NT", label: "Northwest Territories (NT)" },
  { value: "NS", label: "Nova Scotia (NS)" },
  { value: "NU", label: "Nunavut (NU)" },
  { value: "ON", label: "Ontario (ON)" },
  { value: "PE", label: "Prince Edward Island (PE)" },
  { value: "QC", label: "Quebec (QC)" },
  { value: "SK", label: "Saskatchewan (SK)" },
  { value: "YT", label: "Yukon (YT)" },
  { value: "AL", label: "Alabama (AL)" },
  { value: "CA", label: "California (CA)" },
  { value: "FL", label: "Florida (FL)" },
  { value: "GA", label: "Georgia (GA)" },
  { value: "IL", label: "Illinois (IL)" },
  { value: "IN", label: "Indiana (IN)" },
  { value: "KY", label: "Kentucky (KY)" },
  { value: "MI", label: "Michigan (MI)" },
  { value: "MN", label: "Minnesota (MN)" },
  { value: "NJ", label: "New Jersey (NJ)" },
  { value: "NY", label: "New York (NY)" },
  { value: "OH", label: "Ohio (OH)" },
  { value: "PA", label: "Pennsylvania (PA)" },
  { value: "TX", label: "Texas (TX)" },
  { value: "WA", label: "Washington (WA)" },
  { value: "WI", label: "Wisconsin (WI)" },
];

const DOC_FIELDS = [
  { id: "cab_card_file", label: "Cab Card" },
  { id: "ownership_document", label: "Ownership Document" },
  { id: "inspection_document", label: "Inspection Document" },
  { id: "insurance_document", label: "Insurance Document" },
  { id: "permit_document", label: "Permit Document" },
];

const INITIAL_FORM = {
  trailor: "",
  plate_number: "",
  vin_number: "",
  trailer_type: "",
  make: "",
  model: "",
  year: "",
  registered_weight: "",
  weightunits: "Kilograms",
  owner_name: "",
  country: "CA",
  province: "",
  permit_number: "",
  permit_issue_date: "",
  permit_expiry_date: "",
  ownership_type: "owned",
  owner_address: "",
  status: "active",
  notes: "",
  inspection_expiry: "",
  insurance_expiry: "",
  assigned_truck_id: "",
  seal_number: "",
  length: "",
  lengthunits: "Feet",
  width: "",
  widthunits: "Feet",
  height: "",
  heightunits: "Feet",
  color: "",
  gps: "",
  fleet: "",
  third: "NO",
};

const toDateVal = (val) => {
  if (!val) return "";
  const s = String(val).trim();
  if (!s || s === "0000-00-00" || s === "null") return "";
  return s.slice(0, 10);
};

const Updatetrailors = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [files, setFiles] = useState({});
  const [existingDocs, setExistingDocs] = useState({});
  const [existingImage, setExistingImage] = useState("");
  const [trucksList, setTrucksList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    const fetchTrailerData = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const res = await axios.get(`${BASE_URL}api/updatetrailors/${id}`, { withCredentials: true });
        if (!active) return;
        const payload = res.data || {};
        if (payload.status === false) {
          throw new Error(payload.message || "Failed to load trailer data.");
        }
        const apiData = payload.product_data || payload;
        if (!apiData || (!apiData.id && !apiData.trailor && !apiData.plateno && !apiData.plate_number)) {
          throw new Error("Trailer not found.");
        }

        const mapped = {
          ...INITIAL_FORM,
          trailor: apiData.trailor || apiData.name || "",
          plate_number: apiData.plate_number || apiData.plateno || "",
          vin_number: apiData.vin_number || apiData.vin || "",
          trailer_type: apiData.trailer_type || apiData.trailortype || "",
          make: apiData.make || "",
          model: apiData.model || "",
          year: apiData.year || "",
          registered_weight: apiData.registered_weight || apiData.weight || "",
          weightunits: apiData.weightunits || apiData.weighthunits || "Kilograms",
          owner_name: apiData.owner_name || apiData.company || "",
          country: apiData.country || "CA",
          province: apiData.province || apiData.state || "",
          permit_number: apiData.permit_number || "",
          permit_issue_date: toDateVal(apiData.permit_issue_date),
          permit_expiry_date: toDateVal(apiData.permit_expiry_date),
          ownership_type: apiData.ownership_type || "owned",
          owner_address: apiData.owner_address || "",
          status: apiData.status || (String(apiData.active) === "0" ? "inactive" : "active"),
          notes: apiData.notes || apiData.remarks || "",
          inspection_expiry: toDateVal(apiData.inspection_expiry || apiData.expiarydate),
          insurance_expiry: toDateVal(apiData.insurance_expiry),
          assigned_truck_id: apiData.assigned_truck_id || "",
          seal_number: apiData.seal_number || "",
          length: apiData.length || "",
          lengthunits: apiData.lengthunits || "Feet",
          width: apiData.width || "",
          widthunits: apiData.widthunits || apiData.widthhunits || "Feet",
          height: apiData.height || "",
          heightunits: apiData.heightunits || apiData.heighthunits || "Feet",
          color: apiData.color || "",
          gps: apiData.gps || "",
          fleet: apiData.fleet || "",
          third: String(apiData.third || "").toUpperCase() === "YES" ? "YES" : "NO",
        };
        setFormData(mapped);
        setExistingImage(apiData.product_image || apiData.image || "");

        const docs = {};
        DOC_FIELDS.forEach(({ id: docId }) => {
          if (apiData[docId]) docs[docId] = apiData[docId];
        });
        setExistingDocs(docs);
        setTrucksList(Array.isArray(payload.trucks) ? payload.trucks : []);
      } catch (err) {
        if (!active) return;
        setLoadError(err.response?.data?.message || err.message || "Failed to load trailer data.");
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchTrailerData();
    return () => { active = false; };
  }, [id]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (checked ? "YES" : "NO") : value,
    }));
  };

  const handleFileChange = (e) => {
    const { name, files: inputFiles } = e.target;
    const file = inputFiles && inputFiles[0];
    setFiles((prev) => ({ ...prev, [name]: file || null }));
    if (name === "product_image" && file) {
      setExistingImage("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMessage("");
    setErrorMessage("");

    try {
      const formDataToSend = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        if (val !== null && val !== undefined) {
          formDataToSend.append(key, String(val));
        }
      });
      formDataToSend.append("plateno", formData.plate_number || "");
      formDataToSend.append("trailortype", formData.trailer_type || "");
      formDataToSend.append("vin", formData.vin_number || "");
      formDataToSend.append("weight", formData.registered_weight || "");
      formDataToSend.append("company", formData.owner_name || "");
      formDataToSend.append("state", formData.province || "");
      formDataToSend.append("remarks", formData.notes || "");
      formDataToSend.append("id", id);

      Object.entries(files).forEach(([key, file]) => {
        if (file instanceof File) {
          formDataToSend.append(key, file);
        }
      });

      const response = await axios.post(`${BASE_URL}api/updatetrailors/${id}`, formDataToSend, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (response.data?.status) {
        const msg = response.data.message || "Trailer updated successfully!";
        setSuccessMessage(msg);
        toast.success(msg);
        if (response.data.product_data?.image) {
          setExistingImage(response.data.product_data.image);
        }
      } else {
        throw new Error(response.data?.message || "Failed to update trailer.");
      }
    } catch (error) {
      const msg = error.response?.data?.message || error.message || "Error updating trailer. Please try again.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const displayTitle = formData.trailor || formData.plate_number || `Trailer #${id}`;
  const customTrailerType = formData.trailer_type && !TRAILER_TYPES.includes(formData.trailer_type);

  return (
    <div className="content-wrapper iso-form-workspace iso-entry-page">
      <section className="content-header">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h1>
              Edit Trailer <small>{displayTitle}</small>
            </h1>
            <ol className="breadcrumb">
              <li>
                <Link to="/dashboard">
                  <i className="fa fa-dashboard" /> Home
                </Link>
              </li>
              <li>
                <Link to="/trailors">Trailers</Link>
              </li>
              <li className="active">Update #{id}</li>
            </ol>
          </div>
          <Link to="/trailors" className="btn btn-warning">
            ← Back to Trailers
          </Link>
        </div>
      </section>

      <section className="content">
        {loading ? (
          <div className="box p-5 text-center">
            <div className="spinner-border text-primary mb-2" role="status" />
            <div className="text-muted">Loading trailer details...</div>
          </div>
        ) : loadError ? (
          <div className="alert alert-danger d-flex justify-content-between align-items-center">
            <span>{loadError}</span>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => navigate("/trailors")}>
              Back to Trailers
            </button>
          </div>
        ) : (
          <form role="form" onSubmit={handleSubmit} encType="multipart/form-data">
            {successMessage && (
              <div className="alert alert-success alert-dismissible fade show" role="alert">
                {successMessage}
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setSuccessMessage("")} />
              </div>
            )}
            {errorMessage && (
              <div className="alert alert-danger alert-dismissible fade show" role="alert">
                {errorMessage}
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setErrorMessage("")} />
              </div>
            )}

            {/* 1. Identity & Type */}
            <div className="box">
              <div className="box-body">
                <h4 id="trailer-identity-details">
                  <span className="label">1. TRAILER IDENTITY &amp; EQUIPMENT</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="trailor">Trailer Name / Unit # *</label>
                      <input type="text" className="form-control" id="trailor" name="trailor" value={formData.trailor} onChange={handleChange} placeholder="e.g. TRL-5301" required />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="plate_number">Plate # *</label>
                      <input type="text" className="form-control" id="plate_number" name="plate_number" value={formData.plate_number} onChange={handleChange} placeholder="Enter Plate #" required />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="vin_number">VIN #</label>
                      <input type="text" className="form-control" id="vin_number" name="vin_number" value={formData.vin_number} onChange={handleChange} placeholder="Enter VIN #" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="trailer_type">Trailer Type *</label>
                      <select className="form-control" id="trailer_type" name="trailer_type" value={formData.trailer_type} onChange={handleChange} required>
                        <option value="">Select Type</option>
                        {customTrailerType && (
                          <option value={formData.trailer_type}>{formData.trailer_type}</option>
                        )}
                        {TRAILER_TYPES.map((tp) => (
                          <option key={tp} value={tp}>{tp}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="make">Make</label>
                      <input type="text" className="form-control" id="make" name="make" value={formData.make} onChange={handleChange} placeholder="e.g. Utility, Wabash, Great Dane" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="model">Model</label>
                      <input type="text" className="form-control" id="model" name="model" value={formData.model} onChange={handleChange} placeholder="Enter Model" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="year">Year</label>
                      <input type="text" className="form-control" id="year" name="year" value={formData.year} onChange={handleChange} placeholder="Enter Year" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="fleet">Fleet</label>
                      <input type="text" className="form-control" id="fleet" name="fleet" value={formData.fleet} onChange={handleChange} placeholder="e.g. ON, Main Fleet" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="status">Status</label>
                      <select className="form-control" id="status" name="status" value={formData.status} onChange={handleChange}>
                        <option value="active">Active</option>
                        <option value="maintenance">In Maintenance</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-3 d-flex align-items-center pt-3">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" name="third" id="third" checked={formData.third === "YES"} onChange={handleChange} />
                      <label className="form-check-label fw-semibold ms-2" htmlFor="third">Third Party Trailer</label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Company, Ownership & Jurisdiction */}
            <div className="box">
              <div className="box-body">
                <h4 id="trailer-company-details">
                  <span className="label">2. OWNERSHIP, JURISDICTION &amp; ASSIGNMENT</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="owner_name">Company / Owner Name</label>
                      <input type="text" className="form-control" id="owner_name" name="owner_name" value={formData.owner_name} onChange={handleChange} placeholder="Company / Owner Name" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="ownership_type">Ownership Type</label>
                      <select className="form-control" id="ownership_type" name="ownership_type" value={formData.ownership_type} onChange={handleChange}>
                        <option value="owned">Owned</option>
                        <option value="leased">Leased</option>
                        <option value="rented">Rented</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="owner_address">Owner Address</label>
                      <input type="text" className="form-control" id="owner_address" name="owner_address" value={formData.owner_address} onChange={handleChange} placeholder="Owner Address" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="country">Registration Country</label>
                      <select className="form-control" id="country" name="country" value={formData.country} onChange={handleChange}>
                        <option value="CA">Canada</option>
                        <option value="Canada">Canada (Full)</option>
                        <option value="US">United States</option>
                        <option value="USA">USA</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="province">Registration Province / State</label>
                      <select className="form-control" id="province" name="province" value={formData.province} onChange={handleChange}>
                        <option value="">Select Province / State</option>
                        {STATE_OPTIONS.map((st) => (
                          <option key={st.value} value={st.value}>{st.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="assigned_truck_id">Assigned Truck</label>
                      {trucksList.length > 0 ? (
                        <select className="form-control" id="assigned_truck_id" name="assigned_truck_id" value={formData.assigned_truck_id} onChange={handleChange}>
                          <option value="">Unassigned</option>
                          {trucksList.map((tr) => (
                            <option key={tr.id} value={tr.id}>{tr.label}</option>
                          ))}
                        </select>
                      ) : (
                        <input type="text" className="form-control" id="assigned_truck_id" name="assigned_truck_id" value={formData.assigned_truck_id} onChange={handleChange} placeholder="Truck ID" />
                      )}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="gps">GPS Device #</label>
                      <input type="text" className="form-control" id="gps" name="gps" value={formData.gps} onChange={handleChange} placeholder="GPS Device #" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="seal_number">Seal Number</label>
                      <input type="text" className="form-control" id="seal_number" name="seal_number" value={formData.seal_number} onChange={handleChange} placeholder="Seal Number" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="color">Color</label>
                      <input type="text" className="form-control" id="color" name="color" value={formData.color} onChange={handleChange} placeholder="Color" />
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="form-group">
                      <label htmlFor="notes">Notes / Remarks</label>
                      <textarea className="form-control" id="notes" name="notes" rows="2" value={formData.notes} onChange={handleChange} placeholder="Notes / Remarks..." />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Dimensions & Weight */}
            <div className="box">
              <div className="box-body">
                <h4 id="trailer-specs-details">
                  <span className="label">3. TRAILER SPECIFICATIONS &amp; DIMENSIONS</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="length">Length</label>
                      <div className="input-group">
                        <input type="number" className="form-control" id="length" name="length" value={formData.length} onChange={handleChange} placeholder="53" />
                        <select className="form-control" name="lengthunits" value={formData.lengthunits} onChange={handleChange} style={{ maxWidth: 95 }}>
                          <option value="Feet">Feet</option>
                          <option value="Inches">Inches</option>
                          <option value="Meter">Meter</option>
                          <option value="Cms">Cms</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="width">Width</label>
                      <div className="input-group">
                        <input type="number" className="form-control" id="width" name="width" value={formData.width} onChange={handleChange} placeholder="8.5" />
                        <select className="form-control" name="widthunits" value={formData.widthunits} onChange={handleChange} style={{ maxWidth: 95 }}>
                          <option value="Feet">Feet</option>
                          <option value="Inches">Inches</option>
                          <option value="Meter">Meter</option>
                          <option value="Cms">Cms</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="height">Height</label>
                      <div className="input-group">
                        <input type="number" className="form-control" id="height" name="height" value={formData.height} onChange={handleChange} placeholder="13.5" />
                        <select className="form-control" name="heightunits" value={formData.heightunits} onChange={handleChange} style={{ maxWidth: 95 }}>
                          <option value="Feet">Feet</option>
                          <option value="Inches">Inches</option>
                          <option value="Meter">Meter</option>
                          <option value="Cms">Cms</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="registered_weight">Max Weight</label>
                      <div className="input-group">
                        <input type="number" className="form-control" id="registered_weight" name="registered_weight" value={formData.registered_weight} onChange={handleChange} placeholder="Weight" />
                        <select className="form-control" name="weightunits" value={formData.weightunits} onChange={handleChange} style={{ maxWidth: 110 }}>
                          <option value="Kilograms">Kilograms</option>
                          <option value="Pounds">Pounds</option>
                          <option value="Tons">Tons</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Permits, Expiries & Documents */}
            <div className="box">
              <div className="box-body">
                <h4 id="trailer-documents-details">
                  <span className="label">4. PERMITS, EXPIRIES &amp; DOCUMENTS</span>
                </h4>
                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="permit_number">Permit Number</label>
                      <input type="text" className="form-control" id="permit_number" name="permit_number" value={formData.permit_number} onChange={handleChange} placeholder="Permit #" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="permit_issue_date">Permit Issue Date</label>
                      <input type="date" className="form-control" id="permit_issue_date" name="permit_issue_date" value={formData.permit_issue_date} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="permit_expiry_date">Permit Expiry Date</label>
                      <input type="date" className="form-control" id="permit_expiry_date" name="permit_expiry_date" value={formData.permit_expiry_date} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="inspection_expiry">Inspection Expiry</label>
                      <input type="date" className="form-control" id="inspection_expiry" name="inspection_expiry" value={formData.inspection_expiry} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="insurance_expiry">Insurance Expiry</label>
                      <input type="date" className="form-control" id="insurance_expiry" name="insurance_expiry" value={formData.insurance_expiry} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="product_image">Trailer Image Upload</label>
                      <input type="file" className="form-control" id="product_image" name="product_image" accept="image/*" onChange={handleFileChange} />
                      {existingImage && (
                        <small className="help-block">Current image: {existingImage}</small>
                      )}
                    </div>
                  </div>
                </div>
                <div className="row g-3">
                  {DOC_FIELDS.map((doc) => (
                    <div className="col-md-4" key={doc.id}>
                      <div className="border rounded p-3 h-100 bg-light">
                        <label className="fw-semibold mb-2" htmlFor={doc.id}>{doc.label}</label>
                        <input
                          type="file"
                          className="form-control"
                          id={doc.id}
                          name={doc.id}
                          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                          onChange={handleFileChange}
                        />
                        {existingDocs[doc.id] ? (
                          <div className="small text-success mt-1 text-truncate" title={existingDocs[doc.id]}>
                            On file: {existingDocs[doc.id]}
                          </div>
                        ) : (
                          <small className="text-muted">Leave blank to keep existing file</small>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="entry-footer-actions">
              <Link to="/trailors" className="btn btn-warning">Cancel</Link>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving Changes..." : "Update Trailer"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

export default Updatetrailors;
