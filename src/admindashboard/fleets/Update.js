import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  NA_STATES_PROVINCES,
  extractApiRecord,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
} from "../../design-system/formConstants";

const Updatefleets = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    legal: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "CA",
    zip: "",
    website: "",
    phone: "",
    tollfree: "",
    ext: "",
    email: "",
    remarks: "",
    status: "active",
    selectedTrucks: [],
  });

  const [availableTrucks, setAvailableTrucks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${BASE_URL}api/updatefleet/${id}`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchtruckProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
    ])
      .then(([fleetRes, trucksRes]) => {
        if (!active) return;
        setAvailableTrucks(extractApiRows(trucksRes.data));
        const d = extractApiRecord(fleetRes.data);
        if (!d) {
          setLoadError("Fleet record not found.");
          return;
        }
        let parsedTrucks = [];
        if (Array.isArray(d.selectedTrucks)) {
          parsedTrucks = d.selectedTrucks;
        } else if (typeof d.selectedTrucks === "string" && d.selectedTrucks.trim()) {
          try {
            parsedTrucks = JSON.parse(d.selectedTrucks);
          } catch (e) {
            parsedTrucks = [];
          }
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          legal: d.legal || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          country: d.country || "CA",
          zip: d.zip || "",
          website: d.website || "",
          phone: d.phone || "",
          tollfree: d.tollfree || "",
          ext: d.ext || "",
          email: d.email || "",
          remarks: d.remarks || "",
          status: d.status || "active",
          selectedTrucks: Array.isArray(parsedTrucks) ? parsedTrucks : [],
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load fleet details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleTruckToggle = (truckId) => {
    const idStr = String(truckId);
    setFormData((prev) => {
      const exists = prev.selectedTrucks.map(String).includes(idStr);
      const selectedTrucks = exists
        ? prev.selectedTrucks.filter((item) => String(item) !== idStr)
        : [...prev.selectedTrucks, idStr];
      return { ...prev, selectedTrucks };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || "").trim()) {
      const msg = "Fleet Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        selectedTrucks: JSON.stringify(formData.selectedTrucks || []),
      };
      const res = await axios.post(`${BASE_URL}api/updatefleet/${id}`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Fleet updated successfully.");
        navigate("/fleets");
      } else {
        const msg = res.data?.message || "Unable to update fleet.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating fleet.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Fleet"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Fleets"
      breadcrumbParentTo="/fleets"
      breadcrumbCurrent="Edit Fleet"
      backTo="/fleets"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Fleet"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Fleet Details">
        <div className="col-md-4">
          <label className="form-label">Fleet Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Division</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Legal Entity</label>
          <input type="text" className="form-control" name="legal" value={formData.legal} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Toll Free</label>
          <input type="text" className="form-control" name="tollfree" value={formData.tollfree} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Website</label>
          <input type="text" className="form-control" name="website" value={formData.website} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </FormSection>

      <FormSection title="Address & Notes">
        <div className="col-md-6">
          <label className="form-label">Address Line 1</label>
          <input type="text" className="form-control" name="address1" value={formData.address1} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">Address Line 2</label>
          <input type="text" className="form-control" name="address2" value={formData.address2} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">City</label>
          <input type="text" className="form-control" name="city" value={formData.city} onChange={handleChange} />
        </div>
        <div className="col-md-3">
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
        <div className="col-md-3">
          <label className="form-label">Country</label>
          <select className="form-control" name="country" value={formData.country} onChange={handleChange}>
            {COUNTRY_CODES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Postal / ZIP</label>
          <input type="text" className="form-control" name="zip" value={formData.zip} onChange={handleChange} />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>

      {availableTrucks.length > 0 && (
        <FormSection title="Assigned Trucks (Optional)">
          {availableTrucks.map((t) => {
            const checked = formData.selectedTrucks.map(String).includes(String(t.id));
            return (
              <div className="col-md-3 col-sm-6" key={t.id}>
                <div className="form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id={`fleet-truck-${t.id}`}
                    checked={checked}
                    onChange={() => handleTruckToggle(t.id)}
                  />
                  <label className="form-check-label" htmlFor={`fleet-truck-${t.id}`}>
                    {t.name || t.unitno || `Truck #${t.id}`} {t.plateno ? `(${t.plateno})` : ""}
                  </label>
                </div>
              </div>
            );
          })}
        </FormSection>
      )}
    </FormPageShell>
  );
};

export default Updatefleets;
