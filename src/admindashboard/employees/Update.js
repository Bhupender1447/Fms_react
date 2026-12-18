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

const Updateemployees = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fname: "",
    lname: "",
    email: "",
    incorporation: "",
    dob: "",
    phone: "",
    ext: "",
    hiredate: "",
    termdate: "",
    designation: "",
    department: "",
    issalesman: "",
    company: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "CA",
    zip: "",
    payment_method: "",
    accountno: "",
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
      .get(`${BASE_URL}api/updateemployees/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Employee record not found.");
          return;
        }
        setFormData({
          fname: d.fname || "",
          lname: d.lname || "",
          email: d.email || "",
          incorporation: d.incorporation || "",
          dob: toDateInputValue(d.dob),
          phone: d.phone || "",
          ext: d.ext || "",
          hiredate: toDateInputValue(d.hiredate),
          termdate: toDateInputValue(d.termdate),
          designation: d.designation || "",
          department: d.department || "",
          issalesman: d.issalesman || "",
          company: d.company || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          country: d.country || "CA",
          zip: d.zip || "",
          payment_method: d.payment_method || "",
          accountno: d.accountno || "",
          remarks: d.remarks || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load employee details."));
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
      const res = await axios.post(`${BASE_URL}api/updateemployees/${id}`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Employee updated successfully.");
        navigate("/employees");
      } else {
        const msg = res.data?.message || "Unable to update employee.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating employee.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Employee"
      subtitle={[formData.fname, formData.lname].filter(Boolean).join(" ") || `#${id}`}
      breadcrumbParent="Employees"
      breadcrumbParentTo="/employees"
      breadcrumbCurrent="Edit Employee"
      backTo="/employees"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Employee"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Employee Identity">
        <div className="col-md-4">
          <label className="form-label">First Name *</label>
          <input type="text" className="form-control" name="fname" value={formData.fname} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Last Name</label>
          <input type="text" className="form-control" name="lname" value={formData.lname} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Incorporation #</label>
          <input type="text" className="form-control" name="incorporation" value={formData.incorporation} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Designation / Role</label>
          <input type="text" className="form-control" name="designation" value={formData.designation} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Department</label>
          <input type="text" className="form-control" name="department" value={formData.department} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Company</label>
          <input type="text" className="form-control" name="company" value={formData.company} onChange={handleChange} />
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
        <div className="col-md-2">
          <label className="form-label">Ext</label>
          <input type="text" className="form-control" name="ext" value={formData.ext} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} />
        </div>
        <div className="col-md-3 d-flex align-items-end">
          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" id="issalesman" name="issalesman" checked={formData.issalesman === "YES"} onChange={handleChange} />
            <label className="form-check-label" htmlFor="issalesman">Is Salesman / Broker</label>
          </div>
        </div>
        <div className="col-md-4">
          <label className="form-label">Date of Birth</label>
          <input type="date" className="form-control" name="dob" value={formData.dob} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Hire Date</label>
          <input type="date" className="form-control" name="hiredate" value={formData.hiredate} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Termination Date</label>
          <input type="date" className="form-control" name="termdate" value={formData.termdate} onChange={handleChange} />
        </div>
      </FormSection>

      <FormSection title="Address & Payroll">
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
        <div className="col-md-4">
          <label className="form-label">Payment Method</label>
          <select className="form-control" name="payment_method" value={formData.payment_method} onChange={handleChange}>
            <option value="">-- Select Method --</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Account #</label>
          <input type="text" className="form-control" name="accountno" value={formData.accountno} onChange={handleChange} />
        </div>
        <div className="col-md-12">
          <label className="form-label">Remarks</label>
          <textarea className="form-control" rows={2} name="remarks" value={formData.remarks} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Updateemployees;
