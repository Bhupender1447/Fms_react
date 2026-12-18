import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  DIMENSION_UNITS,
  NA_STATES_PROVINCES,
  NORTH_AMERICA_COUNTRIES,
  TRAILER_TYPES,
  WEIGHT_UNITS,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
} from "../../design-system/formConstants";
import { mergeEntityOcrFields, scanEntityDocument } from "../../services/entityOcrHelper";

const Create = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    trailor: "",
    plateno: "",
    trailortype: "",
    fleet: "",
    vin: "",
    make: "",
    model: "",
    year: "",
    third: "NO",
    remarks: "",
    company: "",
    country: "Canada",
    state: "",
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
    status: "active",
    product_image: null,
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [fleets, setFleets] = useState([]);

  useEffect(() => {
    axios
      .get(`${BASE_URL}api/fetchfleetsProductData`, { withCredentials: true })
      .then((res) => setFleets(extractApiRows(res.data)))
      .catch(() => {});
  }, []);

  const handleOcrScan = async () => {
    if (!selectedFile) {
      toast.warning("Please select a trailer registration or insurance file first.");
      return;
    }
    setIsOcrLoading(true);
    try {
      const responseData = await scanEntityDocument(
        selectedFile,
        "trailer",
        `Extract trailer details into strict JSON exactly matching these keys: {"company":"Company/Owner Name","plateno":"Plate number","trailor":"Unit or Plate number","vin":"VIN","trailortype":"Trailer type","make":"Make/Brand","model":"Model","year":"Year","country":"Country","state":"Province/State","color":"Color","weight":"Weight","length":"Length"}. Return ONLY JSON.`
      );
      setFormData((prev) => {
        const { updated, matchCount } = mergeEntityOcrFields(prev, responseData, {
          trailor: ["unit_number", "trailer_number", "plate_number", "plateno"],
          plateno: ["plate_number", "plate"],
          vin: ["vin_number"],
          trailortype: ["trailer_type", "equipment_type"],
          weight: ["registered_weight", "gvwr"],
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
      [name]: type === "checkbox" ? (checked ? "YES" : "NO") : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.trailor || "").trim()) {
      const msg = "Trailer Unit # / Name is required.";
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

      const res = await axios.post(`${BASE_URL}api/createtrailors`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Trailer created successfully.");
        navigate("/trailors");
      } else {
        const msg = res.data?.message || "Unable to create trailer.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating trailer.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Trailer"
      subtitle="Fleet & Equipment"
      breadcrumbParent="Trailers"
      breadcrumbParentTo="/trailors"
      breadcrumbCurrent="Add Trailer"
      backTo="/trailors"
      saving={isSubmitting}
      submitLabel="Save Trailer"
      savingLabel="Creating Trailer..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="AI Smart Scan (Optional)">
        <div className="col-md-8">
          <div className="iso-smart-scan">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="flex-grow-1">
                <label className="form-label mb-1">Upload Trailer Registration / Insurance</label>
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

      <FormSection title="Trailer Details">
        <div className="col-md-4">
          <label className="form-label">Trailer Unit # / Name *</label>
          <input
            type="text"
            className="form-control"
            name="trailor"
            placeholder="e.g. TRL-5301"
            value={formData.trailor}
            onChange={handleChange}
            required
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Plate #</label>
          <input
            type="text"
            className="form-control"
            name="plateno"
            placeholder="Enter plate number"
            value={formData.plateno}
            onChange={handleChange}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label">Trailer Type</label>
          <select className="form-control" name="trailortype" value={formData.trailortype} onChange={handleChange}>
            <option value="">-- Select Trailer Type --</option>
            {TRAILER_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">VIN #</label>
          <input type="text" className="form-control" name="vin" value={formData.vin} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Make</label>
          <input type="text" className="form-control" name="make" placeholder="Utility, Wabash, Great Dane..." value={formData.make} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Model</label>
          <input type="text" className="form-control" name="model" value={formData.model} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Year</label>
          <input type="number" className="form-control" name="year" value={formData.year} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Fleet</label>
          <select className="form-control" name="fleet" value={formData.fleet} onChange={handleChange}>
            <option value="">-- Select Fleet --</option>
            {fleets.map((f) => (
              <option key={f.id} value={f.id}>{f.name || `Fleet #${f.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="maintenance">In Maintenance</option>
          </select>
        </div>
        <div className="col-md-4 d-flex align-items-end">
          <div className="form-check mb-2">
            <input
              type="checkbox"
              className="form-check-input"
              id="third"
              name="third"
              checked={formData.third === "YES"}
              onChange={handleChange}
            />
            <label className="form-check-label" htmlFor="third">Third-Party / Leased Trailer</label>
          </div>
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea
            className="form-control"
            rows={2}
            name="remarks"
            value={formData.remarks}
            onChange={handleChange}
          />
        </div>
      </FormSection>

      <FormSection title="Registration & Specifications">
        <div className="col-md-4">
          <label className="form-label">Company / Owner</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Country</label>
          <select className="form-control" name="country" value={formData.country} onChange={handleChange}>
            {NORTH_AMERICA_COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">State / Province</label>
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
        <div className="col-md-4">
          <label className="form-label">Trailer Image (Optional)</label>
          <input
            type="file"
            className="form-control"
            name="product_image"
            accept="image/*"
            onChange={(e) => setFormData((prev) => ({ ...prev, product_image: e.target.files?.[0] || null }))}
          />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Create;
