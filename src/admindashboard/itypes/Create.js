import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Createitypes = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: "", remarks: "", status: "active" });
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
      const msg = "Income Type Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/createitypes`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Income type created successfully.");
        navigate("/itypes");
      } else {
        const msg = res.data?.message || "Unable to create income type.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating income type.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Income Type"
      subtitle="Finance & Setup"
      breadcrumbParent="Income Types"
      breadcrumbParentTo="/itypes"
      breadcrumbCurrent="Add Income Type"
      backTo="/itypes"
      saving={isSubmitting}
      submitLabel="Save Income Type"
      savingLabel="Saving..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Income Classification">
        <div className="col-md-6">
          <label className="form-label">Income Type Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. Linehaul Revenue, Fuel Recovery, Warehousing" required />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Createitypes;
