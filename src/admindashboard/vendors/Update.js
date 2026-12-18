import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  CURRENCIES,
  NA_STATES_PROVINCES,
  PAYMENT_METHODS,
  extractApiRecord,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
} from "../../design-system/formConstants";

const VENDOR_TYPES = ["Fuel Station", "Repair & Maintenance", "Tire Shop", "Parts Supplier", "Tolls / Permits", "Insurance", "Other"];

const Updatevendors = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    type: "",
    exptype: "",
    refno: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "CA",
    zip: "",
    website: "",
    port: "",
    currency: "CAD",
    factoring: "",
    payment_method: "",
    accountno: "",
    qb: "",
    phone: "",
    ext: "",
    altphone: "",
    altext: "",
    fax: "",
    email: "",
    remarks: "",
    status: "active",
  });

  const [factorings, setFactorings] = useState([]);
  const [expTypes, setExpTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${BASE_URL}api/updatevendors/${id}`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchfactoringsProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
      axios.get(`${BASE_URL}api/fetchetypesProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
    ])
      .then(([vRes, fRes, eRes]) => {
        if (!active) return;
        setFactorings(extractApiRows(fRes.data));
        setExpTypes(extractApiRows(eRes.data));
        const d = extractApiRecord(vRes.data);
        if (!d) {
          setLoadError("Vendor record not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          type: d.type || "",
          exptype: d.exptype || "",
          refno: d.refno || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          country: d.country || "CA",
          zip: d.zip || "",
          website: d.website || "",
          port: d.port || "",
          currency: d.currency || "CAD",
          factoring: d.factoring || "",
          payment_method: d.payment_method || "",
          accountno: d.accountno || "",
          qb: d.qb || "",
          phone: d.phone || "",
          ext: d.ext || "",
          altphone: d.altphone || "",
          altext: d.altext || "",
          fax: d.fax || "",
          email: d.email || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load vendor details."));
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
      const msg = "Vendor Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updatevendors/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Vendor updated successfully.");
        navigate("/vendors");
      } else {
        const msg = res.data?.message || "Unable to update vendor.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating vendor.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Vendor"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Vendors"
      breadcrumbParentTo="/vendors"
      breadcrumbCurrent="Edit Vendor"
      backTo="/vendors"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Vendor"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Vendor Details">
        <div className="col-md-4">
          <label className="form-label">Vendor Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Operating Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Reference # / Account Code</label>
          <input type="text" className="form-control" name="refno" value={formData.refno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Vendor Type</label>
          <select className="form-control" name="type" value={formData.type} onChange={handleChange}>
            <option value="">-- Select Vendor Type --</option>
            {VENDOR_TYPES.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Default Expense Category</label>
          <select className="form-control" name="exptype" value={formData.exptype} onChange={handleChange}>
            <option value="">-- Select Expense Type --</option>
            {expTypes.map((et) => (
              <option key={et.id} value={et.name || et.id}>{et.name || `Type #${et.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </FormSection>

      <FormSection title="Contact & Address">
        <div className="col-md-3">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Alt Phone</label>
          <input type="text" className="form-control" name="altphone" value={formData.altphone} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Alt Ext</label>
          <input type="text" className="form-control" name="altext" value={formData.altext} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Fax</label>
          <input type="text" className="form-control" name="fax" value={formData.fax} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Website</label>
          <input type="text" className="form-control" name="website" value={formData.website} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Port / Terminal</label>
          <input type="text" className="form-control" name="port" value={formData.port} onChange={handleChange} />
        </div>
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

      <FormSection title="Billing & Settlement">
        <div className="col-md-3">
          <label className="form-label">Currency</label>
          <select className="form-control" name="currency" value={formData.currency} onChange={handleChange}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Payment Method</label>
          <select className="form-control" name="payment_method" value={formData.payment_method} onChange={handleChange}>
            <option value="">-- Select Method --</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Bank / Account #</label>
          <input type="text" className="form-control" name="accountno" value={formData.accountno} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Factoring Company</label>
          <select className="form-control" name="factoring" value={formData.factoring} onChange={handleChange}>
            <option value="">-- None --</option>
            {factorings.map((f) => (
              <option key={f.id} value={f.id}>{f.name || f.company || `Factoring #${f.id}`}</option>
            ))}
          </select>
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

export default Updatevendors;
