import { toast } from "react-toastify";
import {
  ensurePdfBrandAssets,
  renderBrandedPdfHeader,
  applyBrandedWatermarkAndFooter,
} from "./pdfBranding";

function extractDomTableData(tableSelector = "#manageTable") {
  const table =
    typeof document !== "undefined"
      ? document.querySelector(tableSelector) || document.querySelector(".box-body table, table")
      : null;
  if (!table) {
    return { headers: [], rows: [] };
  }
  const rawHeaders = Array.from(table.querySelectorAll("thead th")).map((th) =>
    String(th.textContent || "").trim()
  );
  const skipIndexes = new Set();
  rawHeaders.forEach((h, idx) => {
    if (/^action(s)?$/i.test(h)) {
      skipIndexes.add(idx);
    }
  });
  const headers = rawHeaders.filter((_, idx) => !skipIndexes.has(idx));
  const bodyTrs = Array.from(table.querySelectorAll("tbody tr"));
  const rows = [];
  bodyTrs.forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll("td"));
    if (!cells.length) return;
    if (cells.length === 1 && Number(cells[0].getAttribute("colspan") || 1) > 1) return;
    const row = cells
      .filter((_, idx) => !skipIndexes.has(idx))
      .map((td) => String(td.textContent || "").replace(/\s+/g, " ").trim() || "—");
    if (row.length) {
      rows.push(row);
    }
  });
  return { headers, rows };
}

function buildRowsFromData(data, headers, tableSelector) {
  if (Array.isArray(data) && data.length > 0) {
    const tableData = extractDomTableData(tableSelector);
    if (tableData.rows.length >= data.length && tableData.headers.length > 0) {
      return tableData;
    }
    const keys = Object.keys(data[0]).filter((k) => !/^(password|token)$/i.test(k));
    const resolvedHeaders = headers && headers.length ? headers : keys;
    const rows = data.map((item) =>
      keys.map((k) => {
        const val = item?.[k];
        if (val === null || val === undefined || val === "") return "—";
        if (typeof val === "object") return JSON.stringify(val);
        return String(val);
      })
    );
    return { headers: resolvedHeaders, rows };
  }
  return extractDomTableData(tableSelector);
}

export async function exportTableToPdf({
  title = "Report",
  filename = "report",
  data = null,
  headers = null,
  tableSelector = "#manageTable",
} = {}) {
  const { headers: cols, rows } = buildRowsFromData(data, headers, tableSelector);
  if (!rows.length) {
    toast.warning(`No ${title} records available to export.`);
    return;
  }
  const [pdfModule, tableModule] = await Promise.all([
    import(/* webpackChunkName: "report-pdf" */ "jspdf"),
    import(/* webpackChunkName: "report-pdf" */ "jspdf-autotable"),
  ]);
  const JsPDF = pdfModule.default || pdfModule.jsPDF;
  const autoTable = tableModule.default;
  const assets = await ensurePdfBrandAssets();
  const doc = new JsPDF({ orientation: cols.length > 5 ? "landscape" : "portrait" });
  renderBrandedPdfHeader(doc, assets, {
    title: `${title} (${rows.length} records)`,
    subtitle: `Generated: ${new Date().toLocaleString()}`,
  });

  autoTable(doc, {
    head: cols.length ? [cols] : undefined,
    body: rows,
    startY: 28,
    margin: { bottom: 16 },
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 138] },
  });

  applyBrandedWatermarkAndFooter(doc, assets);
  const safeName = String(filename || "report").replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`${safeName}.pdf`);
}

export async function exportTableToExcel({
  title = "Report",
  filename = "report",
  data = null,
  headers = null,
  tableSelector = "#manageTable",
} = {}) {
  const { headers: cols, rows } = buildRowsFromData(data, headers, tableSelector);
  if (!rows.length) {
    toast.warning(`No ${title} records available to export.`);
    return;
  }
  const XLSX = await import(/* webpackChunkName: "report-excel" */ "xlsx");
  const sheetRows = rows.map((r) => {
    const obj = {};
    r.forEach((cell, idx) => {
      const colName = cols[idx] || `Column ${idx + 1}`;
      obj[colName] = cell;
    });
    return obj;
  });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  XLSX.utils.book_append_sheet(wb, ws, String(title).slice(0, 31) || "Sheet1");
  const safeName = String(filename || "report").replace(/[^a-zA-Z0-9_-]/g, "_");
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}
