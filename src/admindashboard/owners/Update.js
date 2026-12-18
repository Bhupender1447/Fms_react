import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  NA_STATES_PROVINCES,
  PAYMENT_METHODS,
  extractApiRecord,
  getApiErrorMessage,
  isApiSuccess,
  toDateInputValue,
} from "../../design-system/formConstants";
import { mergeEntityOcrFields, scanEntityDocument } from "../../services/entityOcrHelper";

const Updateowners = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    legal: "",
    address1: "",
    address2: "",
    country: "CA",
    state: "",
    city: "",
    zip: "",
    payment_method: "",
    accountno: "",
    isCSA: "",
    OTsettlement: "",
    qb: "",
    remarks: "",
    website: "",
    phone: "",
    tollfree: "",
    ext: "",
    email: "",
    fax: "",
    fastno: "",
    fastexp: "",
    mc_no: "",
    dot_no: "",
    status: "active",
  });

  const [ocrFile, setOcrFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [isFmcsaLoading, setIsFmcsaLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/updateowner/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Owner record not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          company: d.company || "",
          legal: d.legal || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          country: d.country || "CA",
          state: d.state || "",
          city: d.city || "",
          zip: d.zip || "",
          payment_method: d.payment_method || "",
          accountno: d.accountno || "",
          isCSA: d.isCSA || "",
          OTsettlement: d.OTsettlement || "",
          qb: d.qb || d.db || "",
          remarks: d.remarks || "",
          website: d.website || "",
          phone: d.phone || "",
          tollfree: d.tollfree || "",
          ext: d.ext || "",
          email: d.email || "",
          fax: d.fax || "",
          fastno: d.fastno || "",
          fastexp: toDateInputValue(d.fastexp),
          mc_no: d.mc_no || d.mcno || "",
          dot_no: d.dot_no || d.dotno || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load owner details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleOcrScan = async () => {
    if (!ocrFile) {
      toast.warning("Please select an owner/incorporation document first.");
      return;
    }
    setIsOcrLoading(true);
    try {
      const responseData = await scanEntityDocument(
        ocrFile,
        "owner",
        `Extract truck owner details into strict JSON matching these keys: {"name":"Owner/Company Name","legal":"Legal Name","company":"Company Name","address1":"Address line 1","city":"City","state":"State/Province","zip":"Postal/ZIP","country":"Country","phone":"Phone","email":"Email","fastno":"FAST #","fastexp":"YYYY-MM-DD","mc_no":"MC #","dot_no":"USDOT #"}. Return ONLY JSON.`
      );
      setFormData((prev) => {
        const { updated, matchCount } = mergeEntityOcrFields(prev, responseData, {
          name: ["company_name", "legal_name", "owner_name"],
          dot_no: ["usdot"],
          mc_no: ["mcno"],
        });
        if (matchCount > 0) {
          toast.success(`OCR processed. Mapped ${matchCount} fields.`);
        } else {
          toast.warning("OCR processed, but no matching fields were found.");
        }
        return updated;
      });
    } catch (err) {
      toast.error(err.message || "Error processing OCR");
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleFmcsaLookup = async () => {
    if (!formData.dot_no && !formData.mc_no) {
      toast.warning("Enter an MC # or USDOT # for FMCSA verification.");
      return;
    }
    setIsFmcsaLoading(true);
    try {
      const params = formData.dot_no
        ? `dot=${encodeURIComponent(formData.dot_no)}`
        : `mc=${encodeURIComponent(formData.mc_no)}`;
      const res = await axios.get(`${BASE_URL}api/fmcsa_lookup?${params}`, { withCredentials: true });
      const data = res.data;
      if (data && data.legal_name) {
        setFormData((prev) => ({
          ...prev,
          name: prev.name || data.dba_name || data.legal_name,
          legal: data.legal_name || prev.legal,
          company: data.dba_name || prev.company,
          address1: data.physical_address || prev.address1,
          phone: data.phone || prev.phone,
          dot_no: data.usdot || prev.dot_no,
          mc_no: data.mc_mx_ff_numbers || prev.mc_no,
        }));
        toast.success("FMCSA owner/carrier details populated.");
      } else {
        toast.error("No FMCSA record found for that MC/USDOT.");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "FMCSA lookup failed."));
    } finally {
      setIsFmcsaLoading(false);
    }
  };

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
      const msg = "Owner Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updateowner/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Owner updated successfully.");
        navigate("/owners");
      } else {
        const msg = res.data?.message || "Unable to update owner.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating owner.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Truck Owner"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Owners"
      breadcrumbParentTo="/owners"
      breadcrumbCurrent="Edit Owner"
      backTo="/owners"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Owner"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="AI Smart Scan & FMCSA Verification (Optional)">
        <div className="col-md-6">
          <div className="iso-smart-scan">
            <label className="form-label mb-1">Upload Incorporation / Authority PDF</label>
            <div className="d-flex gap-2">
              <input
                type="file"
                className="form-control"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setOcrFile(e.target.files?.[0] || null)}
              />
              <button type="button" className="btn btn-primary text-nowrap" onClick={handleOcrScan} disabled={isOcrLoading}>
                {isOcrLoading ? "Scanning..." : "Scan & Fill"}
              </button>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <label className="form-label">USDOT #</label>
          <input type="text" className="form-control" name="dot_no" value={formData.dot_no} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">MC # & Lookup</label>
          <div className="input-group">
            <input type="text" className="form-control" name="mc_no" value={formData.mc_no} onChange={handleChange} />
            <button type="button" className="btn btn-outline-primary" onClick={handleFmcsaLookup} disabled={isFmcsaLoading}>
              {isFmcsaLoading ? "..." : "Verify"}
            </button>
          </div>
        </div>
      </FormSection>

      <FormSection title="Owner & Business Details">
        <div className="col-md-4">
          <label className="form-label">Owner Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Operating Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Legal Name</label>
          <input type="text" className="form-control" name="legal" value={formData.legal} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Toll Free</label>
          <input type="text" className="form-control" name="tollfree" value={formData.tollfree} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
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
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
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
          <label className="form-label">Postal / ZIP Code</label>
          <input type="text" className="form-control" name="zip" value={formData.zip} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Settlement & Compliance">
        <div className="col-md-4">
          <label className="form-label">Payment Method</label>
          <select className="form-control" name="payment_method" value={formData.payment_method} onChange={handleChange}>
            <option value="">-- Select Method --</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Bank / Account #</label>
          <input type="text" className="form-control" name="accountno" value={formData.accountno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">QuickBooks ID</label>
          <input type="text" className="form-control" name="qb" value={formData.qb} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">FAST Card #</label>
          <input type="text" className="form-control" name="fastno" value={formData.fastno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">FAST Expiry Date</label>
          <input type="date" className="form-control" name="fastexp" value={formData.fastexp} onChange={handleChange} />
        </div>
        <div className="col-md-4 d-flex align-items-end gap-4">
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="isCSA" name="isCSA" checked={formData.isCSA === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="isCSA">CSA Approved</label>
          </div>
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="OTsettlement" name="OTsettlement" checked={formData.OTsettlement === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="OTsettlement">O/O Settlement</label>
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

export default Updateowners;
