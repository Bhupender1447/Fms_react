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

const CUSTOMER_TYPES = ["CUSTOMER", "SHIPPER", "CONSIGNEE", "BROKER", "3PL", "WAREHOUSE"];
const COMPLIANCE_FLAGS = [
  { key: "csa", label: "CSA Approved" },
  { key: "ctpat", label: "C-TPAT Approved" },
  { key: "pip", label: "PIP Approved" },
  { key: "pickupmail", label: "Pickup Email Notifications" },
  { key: "deliverymail", label: "Delivery Email Notifications" },
];

const Createcustomer = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    ctype: "CUSTOMER",
    name: "",
    company: "",
    legal: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "CA",
    zip: "",
    region: "",
    lat: "",
    long: "",
    phone: "",
    tollfree: "",
    ext: "",
    fax: "",
    email: "",
    website: "",
    db: "",
    csa: "",
    ctpat: "",
    pip: "",
    pickupmail: "",
    deliverymail: "",
    stopnotes: "",
    remarks: "",
    status: "active",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (checked ? "YES" : "") : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || "").trim()) {
      const msg = "Customer Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        type: formData.ctype,
        lng: formData.long,
      };
      const res = await axios.post(`${BASE_URL}api/createcustomers`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Customer created successfully.");
        navigate("/customers");
      } else {
        const msg = res.data?.message || "Unable to create customer.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error creating customer.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Customer"
      subtitle="Customers & Partners"
      breadcrumbParent="Customers"
      breadcrumbParentTo="/customers"
      breadcrumbCurrent="Add Customer"
      backTo="/customers"
      saving={isSubmitting}
      submitLabel="Save Customer"
      savingLabel="Creating Customer..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Customer Identity & Contact">
        <div className="col-md-3">
          <label className="form-label">Account Type</label>
          <select className="form-control" name="ctype" value={formData.ctype} onChange={handleChange}>
            {CUSTOMER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="col-md-5">
          <label className="form-label">Customer / Location Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Company Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Legal Name</label>
          <input type="text" className="form-control" name="legal" value={formData.legal} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Website</label>
          <input type="text" className="form-control" name="website" value={formData.website} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Toll Free</label>
          <input type="text" className="form-control" name="tollfree" value={formData.tollfree} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Fax</label>
          <input type="text" className="form-control" name="fax" value={formData.fax} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">QuickBooks / DB ID</label>
          <input type="text" className="form-control" name="db" value={formData.db} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Address & Coordinates">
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
          <label className="form-label">Postal / ZIP Code</label>
          <input type="text" className="form-control" name="zip" value={formData.zip} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Region / Territory</label>
          <input type="text" className="form-control" name="region" value={formData.region} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Latitude</label>
          <input type="text" className="form-control" name="lat" value={formData.lat} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Longitude</label>
          <input type="text" className="form-control" name="long" value={formData.long} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Compliance, Notifications & Notes">
        {COMPLIANCE_FLAGS.map((flag) => (
          <div className="col-md-4" key={flag.key}>
            <div className="form-check">
              <input
                type="checkbox"
                className="form-check-input"
                id={`cust-${flag.key}`}
                name={flag.key}
                checked={String(formData[flag.key] || "").toUpperCase() === "YES"}
                onChange={handleChange}
              />
              <label className="form-check-label" htmlFor={`cust-${flag.key}`}>{flag.label}</label>
            </div>
          </div>
        ))}
        <div className="col-md-6">
          <label className="form-label">Stop / Facility Notes</label>
          <textarea className="form-control" rows={2} name="stopnotes" value={formData.stopnotes} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">General Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Createcustomer;
