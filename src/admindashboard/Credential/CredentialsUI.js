import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";

const CredentialsUI = () => {
  const [smtp, setSmtp] = useState({
    smtp_host: "",
    smtp_port: 587,
    smtp_user: "",
    smtp_password: "",
    has_password: false,
    smtp_crypto: "tls",
    from_email: "",
    from_name: "Isovia Freight Management",
    is_active: true,
    last_tested_at: null,
    last_test_status: null,
    last_test_error: null,
  });
  const [testEmail, setTestEmail] = useState("");
  const [loadingSmtp, setLoadingSmtp] = useState(true);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [emailLogs, setEmailLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadSmtp = useCallback(async () => {
    setLoadingSmtp(true);
    try {
      const res = await axios.get(`${BASE_URL}api/settings/smtp`, { withCredentials: true });
      if (res.data?.status && res.data.smtp) {
        setSmtp((prev) => ({
          ...prev,
          ...res.data.smtp,
          smtp_password: "",
        }));
      }
    } catch {
      // Leave form editable even if initial read returns unconfigured
    } finally {
      setLoadingSmtp(false);
    }
  }, []);

  const loadEmailLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await axios.get(`${BASE_URL}api/email-logs`, { withCredentials: true });
      if (res.data?.status && Array.isArray(res.data.logs)) {
        setEmailLogs(res.data.logs);
      }
    } catch {
      setEmailLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    loadSmtp();
    loadEmailLogs();
  }, [loadSmtp, loadEmailLogs]);

  const handleSaveSmtp = async (e) => {
    e.preventDefault();
    if (!smtp.smtp_host.trim() || !smtp.from_email.trim()) {
      toast.error("SMTP Host and Sender Email are required.");
      return;
    }
    setSavingSmtp(true);
    try {
      const res = await axios.post(`${BASE_URL}api/settings/smtp`, smtp, { withCredentials: true });
      if (res.data?.status) {
        toast.success(res.data.message || "SMTP settings saved securely.");
        await loadSmtp();
      } else {
        toast.error(res.data?.message || "Failed to save SMTP settings.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving SMTP settings.");
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestSmtp = async () => {
    const recipient = testEmail.trim() || smtp.from_email.trim();
    if (!recipient) {
      toast.warning("Enter a test recipient email address.");
      return;
    }
    setTestingSmtp(true);
    try {
      const res = await axios.post(`${BASE_URL}api/settings/smtp/test`, {
        ...smtp,
        test_email: recipient,
      }, { withCredentials: true });
      if (res.data?.status) {
        toast.success(res.data.message || "SMTP test succeeded.");
      } else {
        toast.error(res.data?.message || "SMTP test failed.");
      }
      await loadSmtp();
      await loadEmailLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || "SMTP test connection failed.");
      await loadEmailLogs();
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  return (
    <div className="content-wrapper" style={{ minHeight: 440, paddingBottom: 40 }}>
      <div className="container pt-4">
        <div className="card shadow-sm mb-4">
          <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
            <div>
              <h5 className="mb-0">SMTP Email Server Configuration</h5>
              <small className="text-light">Used for Broker-to-Carrier load confirmations, Invoice emails, and Load Status updates.</small>
            </div>
            {smtp.last_test_status && (
              <span className={`badge ${smtp.last_test_status === "SENT" ? "bg-success" : "bg-danger"}`}>
                Last Test: {smtp.last_test_status}
              </span>
            )}
          </div>
          <div className="card-body">
            {loadingSmtp ? (
              <div className="text-muted">Loading SMTP configuration...</div>
            ) : (
              <form onSubmit={handleSaveSmtp}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-bold">SMTP Host</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="smtp.office365.com or mail.isovia.ca"
                      value={smtp.smtp_host}
                      onChange={(e) => setSmtp((p) => ({ ...p, smtp_host: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-bold">SMTP Port</label>
                    <input
                      type="number"
                      className="form-control"
                      value={smtp.smtp_port}
                      onChange={(e) => setSmtp((p) => ({ ...p, smtp_port: Number(e.target.value || 587) }))}
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-bold">Encryption</label>
                    <select
                      className="form-control"
                      value={smtp.smtp_crypto}
                      onChange={(e) => setSmtp((p) => ({ ...p, smtp_crypto: e.target.value }))}
                    >
                      <option value="tls">TLS (STARTTLS)</option>
                      <option value="ssl">SSL</option>
                      <option value="none">None</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">SMTP Username</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="dispatch@company.com"
                      value={smtp.smtp_user}
                      onChange={(e) => setSmtp((p) => ({ ...p, smtp_user: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">
                      SMTP Password {smtp.has_password ? <small className="text-success">(Encrypted &amp; saved — leave blank to keep current)</small> : ""}
                    </label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder={smtp.has_password ? "••••••••••••" : "Enter SMTP password"}
                      value={smtp.smtp_password}
                      onChange={(e) => setSmtp((p) => ({ ...p, smtp_password: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Sender Email</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="billing@company.com"
                      value={smtp.from_email}
                      onChange={(e) => setSmtp((p) => ({ ...p, from_email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Sender Name</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Isovia Freight Management"
                      value={smtp.from_name}
                      onChange={(e) => setSmtp((p) => ({ ...p, from_name: e.target.value }))}
                    />
                  </div>
                </div>

                {smtp.last_test_error && (
                  <div className="alert alert-warning mt-3 py-2 small">
                    Last test error: {smtp.last_test_error}
                  </div>
                )}

                <div className="d-flex flex-wrap justify-content-between align-items-center mt-4 gap-2">
                  <div className="d-flex gap-2 align-items-center">
                    <input
                      type="email"
                      className="form-control form-control-sm"
                      placeholder="Test recipient email..."
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      style={{ width: 240 }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      disabled={testingSmtp}
                      onClick={handleTestSmtp}
                    >
                      {testingSmtp ? "Testing SMTP..." : "Test SMTP Connection"}
                    </button>
                  </div>
                  <button type="submit" className="btn btn-success btn-sm" disabled={savingSmtp}>
                    {savingSmtp ? "Saving..." : "Save SMTP Settings"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="card shadow-sm mb-4">
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>Email Delivery Logs</strong>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadEmailLogs} disabled={loadingLogs}>
              {loadingLogs ? "Refreshing..." : "Refresh Logs"}
            </button>
          </div>
          <div className="table-responsive" style={{ maxHeight: 320, overflowY: "auto" }}>
            <table className="table table-sm table-striped mb-0">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>Order / Trip / Inv</th>
                  <th>Status</th>
                  <th>Error Message</th>
                </tr>
              </thead>
              <tbody>
                {emailLogs.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted py-3">No outbound email logs recorded yet.</td></tr>
                ) : emailLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="small">{String(log.sent_at || "").slice(0, 16)}</td>
                    <td><span className="badge bg-secondary">{log.email_type}</span></td>
                    <td className="small">{log.recipient}</td>
                    <td className="small">{log.subject}</td>
                    <td className="small">
                      {log.order_id ? `Ord #${log.order_id} ` : ""}
                      {log.trip_id ? `Trip ${log.trip_id} ` : ""}
                      {log.invoice_id ? `Inv #${log.invoice_id}` : ""}
                    </td>
                    <td>
                      <span className={`badge ${log.status === "SENT" ? "bg-success" : "bg-danger"}`}>{log.status}</span>
                    </td>
                    <td className="small text-danger">{log.error_message || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card shadow-sm">
          <div className="card-body">
            <h5 className="card-title">OAuth 2.0 Credentials</h5>
            <p className="card-text text-muted">
              OAuth 2.0 uses the client secret mechanism as a means of authorizing a client, the software requesting an access token.
            </p>
            <div className="mb-4">
              <label className="form-label fw-bold">Client ID</label>
              <div className="input-group">
                <input type="text" className="form-control" value="wKSpljnEBHWG5R7cfTTGGjtQcWcmYtgFKAc_B9GkxvY" readOnly />
                <button className="btn btn-primary" onClick={() => handleCopy("wKSpljnEBHWG5R7cfTTGGjtQcWcmYtgFKAc_B9GkxvY")}>Copy</button>
              </div>
            </div>
            <div className="mb-4">
              <label className="form-label fw-bold">Client Secret</label>
              <div className="input-group">
                <input type="text" className="form-control" value="a1bHMsP7Hu7nokC7y9Y1Mj_a4p5a_UYmnF--_DF-hEo" readOnly />
                <button className="btn btn-primary" onClick={() => handleCopy("a1bHMsP7Hu7nokC7y9Y1Mj_a4p5a_UYmnF--_DF-hEo")}>Copy</button>
              </div>
            </div>
          </div>

          <div className="card-body">
            <h5 className="card-title">Samsara OAuth 2.0 Credentials</h5>
            <p className="card-text text-muted">
              OAuth 2.0 uses the client secret mechanism as a means of authorizing a client, the software requesting an access token.
            </p>
            <div className="mb-4">
              <label className="form-label fw-bold">App ID</label>
              <div className="input-group">
                <input type="text" className="form-control" value="999974e2-fc11-45d1-910b-24e55b6a4dd2" readOnly />
                <button className="btn btn-primary" onClick={() => handleCopy("999974e2-fc11-45d1-910b-24e55b6a4dd2")}>Copy</button>
              </div>
            </div>
            <div className="mb-4">
              <label className="form-label fw-bold">App Secret</label>
              <div className="input-group">
                <input type="text" className="form-control" value="P9qfCiVJ0vRVzNqia6Tax8zMdoR42sOQ" readOnly />
                <button className="btn btn-primary" onClick={() => handleCopy("P9qfCiVJ0vRVzNqia6Tax8zMdoR42sOQ")}>Copy</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CredentialsUI;
