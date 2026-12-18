/* eslint-disable jsx-a11y/no-redundant-roles */
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import "../../design-system/forms.css";

const STATE_OPTIONS = [
  { group: "Canada", value: "AB", label: "Alberta (AB)" },
  { group: "Canada", value: "BC", label: "British Columbia (BC)" },
  { group: "Canada", value: "MB", label: "Manitoba (MB)" },
  { group: "Canada", value: "NB", label: "New Brunswick (NB)" },
  { group: "Canada", value: "NL", label: "Newfoundland and Labrador (NL)" },
  { group: "Canada", value: "NT", label: "Northwest Territories (NT)" },
  { group: "Canada", value: "NS", label: "Nova Scotia (NS)" },
  { group: "Canada", value: "NU", label: "Nunavut (NU)" },
  { group: "Canada", value: "ON", label: "Ontario (ON)" },
  { group: "Canada", value: "PE", label: "Prince Edward Island (PE)" },
  { group: "Canada", value: "QC", label: "Quebec (QC)" },
  { group: "Canada", value: "SK", label: "Saskatchewan (SK)" },
  { group: "Canada", value: "YT", label: "Yukon (YT)" },
  { group: "United States", value: "AL", label: "Alabama (AL)" },
  { group: "United States", value: "AZ", label: "Arizona (AZ)" },
  { group: "United States", value: "CA", label: "California (CA)" },
  { group: "United States", value: "CO", label: "Colorado (CO)" },
  { group: "United States", value: "FL", label: "Florida (FL)" },
  { group: "United States", value: "GA", label: "Georgia (GA)" },
  { group: "United States", value: "IL", label: "Illinois (IL)" },
  { group: "United States", value: "IN", label: "Indiana (IN)" },
  { group: "United States", value: "KY", label: "Kentucky (KY)" },
  { group: "United States", value: "MI", label: "Michigan (MI)" },
  { group: "United States", value: "MN", label: "Minnesota (MN)" },
  { group: "United States", value: "NC", label: "North Carolina (NC)" },
  { group: "United States", value: "ND", label: "North Dakota (ND)" },
  { group: "United States", value: "NJ", label: "New Jersey (NJ)" },
  { group: "United States", value: "NY", label: "New York (NY)" },
  { group: "United States", value: "OH", label: "Ohio (OH)" },
  { group: "United States", value: "PA", label: "Pennsylvania (PA)" },
  { group: "United States", value: "TX", label: "Texas (TX)" },
  { group: "United States", value: "WA", label: "Washington (WA)" },
  { group: "United States", value: "WI", label: "Wisconsin (WI)" },
];

const COMPLIANCE_FIELDS = [
  { doc: "registration_doc", expiry: "registration_expiry", label: "Registration" },
  { doc: "ownership_doc", expiry: "ownership_expiry", label: "Ownership" },
  { doc: "lease_agreement_doc", expiry: "lease_agreement_expiry", label: "Lease Agreement" },
  { doc: "insurance_doc", expiry: "insurance_expiry", label: "Insurance" },
  { doc: "insurance_certificate_doc", expiry: "insurance_certificate_expiry", label: "Insurance Certificate" },
  { doc: "safety_doc", expiry: "safety_expiry", label: "Safety Certificate" },
  { doc: "maintenance_doc", expiry: "maintenance_expiry", label: "Maintenance" },
  { doc: "permit_doc", expiry: "permit_expiry", label: "Permit" },
  { doc: "ifta_doc", expiry: "ifta_expiry", label: "IFTA Decal / License" },
  { doc: "ucr_doc", expiry: "ucr_expiry", label: "UCR" },
  { doc: "dot_doc", expiry: "dot_expiry", label: "DOT" },
  { doc: "irplate_doc", expiry: "irplate_expiry", label: "IRP Plate" },
  { doc: "inspection_doc", expiry: "inspection_expiry", label: "Annual Inspection" },
];

