import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  DIMENSION_UNITS,
  FUEL_TYPES,
  NA_STATES_PROVINCES,
  NORTH_AMERICA_COUNTRIES,
  TRUCK_TYPES,
  WEIGHT_UNITS,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
} from "../../design-system/formConstants";
import { mergeEntityOcrFields, scanEntityDocument } from "../../services/entityOcrHelper";

const COMPLIANCE_DOCS = [
  { doc: "registration_doc", expiry: "registration_expiry", label: "Registration / IRP Cab Card" },
  { doc: "ownership_doc", expiry: "ownership_expiry", label: "Ownership / Title" },
  { doc: "insurance_doc", expiry: "insurance_expiry", label: "Insurance" },
  { doc: "safety_doc", expiry: "safety_expiry", label: "Safety Certificate" },
  { doc: "permit_doc", expiry: "permit_expiry", label: "State Permits" },
  { doc: "ifta_doc", expiry: "ifta_expiry", label: "IFTA Decal / License" },
  { doc: "ucr_doc", expiry: "ucr_expiry", label: "UCR" },
  { doc: "dot_doc", expiry: "dot_expiry", label: "DOT Inspection" },
  { doc: "irplate_doc", expiry: "irplate_expiry", label: "IRP Plate" },
  { doc: "inspection_doc", expiry: "inspection_expiry", label: "Annual Inspection" },
  { doc: "emergency_contact_doc", expiry: null, label: "Emergency Contact Document" },
];

