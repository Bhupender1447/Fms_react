import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const titleForPath = pathname => {
  if (pathname === "/") return "Isovia | Freight Connected. Without Limits.";
  const labels = {
    "/freightmanagement": "IFM Platform",
    "/partner": "Partners",
    "/news": "News",
    "/contact": "Contact",
    "/alllogin": "Workspace Login",
    "/admin-login": "Admin Login",
    "/driver-login": "Driver Login",
    "/agents-login": "Agent Login",
    "/triplist": "Manage Trips",
    "/orderlist": "Manage Orders",
    "/DispatchBoard": "Dispatch Board",
    "/createtrips": "Create Trip",
    "/createorder": "Create Order",
  };
  if (labels[pathname]) return `${labels[pathname]} | Isovia`;
  const section = pathname.split("/").filter(Boolean).slice(-1)[0] || "Workspace";
  return `${section.replaceAll("-", " ").replace(/\b\w/g, letter => letter.toUpperCase())} | Isovia`;
};

export default function AppExperience() {
  const { pathname } = useLocation();
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    document.title = titleForPath(pathname);
  }, [pathname]);

  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine !== false);
    const updateTop = () => setShowTop(window.scrollY > 640);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    window.addEventListener("scroll", updateTop, { passive: true });
    updateTop();
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
      window.removeEventListener("scroll", updateTop);
    };
  }, []);

  return <>
    {!online && <div className="ifm-connection-banner" role="status"><strong>You are offline.</strong> Current content remains visible, but live operations will not update until the connection returns.</div>}
    {showTop && <button type="button" className="ifm-back-to-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>↑</button>}
  </>;
}
