import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const Createagent = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    email: "",
    firstname: "",
    lastname: "",
    phone: "",
    gender: "",
    store_id: "1",
    percentage: "",
    hours: "",
    pay_type: "percentage",
    fcm_token: "",
    role: "agent",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.username || "").trim() || !String(formData.password || "").trim()) {
      const msg = "Username and Password are required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(`${BASE_URL}api/register`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Agent registered successfully.");
        navigate("/agentlist");
      } else {
        const msg = res.data?.message || "Unable to register agent.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error registering agent.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Add Agent / Staff User"
      subtitle="Administration & Staff"
      breadcrumbParent="Agents"
      breadcrumbParentTo="/agentlist"
      breadcrumbCurrent="Add Agent"
      backTo="/agentlist"
      saving={isSubmitting}
      submitLabel="Save Agent"
      savingLabel="Creating Agent..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Account Credentials & Profile">
        <div className="col-md-4">
          <label className="form-label">Username *</label>
          <input type="text" className="form-control" name="username" value={formData.username} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Password *</label>
          <input type="password" className="form-control" name="password" value={formData.password} onChange={handleChange} required />
        </div>
        <div className="col-md-4">
          <label className="form-label">Email *</label>
          <input type="email" className="form-control" name="email" value={formData.email} onChange={handleChange} required />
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
          <label className="form-label">Phone</label>
          <input type="text" className="form-control" name="phone" value={formData.phone} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Role</label>
          <select className="form-control" name="role" value={formData.role} onChange={handleChange}>
            <option value="agent">Agent</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Pay Type</label>
          <select className="form-control" name="pay_type" value={formData.pay_type} onChange={handleChange}>
            <option value="percentage">Percentage (%)</option>
            <option value="hourly">Hourly</option>
            <option value="salary">Salary</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Commission (%) / Rate</label>
          <input type="number" step="0.01" className="form-control" name="percentage" value={formData.percentage} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Hours / Gender</label>
          <div className="d-flex gap-2">
            <input type="number" step="0.5" className="form-control" name="hours" placeholder="Hours" value={formData.hours} onChange={handleChange} />
            <select className="form-control" name="gender" value={formData.gender} onChange={handleChange}>
              <option value="">Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default Createagent;