const Createtrucks = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    plateno: "",
    unitno: "",
    trucktype: "",
    vin: "",
    make: "",
    model: "",
    year: "",
    fleet: "",
    fueltype: "Diesel",
    fuelcard1: "",
    fuelcard2: "",
    fuelcard3: "",
    driver1: "",
    driver2: "",
    stopnotes: "",
    company: "",
    country: "Canada",
    state: "",
    odometer: "",
    units: "Miles",
    owner: "",
    length: "",
    lengthunits: "Feet",
    width: "",
    widthunits: "Feet",
    height: "",
    heightunits: "Feet",
    weight: "",
    weightunits: "Pounds",
    gps: "",
    color: "",
    ifta: "",
    owneroperated: "",
    status: "active",
    product_image: null,
    registration_doc: null,
    registration_expiry: "",
    ownership_doc: null,
    ownership_expiry: "",
    insurance_doc: null,
    insurance_expiry: "",
    safety_doc: null,
    safety_expiry: "",
    permit_doc: null,
    permit_expiry: "",
    ifta_doc: null,
    ifta_expiry: "",
    ucr_doc: null,
    ucr_expiry: "",
    dot_doc: null,
    dot_expiry: "",
    irplate_doc: null,
    irplate_expiry: "",
    inspection_doc: null,
    inspection_expiry: "",
    emergency_contact_doc: null,
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [fleets, setFleets] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [owners, setOwners] = useState([]);
  const [eqpTypes, setEqpTypes] = useState([]);

  useEffect(() => {
    Promise.allSettled([
      axios.get(`${BASE_URL}api/fetchfleetsProductData`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchdriversProductData`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchownersProductData`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetcheqptypesProductData`, { withCredentials: true }),
    ]).then(([fRes, dRes, oRes, eRes]) => {
      if (fRes.status === "fulfilled") setFleets(extractApiRows(fRes.value.data));
      if (dRes.status === "fulfilled") setDrivers(extractApiRows(dRes.value.data));
      if (oRes.status === "fulfilled") setOwners(extractApiRows(oRes.value.data));
      if (eRes.status === "fulfilled") setEqpTypes(extractApiRows(eRes.value.data));
    });
  }, []);

  const handleOcrScan = async () => {
    if (!selectedFile) {
      toast.warning("Please select a registration or insurance file first.");
      return;
    }
    setIsOcrLoading(true);
    try {
      const responseData = await scanEntityDocument(
        selectedFile,
        "truck",
        `Extract truck details into strict JSON exactly matching these keys: {"name":"Company/Owner Name","plateno":"Plate number","unitno":"Unit number","vin":"VIN","make":"Make/Brand","model":"Model","year":"Year","country":"Country","state":"State","color":"Color","weight":"Weight","length":"Length","registration_expiry":"YYYY-MM-DD","insurance_expiry":"YYYY-MM-DD","safety_expiry":"YYYY-MM-DD","ifta_expiry":"YYYY-MM-DD"}. Return ONLY JSON.`
      );
      setFormData((prev) => {
        const { updated, matchCount } = mergeEntityOcrFields(prev, responseData, {
          plateno: ["plate_number", "plate"],
          unitno: ["unit_number", "truck_unit"],
          state: ["province"],
        });
        if (matchCount > 0) {
          toast.success(`OCR processed. Mapped ${matchCount} fields.`);
        } else {
          toast.warning("OCR processed, but no matching fields were found.");
        }
        return updated;
      });
    } catch (err) {
      toast.error(err.message || "Error processing OCR");
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (checked ? "YES" : "") : value,
    }));
  };

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    setFormData((prev) => ({ ...prev, [name]: files?.[0] || null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || formData.unitno || "").trim()) {
      const msg = "Truck Name or Unit # is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        if (val !== null && val !== undefined && val !== "") {
          payload.append(key, val);
        }
      });
      if (!formData.name && formData.unitno) {
        payload.set("name", formData.unitno);
      }
      payload.append("remarks", formData.stopnotes || "");
      payload.append("weigthunits", formData.weightunits || "Pounds");

      const res = await axios.post(`${BASE_URL}api/createtrucks`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Truck created successfully.");
        navigate("/trucks");
      } else {
        const msg = res.data?.message || "Unable to create truck.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating truck.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const truckTypeOptions = eqpTypes.length > 0
    ? eqpTypes.map((e) => e.name).filter(Boolean)
    : TRUCK_TYPES;

  return (
    <FormPageShell
      title="Add Truck"
      subtitle="Fleet & Equipment"
      breadcrumbParent="Trucks"
      breadcrumbParentTo="/trucks"
      breadcrumbCurrent="Add Truck"
      backTo="/trucks"
      saving={isSubmitting}
      submitLabel="Save Truck"
      savingLabel="Creating Truck..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="AI Smart Scan (Optional)">
        <div className="col-md-8">
          <div className="iso-smart-scan">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="flex-grow-1">
                <label className="form-label mb-1">Upload Registration / Cab Card / Insurance</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary mt-3 mt-md-4"
                onClick={handleOcrScan}
                disabled={isOcrLoading}
              >
                {isOcrLoading ? "Scanning..." : "Scan & Auto-Fill"}
              </button>
            </div>
          </div>
        </div>
      </FormSection>

      <FormSection title="Truck Details">
        <div className="col-md-4">
          <label className="form-label">Truck Name *</label>
          <input
            type="text"
            className="form-control"
            name="name"
            placeholder="e.g. Unit 502"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Unit Number #</label>
          <input
            type="text"
            className="form-control"
            name="unitno"
            placeholder="Enter Unit Number"
            value={formData.unitno}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">License Plate #</label>
          <input
            type="text"
            className="form-control"
            name="plateno"
            placeholder="Enter Plate #"
            value={formData.plateno}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Truck Type</label>
          <select className="form-control" name="trucktype" value={formData.trucktype} onChange={handleChange}>
            <option value="">-- Select Truck Type --</option>
            {truckTypeOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">VIN #</label>
          <input
            type="text"
            className="form-control"
            name="vin"
            placeholder="17-character VIN"
            value={formData.vin}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Make</label>
          <input
            type="text"
            className="form-control"
            name="make"
            placeholder="Freightliner, Volvo, Kenworth..."
            value={formData.make}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Model</label>
          <input
            type="text"
            className="form-control"
            name="model"
            placeholder="Cascadia, VNL..."
            value={formData.model}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-2">
          <label className="form-label">Year</label>
          <input
            type="number"
            className="form-control"
            name="year"
            placeholder="2024"
            value={formData.year}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-3">
          <label className="form-label">Fleet</label>
          <select className="form-control" name="fleet" value={formData.fleet} onChange={handleChange}>
            <option value="">-- Select Fleet --</option>
            {fleets.map((f) => (
              <option key={f.id} value={f.id}>{f.name || `Fleet #${f.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="maintenance">In Maintenance</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Fuel Type</label>
          <select className="form-control" name="fueltype" value={formData.fueltype} onChange={handleChange}>
            <option value="">-- Select Fuel Type --</option>
            {FUEL_TYPES.map((ft) => (
              <option key={ft} value={ft.toLowerCase()}>{ft}</option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Fuel Card 1</label>
          <input type="text" className="form-control" name="fuelcard1" value={formData.fuelcard1} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Fuel Card 2</label>
          <input type="text" className="form-control" name="fuelcard2" value={formData.fuelcard2} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Fuel Card 3</label>
          <input type="text" className="form-control" name="fuelcard3" value={formData.fuelcard3} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Primary Driver</label>
          <select className="form-control" name="driver1" value={formData.driver1} onChange={handleChange}>
            <option value="">-- Unassigned --</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {[d.fname, d.lname].filter(Boolean).join(" ") || `Driver #${d.id}`}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Co-Driver</label>
          <select className="form-control" name="driver2" value={formData.driver2} onChange={handleChange}>
            <option value="">-- None --</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {[d.fname, d.lname].filter(Boolean).join(" ") || `Driver #${d.id}`}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4 d-flex align-items-end">
          <div className="form-check mb-2">
            <input
              type="checkbox"
              className="form-check-input"
              id="ifta"
              name="ifta"
              checked={formData.ifta === "YES"}
              onChange={handleChange}
            />
            <label className="form-check-label" htmlFor="ifta">IFTA Registered Vehicle</label>
          </div>
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea
            className="form-control"
            rows={2}
            name="stopnotes"
            placeholder="Optional truck notes..."
            value={formData.stopnotes}
            onChange={handleChange}
          />
        </div>
      </FormSection>

      <FormSection title="Registration, Ownership & Odometer">
        <div className="col-md-4">
          <label className="form-label">Company</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Registration Country</label>
          <select className="form-control" name="country" value={formData.country} onChange={handleChange}>
            {NORTH_AMERICA_COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Registration State / Province</label>
          <select className="form-control" name="state" value={formData.state} onChange={handleChange}>
            <option value="">-- Select State / Province --</option>
            <optgroup label="Canada">
              {NA_STATES_PROVINCES.filter((s) => s.country === "CA").map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </optgroup>
            <optgroup label="United States">
              {NA_STATES_PROVINCES.filter((s) => s.country === "US").map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Current Odometer</label>
          <input type="number" className="form-control" name="odometer" value={formData.odometer} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Distance Units</label>
          <select className="form-control" name="units" value={formData.units} onChange={handleChange}>
            <option value="Miles">Miles</option>
            <option value="Kms">Kilometers</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Owner</label>
          <select className="form-control" name="owner" value={formData.owner} onChange={handleChange}>
            <option value="">-- Company Owned --</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>{o.name || o.company || `Owner #${o.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-3 d-flex align-items-end">
          <div className="form-check mb-2">
            <input
              type="checkbox"
              className="form-check-input"
              id="owneroperated"
              name="owneroperated"
              checked={formData.owneroperated === "YES"}
              onChange={handleChange}
            />
            <label className="form-check-label" htmlFor="owneroperated">Owner Operated</label>
          </div>
        </div>
        <div className="col-md-4">
          <label className="form-label">Truck Photo (Optional)</label>
          <input type="file" className="form-control" name="product_image" accept="image/*" onChange={handleFileChange} />
        </div>
      </FormSection>

      <FormSection title="Truck Specifications">
        <div className="col-md-2">
          <label className="form-label">Length</label>
          <input type="text" className="form-control" name="length" value={formData.length} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Length Units</label>
          <select className="form-control" name="lengthunits" value={formData.lengthunits} onChange={handleChange}>
            {DIMENSION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Width</label>
          <input type="text" className="form-control" name="width" value={formData.width} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Width Units</label>
          <select className="form-control" name="widthunits" value={formData.widthunits} onChange={handleChange}>
            {DIMENSION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Height</label>
          <input type="text" className="form-control" name="height" value={formData.height} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Height Units</label>
          <select className="form-control" name="heightunits" value={formData.heightunits} onChange={handleChange}>
            {DIMENSION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Max Weight</label>
          <input type="text" className="form-control" name="weight" value={formData.weight} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Weight Units</label>
          <select className="form-control" name="weightunits" value={formData.weightunits} onChange={handleChange}>
            {WEIGHT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">GPS Device #</label>
          <input type="text" className="form-control" name="gps" value={formData.gps} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Color</label>
          <input type="text" className="form-control" name="color" value={formData.color} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Compliance Documents & Expiries (Optional)">
        {COMPLIANCE_DOCS.map((item) => (
          <React.Fragment key={item.doc}>
            <div className={item.expiry ? "col-md-6" : "col-md-12"}>
              <label className="form-label">{item.label}</label>
              <input type="file" className="form-control" name={item.doc} onChange={handleFileChange} />
            </div>
            {item.expiry && (
              <div className="col-md-6">
                <label className="form-label">{item.label} Expiry</label>
                <input
                  type="date"
                  className="form-control"
                  name={item.expiry}
                  value={formData[item.expiry]}
                  onChange={handleChange}
                />
              </div>
            )}
          </React.Fragment>
        ))}
      </FormSection>
    </FormPageShell>
  );
};

export default Createtrucks;
