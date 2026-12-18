import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Updateextracharges = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    chargetype: "Flat",
    value: "",
    remarks: "",
    status: "active",
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/updateextracharges/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Extra charge not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          chargetype: d.chargetype || "Flat",
          value: d.value || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load extra charge."));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || "").trim()) {
      const msg = "Extra Charge Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updateextracharges/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Extra charge updated successfully.");
        navigate("/extracharges");
      } else {
        const msg = res.data?.message || "Unable to update extra charge.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating extra charge.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Extra Charge"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Extra Charges"
      breadcrumbParentTo="/extracharges"
      breadcrumbCurrent="Edit Charge"
      backTo="/extracharges"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Extra Charge"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Accessorial Charge Details">
        <div className="col-md-4">
          <label className="form-label">Charge Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-3">
          <label className="form-label">Charge Basis</label>
          <select className="form-control" name="chargetype" value={formData.chargetype} onChange={handleChange}>
            <option value="Flat">Flat ($)</option>
            <option value="Percentage">Percentage (%)</option>
            <option value="Hourly">Hourly</option>
            <option value="Per Mile">Per Mile</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Default Value</label>
          <input type="number" step="0.01" className="form-control" name="value" value={formData.value} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Company</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updateextracharges;
