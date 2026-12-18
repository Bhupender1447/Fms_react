import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Updateitypes = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: "", remarks: "", status: "active" });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/updateitypes/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Income type not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load income type."));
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
      const msg = "Income Type Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updateitypes/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Income type updated successfully.");
        navigate("/itypes");
      } else {
        const msg = res.data?.message || "Unable to update income type.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating income type.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Income Type"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Income Types"
      breadcrumbParentTo="/itypes"
      breadcrumbCurrent="Edit Income Type"
      backTo="/itypes"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Income Type"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Income Classification">
        <div className="col-md-6">
          <label className="form-label">Income Type Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updateitypes;
