import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Createextracharges = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    chargetype: "Flat",
    value: "",
    remarks: "",
    status: "active",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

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
      const res = await axios.post(`${BASE_URL}api/createextracharges`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Extra charge created successfully.");
        navigate("/extracharges");
      } else {
        const msg = res.data?.message || "Unable to create extra charge.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating extra charge.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Extra Charge"
      subtitle="Billing & Accessorials"
      breadcrumbParent="Extra Charges"
      breadcrumbParentTo="/extracharges"
      breadcrumbCurrent="Add Charge"
      backTo="/extracharges"
      saving={isSubmitting}
      submitLabel="Save Extra Charge"
      savingLabel="Saving..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Accessorial Charge Details">
        <div className="col-md-4">
          <label className="form-label">Charge Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. Fuel Surcharge, Detention, Layover" required />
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

export default Createextracharges;
