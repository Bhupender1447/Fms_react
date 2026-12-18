import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Creatediscounttypes = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    paytype: "Percentage",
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
      const msg = "Discount Type Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/creatediscounttypes`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Discount type created successfully.");
        navigate("/discounttypes");
      } else {
        const msg = res.data?.message || "Unable to create discount type.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating discount type.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Discount Type"
      subtitle="Administration & Setup"
      breadcrumbParent="Discount Types"
      breadcrumbParentTo="/discounttypes"
      breadcrumbCurrent="Add Discount Type"
      backTo="/discounttypes"
      saving={isSubmitting}
      submitLabel="Save Discount Type"
      savingLabel="Saving..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Discount Configuration">
        <div className="col-md-4">
          <label className="form-label">Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-3">
          <label className="form-label">Discount Type</label>
          <select className="form-control" name="paytype" value={formData.paytype} onChange={handleChange}>
            <option value="Percentage">Percentage (%)</option>
            <option value="Flat">Flat Fee ($)</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Value</label>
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

export default Creatediscounttypes;
