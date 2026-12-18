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
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
} from "../../design-system/formConstants";

const Updatefactorings = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    discount: "",
    discounttype: "Percentage",
    value: "",
    qb: "",
    website: "",
    phone: "",
    ext: "",
    altphone: "",
    altext: "",
    fax: "",
    email: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "CA",
    zip: "",
    region: "",
    remarks: "",
    status: "active",
  });

  const [discountTypes, setDiscountTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${BASE_URL}api/updatefactorings/${id}`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchdiscounttypesProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
    ])
      .then(([facRes, discRes]) => {
        if (!active) return;
        setDiscountTypes(extractApiRows(discRes.data));
        const d = extractApiRecord(facRes.data);
        if (!d) {
          setLoadError("Factoring company not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          discount: d.discount || "",
          discounttype: d.discounttype || "Percentage",
          value: d.value || "",
          qb: d.qb || "",
          website: d.website || "",
          phone: d.phone || "",
          ext: d.ext || "",
          altphone: d.altphone || "",
          altext: d.altext || "",
          fax: d.fax || "",
          email: d.email || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          country: d.country || "CA",
          zip: d.zip || "",
          region: d.region || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load factoring details."));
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
      const msg = "Factoring Company Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updatefactorings/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Factoring company updated successfully.");
        navigate("/factorings");
      } else {
        const msg = res.data?.message || "Unable to update factoring company.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating factoring company.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Factoring Company"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Factorings"
      breadcrumbParentTo="/factorings"
      breadcrumbCurrent="Edit Factoring"
      backTo="/factorings"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Factoring"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Factoring Details">
        <div className="col-md-4">
          <label className="form-label">Factoring Company Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Operating Name</label>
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
          <label className="form-label">Discount Plan</label>
          <select className="form-control" name="discount" value={formData.discount} onChange={handleChange}>
            <option value="">-- Select Plan --</option>
            <option value="GEN">Standard / General</option>
            {discountTypes.map((d) => (
              <option key={d.id} value={d.name || d.id}>{d.name || `Discount #${d.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Discount Type</label>
          <select className="form-control" name="discounttype" value={formData.discounttype} onChange={handleChange}>
            <option value="Percentage">Percentage (%)</option>
            <option value="Flat">Flat Fee ($)</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Discount Rate / Value</label>
          <input type="number" step="0.01" className="form-control" name="value" value={formData.value} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">QuickBooks Sync / ID</label>
          <input type="text" className="form-control" name="qb" value={formData.qb} onChange={handleChange} />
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
        <div className="col-md-6">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">Website</label>
          <input type="text" className="form-control" name="website" value={formData.website} onChange={handleChange} />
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
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updatefactorings;
