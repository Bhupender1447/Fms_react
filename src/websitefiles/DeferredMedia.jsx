import React, { lazy, Suspense, useEffect, useRef, useState } from "react";

const HolographicWorkflow = lazy(() => import("./HolographicWorkflow"));

export default function DeferredHolographicWorkflow() {
  const holder = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (visible || !holder.current) return undefined;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "500px 0px" });
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [visible]);
  return <div ref={holder} style={{ minHeight: 520 }}>
    {visible && <Suspense fallback={<div className="iso-home-film-error" role="status">Preparing the workflow view…</div>}><HolographicWorkflow /></Suspense>}
  </div>;
}
