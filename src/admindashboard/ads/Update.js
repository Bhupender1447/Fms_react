import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Updateads = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    mode: "Flat",
    amount: "",
    company: "",
    type: "Addition",
    istaxable: "YES",
    istaxapplied: "NO",
    isexpense: "NO",
    vpay: "Eligible",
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
      .get(`${BASE_URL}api/updateads/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Record not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          mode: d.mode || "Flat",
          amount: d.amount || "",
          company: d.company || "",
          type: d.type || "Addition",
          istaxable: d.istaxable || "YES",
          istaxapplied: d.istaxapplied || "NO",
          isexpense: d.isexpense || "NO",
          vpay: d.vpay || "Eligible",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load record."));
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
      const msg = "Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updateads/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Record updated successfully.");
        navigate("/ads");
      } else {
        const msg = res.data?.message || "Unable to update record.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating record.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Addition / Deduction"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Additions & Deductions"
      breadcrumbParentTo="/ads"
      breadcrumbCurrent="Edit Item"
      backTo="/ads"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Record"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Payroll Rule Details">
        <div className="col-md-4">
          <label className="form-label">Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-3">
          <label className="form-label">Type</label>
          <select className="form-control" name="type" value={formData.type} onChange={handleChange}>
            <option value="Addition">Addition</option>
            <option value="Deduction">Deduction</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Calculation Mode</label>
          <select className="form-control" name="mode" value={formData.mode} onChange={handleChange}>
            <option value="Flat">Flat ($)</option>
            <option value="Percentage">Percentage (%)</option>
            <option value="Per Mile">Per Mile</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Amount / Rate</label>
          <input type="number" step="0.01" className="form-control" name="amount" value={formData.amount} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Taxable</label>
          <select className="form-control" name="istaxable" value={formData.istaxable} onChange={handleChange}>
            <option value="YES">YES</option>
            <option value="NO">NO</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Tax Applied</label>
          <select className="form-control" name="istaxapplied" value={formData.istaxapplied} onChange={handleChange}>
            <option value="YES">YES</option>
            <option value="NO">NO</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Is Expense</label>
          <select className="form-control" name="isexpense" value={formData.isexpense} onChange={handleChange}>
            <option value="YES">YES</option>
            <option value="NO">NO</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Vacation Pay</label>
          <select className="form-control" name="vpay" value={formData.vpay} onChange={handleChange}>
            <option value="Eligible">Eligible</option>
            <option value="Not Eligible">Not Eligible</option>
          </select>
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updateads;
