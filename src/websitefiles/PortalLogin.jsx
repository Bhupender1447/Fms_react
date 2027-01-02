import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BASE_URL } from "../config";
import "./portal-login.css";

export default function PortalLogin({
  title,
  description,
  endpoint,
  expectedRole,
  destination,
  allowedReturns = [],
  formLabel = "",
  submitLabel = "Sign in securely",
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setError("");
    setPending(false);
  }, [endpoint, expectedRole]);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    localStorage.removeItem("logindetail");
    localStorage.removeItem("hasJustLoggedIn");
    const form = new FormData();
    form.append("email", email.trim());
    form.append("password", password);
    try {
      const { data: login } = await axios.post(`${BASE_URL}${endpoint}`, form, { withCredentials: true });
      if (expectedRole === "admin" && String(login?.role).toLowerCase() === "user") {
        throw new Error("Your user role is recognized, but a staff workspace for this role is not connected. No administrator access has been granted.");
      }
      if (login?.status !== "success" || String(login.role).toLowerCase() !== expectedRole) {
        throw new Error(login?.message || "Sign-in returned an invalid response.");
      }
      const { data: session } = await axios.get(`${BASE_URL}api/staff-session`, { withCredentials: true });
      if (session?.status !== "success" || !/^[1-9][0-9]*$/.test(String(session.user_id))
        || typeof session.username !== "string" || typeof session.email !== "string"
        || String(session.user_id) !== String(login.user_id)
        || String(session.role).toLowerCase() !== expectedRole) {
        throw new Error("The server session could not be verified. Please sign in again.");
      }
      localStorage.setItem("logindetail", JSON.stringify({
        name: session.username || login.username,
        id: String(session.user_id),
        email: session.email || login.email,
        role: expectedRole,
        ...(login.driver_id ? { driver_id: String(login.driver_id) } : {}),
        ...(login.account_id ? { account_id: String(login.account_id) } : {}),
      }));
      localStorage.setItem("hasJustLoggedIn", "true");
      setPassword("");
      const returnTo = new URLSearchParams(location.search).get("returnTo");
      navigate(returnTo && allowedReturns.includes(returnTo) ? returnTo : destination, { replace: true });
    } catch (failure) {
      localStorage.removeItem("logindetail");
      localStorage.removeItem("hasJustLoggedIn");
      setError(failure.response?.data?.message || failure.message || "Sign-in failed. Please try again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <main className="ifm-login-shell">
    <section className="ifm-login-panel" aria-labelledby="portal-login-title">
      <p className="ifm-login-eyebrow">ISOVIA IFM · SECURE ACCESS</p>
      <h1 id="portal-login-title">{title}</h1>
      <p className="ifm-login-description">{description}</p>
      {error && <div className="ifm-login-error" role="alert"><strong>Unable to sign in</strong><span>{error}</span></div>}
      <form onSubmit={submit} aria-label={formLabel || `${title} sign-in`} aria-busy={pending}>
        <label>Email address<input type="email" aria-label="Email" autoComplete="username" inputMode="email" required disabled={pending} value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label>Password<span className="ifm-login-password"><input type={showPassword ? "text" : "password"} aria-label="Password" autoComplete="current-password" required disabled={pending} value={password} onChange={event => setPassword(event.target.value)} /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button></span></label>
        <button type="submit" className="ifm-login-submit" disabled={pending}>{pending ? "Verifying session..." : submitLabel}</button>
      </form>
      <div className="ifm-login-help">
        <Link to="/alllogin">Choose another portal</Link>
        <span>Forgot access? Contact your company administrator. IFM never sends or exposes passwords in the browser.</span>
      </div>
    </section>
    <aside className="ifm-login-trust" aria-label="Portal security">
      <strong>One identity. One authorized workspace.</strong>
      <ul><li>Server-verified account and role</li><li>Current session validation after every sign-in</li><li>No administrator access from browser-stored roles</li><li>Password remains out of local storage</li></ul>
    </aside>
  </main>;
}
