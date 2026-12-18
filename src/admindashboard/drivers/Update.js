import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import {
  COUNTRY_CODES,
  DRIVER_PAY_TYPES,
  NA_STATES_PROVINCES,
  PAYMENT_METHODS,
  extractApiRecord,
  extractApiRows,
  getApiErrorMessage,
  isApiSuccess,
  toDateInputValue,
} from "../../design-system/formConstants";
import { mergeEntityOcrFields, scanEntityDocument } from "../../services/entityOcrHelper";

const Updatedrivers = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fname: "",
    lname: "",
    employeecode: "",
    incorporation: "",
    address1: "",
    address2: "",
    country: "CA",
    state: "",
    city: "",
    zip: "",
    fleet: "",
    citizenship: "",
    payrate: "",
    paytype: "mileage",
    payment_method: "",
    accountno: "",
    remarks: "",
    company: "",
    call1: "",
    call2: "",
    phone: "",
    ext: "",
    fax: "",
    email: "",
    dob: "",
    hiredate: "",
    termdate: "",
    fastcardno: "",
    fastexpdate: "",
    medicalexpiry: "",
    csa: "",
    medical: "",
    documentno: "",
    issuingauthority: "",
    issuingcountry: "CA",
    issuestate: "",
    issuedate: "",
    expiarydate: "",
    qb: "",
    status: "active",
  });

  const [fleets, setFleets] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${BASE_URL}api/updatedrivers/${id}`, { withCredentials: true }),
      axios.get(`${BASE_URL}api/fetchfleetsProductData`, { withCredentials: true }).catch(() => ({ data: [] })),
    ])
      .then(([driverRes, fleetsRes]) => {
        if (!active) return;
        setFleets(extractApiRows(fleetsRes.data));
        const d = extractApiRecord(driverRes.data);
        if (!d) {
          setLoadError("Driver record not found.");
          return;
        }
        setFormData({
          fname: d.fname || "",
          lname: d.lname || "",
          employeecode: d.employeecode || "",
          incorporation: d.incorporation || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          country: d.country || "CA",
          state: d.state || "",
          city: d.city || "",
          zip: d.zip || "",
          fleet: d.fleet || "",
          citizenship: d.citizenship || "",
          payrate: d.payrate || "",
          paytype: d.paytype || "mileage",
          payment_method: d.payment_method || "",
          accountno: d.accountno || "",
          remarks: d.remarks || "",
          company: d.company || "",
          call1: d.call1 || "",
          call2: d.call2 || "",
          phone: d.phone || "",
          ext: d.ext || "",
          fax: d.fax || "",
          email: d.email || "",
          dob: toDateInputValue(d.dob),
          hiredate: toDateInputValue(d.hiredate),
          termdate: toDateInputValue(d.termdate),
          fastcardno: d.fastcardno || "",
          fastexpdate: toDateInputValue(d.fastexpdate),
          medicalexpiry: toDateInputValue(d.medicalexpiry),
          csa: d.csa || "",
          medical: d.medical || "",
          documentno: d.documentno || "",
          issuingauthority: d.issuingauthority || "",
          issuingcountry: d.issuingcountry || "CA",
          issuestate: d.issuestate || "",
          issuedate: toDateInputValue(d.issuedate),
          expiarydate: toDateInputValue(d.expiarydate),
          qb: d.qb || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load driver details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleOcrScan = async () => {
    if (!selectedFile) {
      toast.warning("Please select a driver licence or document first.");
      return;
    }
    setIsOcrLoading(true);
    try {
      const responseData = await scanEntityDocument(
        selectedFile,
        "driver",
        `Extract driver details into strict JSON exactly matching these keys: {"fname":"First name","lname":"Last name","documentno":"Licence number","address1":"Address line 1","city":"City","state":"State/Province","zip":"Zip","country":"Country","dob":"DOB (YYYY-MM-DD)","expiarydate":"Expiry (YYYY-MM-DD)","issuedate":"Issue date (YYYY-MM-DD)","medical":"Medical due (YYYY-MM-DD)","phone":"Phone","email":"Email"}. Return ONLY JSON.`
      );
      setFormData((prev) => {
        const { updated, matchCount } = mergeEntityOcrFields(prev, responseData, {
          documentno: ["licence", "license", "dl_number"],
          expiarydate: ["expiry_date", "license_expiry_date"],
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

    if (!String(formData.fname || "").trim()) {
      const msg = "First Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/updatedrivers/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Driver updated successfully.");
        navigate("/drivers");
      } else {
        const msg = res.data?.message || "Unable to update driver.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating driver.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Driver"
      subtitle={[formData.fname, formData.lname].filter(Boolean).join(" ") || `#${id}`}
      breadcrumbParent="Drivers"
      breadcrumbParentTo="/drivers"
      breadcrumbCurrent="Edit Driver"
      backTo="/drivers"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Driver"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="AI Smart Scan (Update from Licence / PDF)">
        <div className="col-md-8">
          <div className="iso-smart-scan">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="flex-grow-1">
                <label className="form-label mb-1">Upload Updated Driver Document</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary mt-3 mt-md-4"
                onClick={handleOcrScan}
                disabled={isOcrLoading}
              >
                {isOcrLoading ? "Scanning..." : "Scan & Auto-Fill"}
              </button>
            </div>
          </div>
        </div>
      </FormSection>

      <FormSection title="Personal & Contact Details">
        <div className="col-md-4">
          <label className="form-label">First Name *</label>
          <input type="text" className="form-control" name="fname" value={formData.fname} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Last Name</label>
          <input type="text" className="form-control" name="lname" value={formData.lname} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Employee Code</label>
          <input type="text" className="form-control" name="employeecode" value={formData.employeecode} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Phone Number</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email Address</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="on_leave">On Leave</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Date of Birth</label>
          <input type="date" className="form-control" name="dob" value={formData.dob} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Hire Date</label>
          <input type="date" className="form-control" name="hiredate" value={formData.hiredate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Termination Date</label>
          <input type="date" className="form-control" name="termdate" value={formData.termdate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Citizenship</label>
          <input type="text" className="form-control" name="citizenship" value={formData.citizenship} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Emergency Contact / Alt Phone 1</label>
          <input type="text" className="form-control" name="call1" value={formData.call1} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Alt Phone 2</label>
          <input type="text" className="form-control" name="call2" value={formData.call2} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Fax</label>
          <input type="text" className="form-control" name="fax" value={formData.fax} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Address & Fleet">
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
          <label className="form-label">Fleet</label>
          <select className="form-control" name="fleet" value={formData.fleet} onChange={handleChange}>
            <option value="">-- Select Fleet --</option>
            {fleets.map((f) => (
              <option key={f.id} value={f.id}>{f.name || `Fleet #${f.id}`}</option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Company / Carrier Name</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Incorporation #</label>
          <input type="text" className="form-control" name="incorporation" value={formData.incorporation} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Payroll & Accounting">
        <div className="col-md-3">
          <label className="form-label">Pay Type</label>
          <select className="form-control" name="paytype" value={formData.paytype} onChange={handleChange}>
            {DRIVER_PAY_TYPES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Pay Rate</label>
          <input type="number" step="0.01" className="form-control" name="payrate" value={formData.payrate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Payment Method</label>
          <select className="form-control" name="payment_method" value={formData.payment_method} onChange={handleChange}>
            <option value="">-- Select Method --</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Account / Direct Deposit #</label>
          <input type="text" className="form-control" name="accountno" value={formData.accountno} onChange={handleChange} />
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

      <FormSection title="Licence, Medical & FAST Compliance">
        <div className="col-md-4">
          <label className="form-label">Licence / Document #</label>
          <input type="text" className="form-control" name="documentno" value={formData.documentno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Issuing Country</label>
          <select className="form-control" name="issuingcountry" value={formData.issuingcountry} onChange={handleChange}>
            {COUNTRY_CODES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Issuing State / Province</label>
          <select className="form-control" name="issuestate" value={formData.issuestate} onChange={handleChange}>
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
          <label className="form-label">Licence Issue Date</label>
          <input type="date" className="form-control" name="issuedate" value={formData.issuedate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Licence Expiry Date</label>
          <input type="date" className="form-control" name="expiarydate" value={formData.expiarydate} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Medical Due Date</label>
          <input type="date" className="form-control" name="medicalexpiry" value={formData.medicalexpiry} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Issuing Authority</label>
          <input type="text" className="form-control" name="issuingauthority" value={formData.issuingauthority} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">FAST Card #</label>
          <input type="text" className="form-control" name="fastcardno" value={formData.fastcardno} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">FAST Expiry Date</label>
          <input type="date" className="form-control" name="fastexpdate" value={formData.fastexpdate} onChange={handleChange} />
        </div>
        <div className="col-md-4 d-flex align-items-end gap-4">
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="csa" name="csa" checked={formData.csa === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="csa">CSA Approved</label>
          </div>
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="medical" name="medical" checked={formData.medical === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="medical">Medical Certified</label>
          </div>
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updatedrivers;
