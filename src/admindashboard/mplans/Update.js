import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  CURRENCIES,
  extractApiRecord,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
  toDateInputValue,
} from "../../design-system/formConstants";

const Updatemplans = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    mfor: "Truck",
    company: "",
    mtype: "",
    sstatus: "Planning",
    amount: "",
    currency: "CAD",
    type: "Scheduled",
    frequency: "Monthly",
    sdate: "",
    reminder: "YES",
    remarks: "",
    status: "active",
  });

  const [mtypes, setMtypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${BASE_URL}api/updatemplans/${id}`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchmtypesProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
    ])
      .then(([planRes, mtRes]) => {
        if (!active) return;
        setMtypes(extractApiRows(mtRes.data));
        const d = extractApiRecord(planRes.data);
        if (!d) {
          setLoadError("Maintenance plan not found.");
          return;
        }
        setFormData({
          mfor: d.mfor || "Truck",
          company: d.company || "",
          mtype: d.mtype || "",
          sstatus: d.sstatus || "Planning",
          amount: d.amount || "",
          currency: d.currency || "CAD",
          type: d.type || "Scheduled",
          frequency: d.frequency || "Monthly",
          sdate: toDateInputValue(d.sdate),
          reminder: d.reminder || "YES",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load maintenance plan."));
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

    if (!String(formData.mfor || "").trim()) {
      const msg = "Maintenance target is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updatemplans/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Maintenance plan updated successfully.");
        navigate("/mplans");
      } else {
        const msg = res.data?.message || "Unable to update maintenance plan.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating maintenance plan.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Maintenance Plan"
      subtitle={formData.mtype || formData.mfor || `#${id}`}
      breadcrumbParent="Maintenance Plans"
      breadcrumbParentTo="/mplans"
      breadcrumbCurrent="Edit Plan"
      backTo="/mplans"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Plan"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Maintenance Plan Details">
        <div className="col-md-4">
          <label className="form-label">Maintenance For *</label>
          <select className="form-control" name="mfor" value={formData.mfor} onChange={handleChange} required>
            <option value="Truck">Truck</option>
            <option value="Trailer">Trailer</option>
            <option value="Driver">Driver</option>
            <option value="Carrier">Carrier</option>
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Maintenance Type</label>
          <select className="form-control" name="mtype" value={formData.mtype} onChange={handleChange}>
            <option value="">-- Select Maintenance Type --</option>
            {mtypes.map((m) => (
              <option key={m.id} value={m.name || m.id}>{m.name || `Type #${m.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Division</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Schedule Status</label>
          <select className="form-control" name="sstatus" value={formData.sstatus} onChange={handleChange}>
            <option value="Planning">Planning</option>
            <option value="Scheduled">Scheduled</option>
            <option value="In Progress">In Progress</option>
            <option value="Done">Done</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Estimated Amount</label>
          <input type="number" step="0.01" className="form-control" name="amount" value={formData.amount} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Currency</label>
          <select className="form-control" name="currency" value={formData.currency} onChange={handleChange}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Schedule Type</label>
          <select className="form-control" name="type" value={formData.type} onChange={handleChange}>
            <option value="Scheduled">Scheduled</option>
            <option value="One Time">One Time</option>
          </select>
        </div>
        <div className="col-md-2">
          <label className="form-label">Frequency</label>
          <select className="form-control" name="frequency" value={formData.frequency} onChange={handleChange}>
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
            <option value="Quarterly">Quarterly</option>
            <option value="Yearly">Yearly</option>
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Scheduled Date</label>
          <input type="date" className="form-control" name="sdate" value={formData.sdate} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Set Reminder</label>
          <select className="form-control" name="reminder" value={formData.reminder} onChange={handleChange}>
            <option value="YES">YES</option>
            <option value="NO">NO</option>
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

export default Updatemplans;