const INITIAL_FORM = {
  name: "",
  unitno: "",
  plateno: "",
  trucktype: "",
  vin: "",
  make: "",
  model: "",
  year: "",
  fleet: "",
  fueltype: "",
  fuelcard1: "",
  fuelcard2: "",
  fuelcard3: "",
  driver1: "",
  driver2: "",
  remarks: "",
  company: "",
  country: "Canada",
  state: "",
  odometer: "",
  units: "Miles",
  owner: "",
  length: "",
  lengthunits: "ft",
  width: "",
  widthunits: "ft",
  height: "",
  heightunits: "ft",
  weight: "",
  weightunits: "lb",
  axles: "5",
  gps: "",
  color: "",
  status: "active",
  ifta: false,
  owneroperated: false,
  product_image: null,
  image: "",
  registration_expiry: "",
  ownership_expiry: "",
  lease_agreement_expiry: "",
  insurance_expiry: "",
  insurance_certificate_expiry: "",
  safety_expiry: "",
  maintenance_expiry: "",
  permit_expiry: "",
  ifta_expiry: "",
  ucr_expiry: "",
  dot_expiry: "",
  irplate_expiry: "",
  inspection_expiry: "",
};

const toDateValue = (val) => {
  if (!val) return "";
  const s = String(val).trim();
  if (!s || s === "0000-00-00" || s === "null") return "";
  return s.slice(0, 10);
};

const isTrueFlag = (val) => {
  if (typeof val === "boolean") return val;
  const s = String(val || "").trim().toLowerCase();
  return s === "yes" || s === "1" || s === "true" || s === "y";
};

