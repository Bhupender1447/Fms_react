import axios from "axios";
import { BASE_URL } from "../config";

let cachedBrandAssets = null;
let inflightBrandPromise = null;

function canRenderCanvas() {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c && typeof c.getContext === "function" && c.getContext("2d"));
  } catch {
    return false;
  }
}

function resolvePublicAsset(path) {
  const pub = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
  if (pub && pub !== ".") {
    return `${pub}${path.startsWith("/") ? path : `/${path}`}`;
  }
  if (typeof window !== "undefined") {
    const pathname = window.location.pathname || "";
    if (pathname.startsWith("/newisoviatest")) {
      return `/newisoviatest${path.startsWith("/") ? path : `/${path}`}`;
    }
    if (pathname.startsWith("/new")) {
      return `/new${path.startsWith("/") ? path : `/${path}`}`;
    }
  }
  return path;
}

function loadImageAsDataUrl(url) {
  return new Promise((resolve) => {
    if (!url || typeof window === "undefined" || typeof Image === "undefined" || !canRenderCanvas()) {
      resolve(null);
      return;
    }
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), 2500);
      img.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width || 200;
          canvas.height = img.naturalHeight || img.height || 200;
          const ctx = canvas.getContext && canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL("image/png"),
            width: canvas.width,
            height: canvas.height,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

export function ensurePdfBrandAssets() {
  if (cachedBrandAssets && cachedBrandAssets.hasTemplateBrand) {
    return Promise.resolve(cachedBrandAssets);
  }
  if (inflightBrandPromise) {
    return inflightBrandPromise;
  }
  inflightBrandPromise = (async () => {
    let companyName = "ISOVIA Technology Solutions Inc.";
    let templateLogoUrl = "";
    let hasTemplateBrand = false;
    if (canRenderCanvas()) {
      try {
        const res = await axios.get(`${BASE_URL}api/invoice-templates`, {
          withCredentials: true,
          timeout: 2000,
        });
        const templates = Array.isArray(res?.data?.templates) ? res.data.templates : [];
        const activeTpl = templates.find((t) => Number(t.is_default) === 1) || templates[0];
        if (activeTpl) {
          hasTemplateBrand = true;
          if (activeTpl.company_name) companyName = activeTpl.company_name;
          if (activeTpl.logo_url) templateLogoUrl = activeTpl.logo_url;
        }
      } catch {
        // Fall back cleanly to default local Isovia assets when unauthenticated or offline
      }
    }

    const fallbackLogoUrl = resolvePublicAsset("/images/logo.png");
    const watermarkUrl = resolvePublicAsset("/images/isovia_watermark.png");

    const [customLogo, isoviaLogo, watermarkImg] = await Promise.all([
      templateLogoUrl ? loadImageAsDataUrl(templateLogoUrl) : Promise.resolve(null),
      loadImageAsDataUrl(fallbackLogoUrl),
      loadImageAsDataUrl(watermarkUrl),
    ]);

    const assets = {
      hasTemplateBrand,
      companyName,
      headerLogo: customLogo || isoviaLogo,
      isoviaLogo: isoviaLogo || customLogo,
      watermarkImg: watermarkImg || isoviaLogo,
    };
    if (hasTemplateBrand) {
      cachedBrandAssets = assets;
    }
    inflightBrandPromise = null;
    return assets;
  })();

  return inflightBrandPromise;
}

export function renderBrandedPdfHeader(doc, assets, { title = "Report", subtitle = "" } = {}) {
  const pageW = doc.internal.pageSize.getWidth();
  const logo = assets?.headerLogo;
  let textX = 14;

  if (logo?.dataUrl) {
    const ratio = logo.width && logo.height ? logo.width / logo.height : 1;
    const drawH = 13;
    const drawW = Math.min(36, drawH * ratio);
    try {
      doc.addImage(logo.dataUrl, "PNG", 14, 7, drawW, drawH);
      textX = 14 + drawW + 4;
    } catch {
      // Skip image gracefully if runtime canvas is unavailable (e.g. JSDOM)
    }
  }

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(String(assets?.companyName || "ISOVIA Technology Solutions Inc."), textX, 11);

  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(String(title), textX, 17);

  if (subtitle) {
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(subtitle), textX, 22);
  }

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.4);
  doc.line(14, 24.5, pageW - 14, 24.5);
  doc.setTextColor(0, 0, 0);
}

export function applyBrandedWatermarkAndFooter(doc, assets) {
  const totalPages = doc.getNumberOfPages();
  const wm = assets?.isoviaLogo || assets?.watermarkImg;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    if (wm?.dataUrl) {
      const ratio = wm.width && wm.height ? wm.width / wm.height : 337 / 355;
      const wmW = Math.min(82, pageW * 0.36);
      const wmH = wmW / ratio;
      const x = (pageW - wmW) / 2;
      const y = (pageH - wmH) / 2;
      try {
        if (typeof doc.GState === "function" && typeof doc.setGState === "function") {
          doc.saveGraphicsState();
          doc.setGState(new doc.GState({ opacity: 0.08 }));
          doc.addImage(wm.dataUrl, "PNG", x, y, wmW, wmH);
          doc.restoreGraphicsState();
        } else if (assets?.watermarkImg?.dataUrl) {
          doc.addImage(assets.watermarkImg.dataUrl, "PNG", x, y, wmW, wmH);
        }
      } catch {
        // Ignore image/GState errors in headless unit test DOMs
      }
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(14, pageH - 11, pageW - 14, pageH - 11);
    doc.setFontSize(8);
    doc.setTextColor(110, 118, 130);
    doc.text("Powered by Isovia Inc.", pageW / 2, pageH - 6.5, { align: "center" });
    doc.setTextColor(0, 0, 0);
  }
}
