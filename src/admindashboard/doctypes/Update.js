import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const DOC_MODULES = [
  "Employee",
  "Driver",
  "Customer",
  "Carrier",
  "Truck Owner",
  "Trailer",
  "Invoice",
  "Company",
  "Vendor",
  "Trip List and Planning",
  "Receipt List",
];

const Updatedoctypes = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [selectedModules, setSelectedModules] = useState([]);
  const [remarks, setRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/updatedoctypes/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Document type not found.");
          return;
        }
        setName(d.name || "");
        setRemarks(d.remarks || "");
        const parsed = String(d.module || "")
          .split("-")
          .map((s) => s.trim())
          .filter(Boolean);
        setSelectedModules(parsed);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load document type."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const toggleModule = (mod) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!name.trim()) {
      const msg = "Document Type Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(
        `${BASE_URL}api/updatedoctypes/${id}`,
        { name: name.trim(), module: selectedModules.join("-"), remarks },
        { withCredentials: true, headers: { "Content-Type": "application/json" } }
      );

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Document type updated successfully.");
        navigate("/doctypes");
      } else {
        const msg = res.data?.message || "Unable to update document type.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating document type.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Document Type"
      subtitle={name || `#${id}`}
      breadcrumbParent="Document Types"
      breadcrumbParentTo="/doctypes"
      breadcrumbCurrent="Edit Document Type"
      backTo="/doctypes"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Document Type"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Document Classification">
        <div className="col-md-6">
          <label className="form-label">Document Type Name *</label>
          <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="col-md-12">
          <label className="form-label d-block">Applicable Modules</label>
          <div className="row g-2">
            {DOC_MODULES.map((mod) => (
              <div className="col-md-3 col-sm-6" key={mod}>
                <div className="form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id={`mod-${mod}`}
                    checked={selectedModules.includes(mod)}
                    onChange={() => toggleModule(mod)}
                  />
                  <label className="form-check-label" htmlFor={`mod-${mod}`}>{mod}</label>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updatedoctypes;
