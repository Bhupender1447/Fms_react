import { Link } from "react-router-dom";
import { FiArrowLeft, FiHome, FiLogIn } from "react-icons/fi";
import "./not-found.css";

export default function NotFound() {
  return (
    <main className="ifm-not-found" id="isovia-page-content">
      <span className="ifm-not-found__code">404</span>
      <h1>This route is not part of the current workspace.</h1>
      <p>The page may have moved, the link may be outdated, or you may not have access to it. Return to the public site or use the correct role workspace login.</p>
      <div className="ifm-not-found__actions">
        <button type="button" className="btn btn-default" onClick={() => window.history.back()}><FiArrowLeft aria-hidden="true" /> Go back</button>
        <Link className="btn btn-primary" to="/"><FiHome aria-hidden="true" /> Isovia home</Link>
        <Link className="btn btn-default" to="/alllogin"><FiLogIn aria-hidden="true" /> Workspace login</Link>
      </div>
      <small>If you expected a protected operational page, sign in with the corresponding Admin, Agent, or Driver account.</small>
    </main>
  );
}
