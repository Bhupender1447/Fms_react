import React, { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Userinfoset = () => {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    firstname: "",
    lastname: "",
    phone: "",
    gender: "",
    password: "",
    cpassword: "",
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/user_profile`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const u = res.data?.user;
        if (!u) {
          setLoadError("Unable to load user profile.");
          return;
        }
        setFormData({
          username: u.username || "",
          email: u.email || "",
          firstname: u.firstname || "",
          lastname: u.lastname || "",
          phone: u.phone || "",
          gender: u.gender || "",
          password: "",
          cpassword: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load user profile."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");
    setSuccessMessage("");

    if (formData.password && formData.password !== formData.cpassword) {
      const msg = "Passwords do not match.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/user_profile`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        const msg = res.data?.message || "Profile updated successfully.";
        setSuccessMessage(msg);
        toast.success(msg);
        setFormData((prev) => ({ ...prev, password: "", cpassword: "" }));
      } else {
        const msg = res.data?.message || "Unable to update profile.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating profile.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="User Profile & Security"
      subtitle="Account Settings"
      breadcrumbParent="Dashboard"
      breadcrumbParentTo="/dashboard"
      breadcrumbCurrent="User Settings"
      backTo="/dashboard"
      backLabel="Back to Dashboard"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Save Profile"
      savingLabel="Saving..."
      successMessage={successMessage}
      errorMessage={errorMessage}
      onDismissSuccess={() => setSuccessMessage("")}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Account Information">
        <div className="col-md-4">
          <label className="form-label">Username *</label>
          <input type="text" className="form-control" name="username" value={formData.username} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email *</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">First Name</label>
          <input type="text" className="form-control" name="firstname" value={formData.firstname} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Last Name</label>
          <input type="text" className="form-control" name="lastname" value={formData.lastname} onChange={handleChange} />
        </div>
        <div className="col-md-4">
          <label className="form-label">Gender</label>
          <select className="form-control" name="gender" value={formData.gender} onChange={handleChange}>
            <option value="">-- Select --</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </FormSection>

      <FormSection title="Change Password (Optional)">
        <div className="col-md-6">
          <label className="form-label">New Password</label>
          <input type="password" className="form-control" name="password" placeholder="Leave blank to keep existing password" value={formData.password} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">Confirm Password</label>
          <input type="password" className="form-control" name="cpassword" placeholder="Re-enter new password" value={formData.cpassword} onChange={handleChange} />
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Userinfoset;