const Updatetrucks = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [docFiles, setDocFiles] = useState({});
  const [existingDocs, setExistingDocs] = useState({});
  const [driversList, setDriversList] = useState([]);
  const [truckTypesList, setTruckTypesList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let active = true;
    const loadTruck = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const res = await axios.get(`${BASE_URL}api/updatetrucks/${id}`, { withCredentials: true });
        if (!active) return;
        const payload = res.data || {};
        if (payload.status === false || !payload.product_data) {
          throw new Error(payload.message || "Could not load truck details.");
        }
        const t = payload.product_data;
        const unit = t.truckunitnumber || t.unitno || "";

        const nextForm = {
          ...INITIAL_FORM,
          ...t,
          name: t.name || unit || "",
          unitno: unit,
          remarks: t.remarks || t.stopnotes || "",
          weightunits: t.weightunits || t.weigthunits || "lb",
          lengthunits: t.lengthunits || "ft",
          widthunits: t.widthunits || "ft",
          heightunits: t.heightunits || "ft",
          units: t.units || "Miles",
          country: t.country || "Canada",
          axles: t.axles || "5",
          status: t.status || (String(t.active) === "0" ? "inactive" : "active"),
          ifta: isTrueFlag(t.ifta),
          owneroperated: isTrueFlag(t.owneroperated),
          product_image: null,
        };
        COMPLIANCE_FIELDS.forEach(({ expiry }) => {
          nextForm[expiry] = toDateValue(t[expiry]);
        });
        Object.keys(nextForm).forEach((k) => {
          if (nextForm[k] === null || nextForm[k] === undefined) {
            if (typeof INITIAL_FORM[k] === "boolean") nextForm[k] = false;
            else if (k !== "product_image") nextForm[k] = "";
          }
        });

        const docs = {};
        COMPLIANCE_FIELDS.forEach(({ doc }) => {
          if (t[doc]) docs[doc] = t[doc];
        });
        if (t.emergency_contact_doc) docs.emergency_contact_doc = t.emergency_contact_doc;

        setFormData(nextForm);
        setExistingDocs(docs);
        setDriversList(Array.isArray(payload.drivers) ? payload.drivers : []);
        setTruckTypesList(Array.isArray(payload.truck_types) ? payload.truck_types : []);
      } catch (err) {
        if (!active) return;
        const msg = err.response?.data?.message || err.message || "Failed to load truck details.";
        setLoadError(msg);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadTruck();
    return () => { active = false; };
  }, [id]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files && e.target.files[0];
    setFormData((prev) => ({ ...prev, product_image: file || null }));
  };

  const handleDocFileChange = (field, file) => {
    setDocFiles((prev) => ({ ...prev, [field]: file || null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage("");
    setSaveError("");

    try {
      const data = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        if (key === "product_image") {
          if (val instanceof File) data.append("product_image", val);
          return;
        }
        if (key === "image") return;
        if (typeof val === "boolean") {
          data.append(key, val ? "YES" : "NO");
        } else if (val !== null && val !== undefined) {
          data.append(key, String(val));
        }
      });
      data.append("truckunitnumber", formData.unitno || formData.name || "");
      data.append("weigthunits", formData.weightunits || "lb");

      Object.entries(docFiles).forEach(([field, file]) => {
        if (file instanceof File) {
          data.append(field, file);
        }
      });

      const res = await axios.post(`${BASE_URL}api/updatetrucks/${id}`, data, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.status) {
        const msg = res.data.message || "Truck updated successfully.";
        setSaveMessage(msg);
        toast.success(msg);
        if (res.data.product_data?.image) {
          setFormData((prev) => ({ ...prev, image: res.data.product_data.image, product_image: null }));
        }
      } else {
        throw new Error(res.data?.message || "Failed to update truck.");
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to update truck.";
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const displayTitle = formData.unitno || formData.name || `Truck #${id}`;

  return (
    <div className="content-wrapper iso-form-workspace iso-entry-page">
      <section className="content-header">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h1>
              Edit Truck <small>{displayTitle}</small>
            </h1>
            <ol className="breadcrumb">
              <li>
                <Link to="/dashboard">
                  <i className="fa fa-dashboard" /> Home
                </Link>
              </li>
              <li>
                <Link to="/trucks">Trucks</Link>
              </li>
              <li className="active">Update #{id}</li>
            </ol>
          </div>
          <Link to="/trucks" className="btn btn-warning">
            ← Back to Trucks
          </Link>
        </div>
      </section>

      <section className="content">
        {loading ? (
          <div className="box p-5 text-center">
            <div className="spinner-border text-primary mb-2" role="status" />
            <div className="text-muted">Loading truck details...</div>
          </div>
        ) : loadError ? (
          <div className="alert alert-danger d-flex justify-content-between align-items-center">
            <span>{loadError}</span>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={() => navigate("/trucks")}>
              Back to Trucks
            </button>
          </div>
        ) : (
          <form role="form" onSubmit={handleSubmit} encType="multipart/form-data">
            {saveMessage && (
              <div className="alert alert-success alert-dismissible fade show" role="alert">
                {saveMessage}
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setSaveMessage("")} />
              </div>
            )}
            {saveError && (
              <div className="alert alert-danger alert-dismissible fade show" role="alert">
                {saveError}
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setSaveError("")} />
              </div>
            )}

            {/* 1. Identity & Unit Info */}
            <div className="box">
              <div className="box-body">
                <h4 id="truck-identity-details">
                  <span className="label">1. TRUCK IDENTITY &amp; EQUIPMENT</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="name">Truck Name / Label *</label>
                      <input type="text" className="form-control" id="name" name="name" required value={formData.name} onChange={handleChange} placeholder="e.g. Unit 502" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="unitno">Unit Number #</label>
                      <input type="text" className="form-control" id="unitno" name="unitno" value={formData.unitno} onChange={handleChange} placeholder="e.g. 502" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="plateno">License Plate #</label>
                      <input type="text" className="form-control" id="plateno" name="plateno" value={formData.plateno} onChange={handleChange} placeholder="Plate #" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="vin">VIN #</label>
                      <input type="text" className="form-control" id="vin" name="vin" value={formData.vin} onChange={handleChange} placeholder="17-char VIN" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="make">Make</label>
                      <input type="text" className="form-control" id="make" name="make" value={formData.make} onChange={handleChange} placeholder="e.g. Freightliner, Volvo" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="model">Model</label>
                      <input type="text" className="form-control" id="model" name="model" value={formData.model} onChange={handleChange} placeholder="e.g. Cascadia" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="year">Year</label>
                      <input type="text" className="form-control" id="year" name="year" value={formData.year} onChange={handleChange} placeholder="e.g. 2022" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="trucktype">Truck Type</label>
                      <select className="form-control" id="trucktype" name="trucktype" value={formData.trucktype} onChange={handleChange}>
                        <option value="">Select Truck Type</option>
                        {truckTypesList.map((et) => (
                          <option key={et.id} value={et.name || et.id}>{et.name}</option>
                        ))}
                        <option value="Semi Tractor">Semi Tractor</option>
                        <option value="Sleeper Cab">Sleeper Cab</option>
                        <option value="Day Cab">Day Cab</option>
                        <option value="Straight Truck">Straight Truck</option>
                        <option value="53' Dry Van">53' Dry Van</option>
                        <option value="Reefer">Reefer</option>
                        <option value="Flatbed">Flatbed</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="color">Color</label>
                      <input type="text" className="form-control" id="color" name="color" value={formData.color} onChange={handleChange} placeholder="Color" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="status">Status</label>
                      <select className="form-control" id="status" name="status" value={formData.status} onChange={handleChange}>
                        <option value="active">Active</option>
                        <option value="locked">Locked (Assigned / Active Lock)</option>
                        <option value="maintenance">In Maintenance</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Fleet, Drivers & Fuel */}
            <div className="box">
              <div className="box-body">
                <h4 id="truck-operations-details">
                  <span className="label">2. OPERATIONS, DRIVERS &amp; FUEL</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="company">Company</label>
                      <input type="text" className="form-control" id="company" name="company" value={formData.company} onChange={handleChange} placeholder="Carrier / Company" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="owner">Owner</label>
                      <input type="text" className="form-control" id="owner" name="owner" value={formData.owner} onChange={handleChange} placeholder="Owner Name" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="fleet">Fleet / Home Terminal</label>
                      <input type="text" className="form-control" id="fleet" name="fleet" value={formData.fleet} onChange={handleChange} placeholder="e.g. ON, Main Fleet" />
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="driver1">Primary Driver</label>
                      <select className="form-control" id="driver1" name="driver1" value={formData.driver1} onChange={handleChange}>
                        <option value="">Unassigned</option>
                        {driversList.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="driver2">Co-Driver</label>
                      <select className="form-control" id="driver2" name="driver2" value={formData.driver2} onChange={handleChange}>
                        <option value="">None</option>
                        {driversList.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="gps">GPS / ELD Unit ID</label>
                      <input type="text" className="form-control" id="gps" name="gps" value={formData.gps} onChange={handleChange} placeholder="GPS / Samsara / Motive ID" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="fueltype">Fuel Type</label>
                      <select className="form-control" id="fueltype" name="fueltype" value={formData.fueltype} onChange={handleChange}>
                        <option value="">Select Fuel Type</option>
                        <option value="Diesel">Diesel</option>
                        <option value="Gasoline">Gasoline</option>
                        <option value="CNG">CNG</option>
                        <option value="LNG">LNG</option>
                        <option value="Electric">Electric</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="fuelcard1">Fuel Card 1</label>
                      <input type="text" className="form-control" id="fuelcard1" name="fuelcard1" value={formData.fuelcard1} onChange={handleChange} placeholder="Fuel Card 1" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="fuelcard2">Fuel Card 2</label>
                      <input type="text" className="form-control" id="fuelcard2" name="fuelcard2" value={formData.fuelcard2} onChange={handleChange} placeholder="Fuel Card 2" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="fuelcard3">Fuel Card 3</label>
                      <input type="text" className="form-control" id="fuelcard3" name="fuelcard3" value={formData.fuelcard3} onChange={handleChange} placeholder="Fuel Card 3" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="odometer">Odometer</label>
                      <input type="text" className="form-control" id="odometer" name="odometer" value={formData.odometer} onChange={handleChange} placeholder="Current Odometer" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="units">Distance Units</label>
                      <select className="form-control" id="units" name="units" value={formData.units} onChange={handleChange}>
                        <option value="Miles">Miles</option>
                        <option value="Kms">Kms</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-3 d-flex align-items-center pt-3">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" id="ifta" name="ifta" checked={Boolean(formData.ifta)} onChange={handleChange} />
                      <label className="form-check-label fw-semibold ms-2" htmlFor="ifta">IFTA Registered</label>
                    </div>
                  </div>
                  <div className="col-md-3 d-flex align-items-center pt-3">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" id="owneroperated" name="owneroperated" checked={Boolean(formData.owneroperated)} onChange={handleChange} />
                      <label className="form-check-label fw-semibold ms-2" htmlFor="owneroperated">Owner Operated</label>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Registration Jurisdiction & Dimensions */}
            <div className="box">
              <div className="box-body">
                <h4 id="truck-dimensions-details">
                  <span className="label">3. JURISDICTION &amp; TRUCK DIMENSIONS (MILEMAKER ROUTING)</span>
                </h4>
                <div className="row g-3">
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="country">Country</label>
                      <select className="form-control" id="country" name="country" value={formData.country} onChange={handleChange}>
                        <option value="Canada">Canada</option>
                        <option value="USA">United States</option>
                        <option value="Mexico">Mexico</option>
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="state">State / Province</label>
                      <select className="form-control" id="state" name="state" value={formData.state} onChange={handleChange}>
                        <option value="">Select State / Province</option>
                        {STATE_OPTIONS.map((st) => (
                          <option key={st.value} value={st.value}>{st.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="form-group">
                      <label htmlFor="axles">Axles</label>
                      <input type="number" className="form-control" id="axles" name="axles" value={formData.axles} onChange={handleChange} placeholder="5" min="2" max="20" />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="length">Length</label>
                      <div className="input-group">
                        <input type="text" className="form-control" id="length" name="length" value={formData.length} onChange={handleChange} placeholder="53" />
                        <select className="form-control" name="lengthunits" value={formData.lengthunits} onChange={handleChange} style={{ maxWidth: 85 }}>
                          <option value="ft">ft</option>
                          <option value="in">in</option>
                          <option value="m">m</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="width">Width</label>
                      <div className="input-group">
                        <input type="text" className="form-control" id="width" name="width" value={formData.width} onChange={handleChange} placeholder="8.5" />
                        <select className="form-control" name="widthunits" value={formData.widthunits} onChange={handleChange} style={{ maxWidth: 85 }}>
                          <option value="ft">ft</option>
                          <option value="in">in</option>
                          <option value="m">m</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="height">Height</label>
                      <div className="input-group">
                        <input type="text" className="form-control" id="height" name="height" value={formData.height} onChange={handleChange} placeholder="13.5" />
                        <select className="form-control" name="heightunits" value={formData.heightunits} onChange={handleChange} style={{ maxWidth: 85 }}>
                          <option value="ft">ft</option>
                          <option value="in">in</option>
                          <option value="m">m</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="form-group">
                      <label htmlFor="weight">Gross Weight</label>
                      <div className="input-group">
                        <input type="text" className="form-control" id="weight" name="weight" value={formData.weight} onChange={handleChange} placeholder="80000" />
                        <select className="form-control" name="weightunits" value={formData.weightunits} onChange={handleChange} style={{ maxWidth: 85 }}>
                          <option value="lb">lb</option>
                          <option value="kg">kg</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="form-group">
                      <label htmlFor="remarks">Remarks / Notes</label>
                      <textarea className="form-control" id="remarks" name="remarks" value={formData.remarks} onChange={handleChange} placeholder="Operational notes..." />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Compliance Expiries & Photo */}
            <div className="box">
              <div className="box-body">
                <h4 id="truck-compliance-details">
                  <span className="label">4. COMPLIANCE DOCUMENTS, EXPIRIES &amp; TRUCK PHOTO</span>
                </h4>
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <div className="form-group">
                      <label htmlFor="product_image">Truck Photo Upload</label>
                      <input type="file" className="form-control" id="product_image" name="product_image" accept="image/*" onChange={handleImageChange} />
                      {formData.image && (
                        <small className="help-block">Current image: {formData.image}</small>
                      )}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="form-group">
                      <label htmlFor="emergency_contact_doc">Emergency Contact Document</label>
                      <input type="file" className="form-control" id="emergency_contact_doc" onChange={(e) => handleDocFileChange("emergency_contact_doc", e.target.files?.[0])} accept=".pdf,image/*,.doc,.docx" />
                      {existingDocs.emergency_contact_doc && (
                        <small className="help-block">Uploaded: {existingDocs.emergency_contact_doc}</small>
                      )}
                    </div>
                  </div>
                </div>
                <div className="row g-3">
                  {COMPLIANCE_FIELDS.map(({ doc, expiry, label }) => (
                    <div className="col-md-4" key={doc}>
                      <div className="border rounded p-3 h-100 bg-light">
                        <div className="fw-semibold mb-2">{label}</div>
                        <div className="mb-2">
                          <label className="small text-muted mb-1" htmlFor={expiry}>Expiry Date</label>
                          <input type="date" className="form-control" id={expiry} name={expiry} value={formData[expiry] || ""} onChange={handleChange} />
                        </div>
                        <div>
                          <label className="small text-muted mb-1" htmlFor={doc}>Document File</label>
                          <input type="file" className="form-control" id={doc} onChange={(e) => handleDocFileChange(doc, e.target.files?.[0])} accept=".pdf,image/*,.doc,.docx" />
                          {existingDocs[doc] && (
                            <div className="small text-success mt-1 text-truncate" title={existingDocs[doc]}>
                              On file: {existingDocs[doc]}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="entry-footer-actions">
              <Link to="/trucks" className="btn btn-warning">Cancel</Link>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving Changes..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

export default Updatetrucks;
