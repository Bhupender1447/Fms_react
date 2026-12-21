import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  NA_STATES_PROVINCES,
  getApiErrorMessage,
  isApiSuccess,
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

const Createcarriers = () => {
  const navigate = useNavigate();
  const [usdotQuick, setUsdotQuick] = useState("");
  const [additionalEmail, setAdditionalEmail] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);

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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleFmcsaAutofill = async () => {
    const dot = String(usdotQuick || formData.dotno || "").trim();
    if (!dot) {
      toast.warning("Please enter a USDOT number first.");
      return;
    }
    setIsLookingUp(true);
    try {
      const res = await axios.post(`${BASE_URL}api/carrier-center/lookup`, {type:'USDOT',number:dot}, {
        withCredentials: true,
      });
      const d = res.data.data?.raw;
      if (d && d.legal_name) {
        setFormData((prev) => ({
          ...prev,
          name: d.dba_name || d.legal_name || prev.name,
          legal: d.legal_name || prev.legal,
          company: d.dba_name || prev.company,
          address1: d.physical_address || prev.address1,
          address2: d.mailing_address || prev.address2,
          phone: d.phone || prev.phone,
          dotno: d.usdot || dot,
          mcno: d.mc_mx_ff_numbers || prev.mcno,
          email: additionalEmail || prev.email,
        }));
        toast.success("Carrier details populated from SAFER / FMCSA.");
      } else {
        toast.error("No FMCSA record found for this USDOT number.");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to query FMCSA lookup."));
    } finally {
      setIsLookingUp(false);
    }
  };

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

    const manualName = String(formData.name || "").trim();
    const dotOnly = String(usdotQuick || "").trim();

    if (!manualName && !dotOnly) {
      const msg = "Enter either Carrier Name or a USDOT Number to onboard via SAFER.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = manualName
        ? { ...formData, dotno: formData.dotno || dotOnly, email: formData.email || additionalEmail }
        : { usdot: dotOnly, additional_email: additionalEmail };

      const res = await axios.post(`${BASE_URL}api/createcarriers`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Carrier created successfully.");
        navigate("/carriers");
      } else {
        const msg = res.data?.message || "Unable to create carrier.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating carrier.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Carrier"
      subtitle="Fleet & Partners"
      breadcrumbParent="Carriers"
      breadcrumbParentTo="/carriers"
      breadcrumbCurrent="Add Carrier"
      backTo="/carriers"
      saving={isSubmitting}
      submitLabel="Save Carrier"
      savingLabel="Creating Carrier..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Quick Onboarding via USDOT / FMCSA (Optional)">
        <div className="col-md-5">
          <label className="form-label">USDOT Number</label>
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="e.g. 1234567"
              value={usdotQuick}
              onChange={(e) => setUsdotQuick(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={handleFmcsaAutofill}
              disabled={isLookingUp}
            >
              {isLookingUp ? "Looking up..." : "Lookup & Auto-Fill"}
            </button>
          </div>
          <small className="text-muted">Auto-fill from FMCSA, or leave name blank to onboard directly via SAFER API.</small>
        </div>
        <div className="col-md-5">
          <label className="form-label">Onboarding Notification Email (Optional)</label>
          <input
            type="email"
            className="form-control"
            placeholder="carrier@company.com"
            value={additionalEmail}
            onChange={(e) => setAdditionalEmail(e.target.value)}
          />
        </div>
      </FormSection>

      <FormSection title="Carrier Details">
        <div className="col-md-4">
          <label className="form-label">Carrier Name / DBA</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} placeholder="Carrier Name" />
        </div>
        <div className="col-md-4">
          <label className="form-label">Legal Entity Name</label>
          <input type="text" className="form-control" name="legal" value={formData.legal} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company Code / Operating Name</label>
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

export default Createcarriers;
