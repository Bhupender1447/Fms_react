import React, { useEffect } from "react";
import "./Websitelayout.css";
import { acquireStylesheets, loadLayoutScript } from "./design-system/layoutStyles";

const WebsiteLayout = ({ children }) => {

  useEffect(() => {
    // ---- CSS CDN Links ----
    const cssLinks = [
      "/websitecss/ISOVIA.CSS",
      "https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/css/bootstrap.min.css",
      "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.0.1/css/all.min.css",
      "https://unpkg.com/aos@2.3.1/dist/aos.css",
      "/websitecss/responsive.css",
      "/websitecss/responsiv-481-767.css",
      "/websitecss/responsive-768-1020.css",
      `${process.env.PUBLIC_URL}/css/isovia-brand.css`,
      `${process.env.PUBLIC_URL}/css/isovia-experience.css`,
    ];

    const releaseStyles = acquireStylesheets(cssLinks, 'public');
    let active = true;
    const loadScript = loadLayoutScript;

    const jsScripts = [
      "https://cdn.jsdelivr.net/npm/bootstrap@5.2.3/dist/js/bootstrap.bundle.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
      "https://unpkg.com/aos@2.3.1/dist/aos.js",
    ];

    (async () => {
      try {
        for (let src of jsScripts) {
          if (!active) return;
          await loadScript(src);
        }
      } catch (error) {
        if (active) console.error('Public layout script could not load:', error);
      }
      if (!active) return;

      // AOS Init
      if (window.AOS) {
        window.AOS.init({
          once: true,
          duration: 900,
          offset: 80,
        });
      }

      // GSAP ScrollTrigger enable
      if (window.gsap && window.ScrollTrigger) {
        window.gsap.registerPlugin(window.ScrollTrigger);
      }

    })();

    // ---- Tawk.to Chat ----
    const tawk = document.createElement("script");
    tawk.async = true;
    tawk.src = "https://embed.tawk.to/678b22ce3a8427326070e02b/1ihrnvtm2";
    tawk.charset = "UTF-8";
    tawk.setAttribute("crossorigin", "*");
    document.body.appendChild(tawk);
    return () => {
      active = false;
      releaseStyles();
      tawk.remove();
    };

  }, []);

  return (
    <>
      <div className="website-wrapper">
        {children}
      </div>
    </>
  );
};

export default WebsiteLayout;
