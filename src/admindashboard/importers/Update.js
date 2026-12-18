import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Updateimporters = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    phone: "",
    ext: "",
    email: "",
    fax: "",
    csa: "NO",
    fast: "NO",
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
      .get(`${BASE_URL}api/updateimporters/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Importer record not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          phone: d.phone || "",
          ext: d.ext || "",
          email: d.email || "",
          fax: d.fax || "",
          csa: d.csa || "NO",
          fast: d.fast || "NO",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load importer details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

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

    if (!String(formData.name || "").trim()) {
      const msg = "Importer Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updateimporters/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Importer updated successfully.");
        navigate("/importers");
      } else {
        const msg = res.data?.message || "Unable to update importer.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating importer.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Importer / Exporter"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Importers"
      breadcrumbParentTo="/importers"
      breadcrumbCurrent="Edit Importer"
      backTo="/importers"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Importer"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Importer Details">
        <div className="col-md-4">
          <label className="form-label">Importer Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Fax</label>
          <input type="text" className="form-control" name="fax" value={formData.fax} onChange={handleChange} />
        </div>
        <div className="col-md-3 d-flex align-items-end gap-4">
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="imp-csa" name="csa" checked={formData.csa === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="imp-csa">CSA Approved</label>
          </div>
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="imp-fast" name="fast" checked={formData.fast === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="imp-fast">FAST Approved</label>
          </div>
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updateimporters;
