import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  NA_STATES_PROVINCES,
  extractApiRecord,
  getApiErrorMessage,
  isApiSuccess,
  toDateInputValue,
} from "../../design-system/formConstants";

const COMPLIANCE_FLAGS = [
  { key: "csa", label: "CSA Approved" },
  { key: "pip", label: "PIP Approved" },
  { key: "ctpat", label: "C-TPAT" },
  { key: "isbounded", label: "Bonded Carrier" },
  { key: "bolcarrier", label: "BOL Carrier" },
  { key: "bolconsignee", label: "BOL Consignee" },
  { key: "pickupmail", label: "Pickup Notifications" },
  { key: "deliverymail", label: "Delivery Notifications" },
];

const Updatecarriers = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    legal: "",
    dotno: "",
    mcno: "",
    cvorno: "",
    phone: "",
    tollfree: "",
    ext: "",
    fax: "",
    email: "",
    website: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    zip: "",
    country: "CA",
    yard: "",
    region: "",
    qb: "",
    stopnotes: "",
    fastno: "",
    fastexpdate: "",
    wsbno: "",
    wsbdate: "",
    localtaxno: "",
    fedraltaxno: "",
    csa: "",
    pip: "",
    ctpat: "",
    isbounded: "",
    bolcarrier: "",
    bolconsignee: "",
    pickupmail: "",
    deliverymail: "",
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
      .get(`${BASE_URL}api/updatecarriers/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Carrier record not found.");
          return;
        }
        setFormData({
          expected_version: d.version,
          name: d.name || "",
          company: d.company || "",
          legal: d.legal || "",
          dotno: d.dotno || d.usdot || "",
          mcno: d.mcno || d.mc_mx_ff_numbers || "",
          cvorno: d.cvorno || "",
          phone: d.phone || "",
          tollfree: d.tollfree || "",
          ext: d.ext || "",
          fax: d.fax || "",
          email: d.email || d.additional_email || "",
          website: d.website || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          zip: d.zip || "",
          country: d.country || "CA",
          yard: d.yard || "",
          region: d.region || "",
          qb: d.qb || "",
          stopnotes: d.stopnotes || "",
          fastno: d.fastno || "",
          fastexpdate: toDateInputValue(d.fastexpdate),
          wsbno: d.wsbno || "",
          wsbdate: toDateInputValue(d.wsbdate),
          localtaxno: d.localtaxno || "",
          fedraltaxno: d.fedraltaxno || "",
          csa: d.csa || "",
          pip: d.pip || "",
          ctpat: d.ctpat || "",
          isbounded: d.isbounded || "",
          bolcarrier: d.bolcarrier || "",
          bolconsignee: d.bolconsignee || "",
          pickupmail: d.pickupmail || "",
          deliverymail: d.deliverymail || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load carrier details."));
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
      [name]: type === "checkbox" ? (checked ? "Yes" : "") : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || "").trim()) {
      const msg = "Carrier Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updatecarriers/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Carrier updated successfully.");
        navigate("/carriers");
      } else {
        const msg = res.data?.message || "Unable to update carrier.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating carrier.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Carrier"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Carriers"
      breadcrumbParentTo="/carriers"
      breadcrumbCurrent="Edit Carrier"
      backTo="/carriers"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Carrier"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Carrier Details">
        <div className="col-md-4">
          <label className="form-label">Carrier Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Legal Entity Name</label>
          <input type="text" className="form-control" name="legal" value={formData.legal} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Operating Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">USDOT #</label>
          <input type="text" className="form-control" name="dotno" value={formData.dotno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">MC / MX #</label>
          <input type="text" className="form-control" name="mcno" value={formData.mcno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">CVOR #</label>
          <input type="text" className="form-control" name="cvorno" value={formData.cvorno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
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
        <div className="col-md-3">
          <label className="form-label">Toll Free</label>
          <input type="text" className="form-control" name="tollfree" value={formData.tollfree} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Website</label>
          <input type="text" className="form-control" name="website" value={formData.website} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Address">
        <div className="col-md-6">
          <label className="form-label">Address Line 1</label>
          <input type="text" className="form-control" name="address1" value={formData.address1} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">Address Line 2</label>
          <input type="text" className="form-control" name="address2" value={formData.address2} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">City</label>
          <input type="text" className="form-control" name="city" value={formData.city} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">State / Province</label>
          <select className="form-control" name="state" value={formData.state} onChange={handleChange}>
            <option value="">-- Select State / Province --</option>
            <optgroup label="Canada">
              {NA_STATES_PROVINCES.filter((s) => s.country === "CA").map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </optgroup>
            <optgroup label="United States">
              {NA_STATES_PROVINCES.filter((s) => s.country === "US").map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Country</label>
          <select className="form-control" name="country" value={formData.country} onChange={handleChange}>
            {COUNTRY_CODES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Postal / ZIP</label>
          <input type="text" className="form-control" name="zip" value={formData.zip} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Compliance & Tax Numbers">
        {COMPLIANCE_FLAGS.map((flag) => (
          <div className="col-md-3" key={flag.key}>
            <div className="form-check">
              <input
                type="checkbox"
                className="form-check-input"
                id={`flag-${flag.key}`}
                name={flag.key}
                checked={String(formData[flag.key] || "").toLowerCase() === "yes"}
                onChange={handleChange}
              />
              <label className="form-check-label" htmlFor={`flag-${flag.key}`}>{flag.label}</label>
            </div>
          </div>
        ))}
        <div className="col-md-3">
          <label className="form-label">FAST #</label>
          <input type="text" className="form-control" name="fastno" value={formData.fastno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">FAST Expiry Date</label>
          <input type="date" className="form-control" name="fastexpdate" value={formData.fastexpdate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">WSIB #</label>
          <input type="text" className="form-control" name="wsbno" value={formData.wsbno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">WSIB Expiry Date</label>
          <input type="date" className="form-control" name="wsbdate" value={formData.wsbdate} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Local Tax #</label>
          <input type="text" className="form-control" name="localtaxno" value={formData.localtaxno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Federal Tax #</label>
          <input type="text" className="form-control" name="fedraltaxno" value={formData.fedraltaxno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">QuickBooks Vendor ID</label>
          <input type="text" className="form-control" name="qb" value={formData.qb} onChange={handleChange} />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updatecarriers;
