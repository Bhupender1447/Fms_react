import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Createeqptypes = () => {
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
      const msg = "Equipment Type Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/createeqptypes`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Equipment type created successfully.");
        navigate("/eqptypes");
      } else {
        const msg = res.data?.message || "Unable to create equipment type.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating equipment type.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Equipment Type"
      subtitle="Administration & Setup"
      breadcrumbParent="Equipment Types"
      breadcrumbParentTo="/eqptypes"
      breadcrumbCurrent="Add Equipment Type"
      backTo="/eqptypes"
      saving={isSubmitting}
      submitLabel="Save Equipment Type"
      savingLabel="Saving..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Equipment Classification">
        <div className="col-md-6">
          <label className="form-label">Equipment Type Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. Dry Van 53', Reefer, Step Deck" required />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Createeqptypes;
