import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiArrowUpRight,
  FiGrid,
  FiLayers,
  FiList,
  FiPlus,
  FiRefreshCw,
  FiX,
} from "react-icons/fi";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  ensurePdfBrandAssets,
  renderBrandedPdfHeader,
  applyBrandedWatermarkAndFooter,
} from "../utils/pdfBranding";
import { Alert, Button, EmptyState, Input, Select } from "./components";
import { BASE_URL } from "../config";
import RecordInsights from './RecordInsights';
import "../admindashboard/drivers/driver-command-center.css";

const PAGE_SIZE = 12;

function safeStoredView(storageKey) {
  try {
    const val = localStorage.getItem(storageKey);
    if (val === "grid" || val === "carousel" || val === "list") return val;
  } catch {
    // Ignore storage unavailability
  }
  return "grid";
}

function EntityAvatar({ name, image }) {
  const [failed, setFailed] = useState(false);
  const src =
    image &&
    String(image).trim() !== "" &&
    String(image).trim().toLowerCase() !== "null" &&
    String(image).trim().toLowerCase() !== "na"
      ? String(image).startsWith("http")
        ? image
        : `${BASE_URL}${String(image).replace(/^\/+/, "")}`
      : "";
  const initials = String(name || "IF")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "IF";

  return (
    <span className="dcc-avatar">
      {src && !failed ? (
        <img src={src} alt={name} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  );
}

/**
 * Shared Driver-Command-Center styled management workspace for Trucks, Trailers,
 * Carriers, Owners, Customers, Vendors, Employees, Brokers, and Fleets.
 */
export default function EntityManagementWorkspace({
  entityKey,
  eyebrow,
  title,
  subtitle,
  singularLabel,
  pluralLabel,
  items = [],
  loading = false,
  error = "",
  onRefresh,
  addRoute,
  addLabel,
  editRoutePrefix,
  onDelete,
  secondaryLinks = [],
  summaryStats = [],
  searchPlaceholder = "Search by name, code, plate, location...",
  primaryFilterLabel = "Status",
  getPrimaryFilterValue = (item) => item.status || (String(item.active) === "0" ? "Inactive" : "Active"),
  secondaryFilterLabel = "Country",
  getSecondaryFilterValue = (item) => item.country || "",
  getCardConfig,
  renderDetailExtra,
  renderCustomActions,
  exportColumns = [],
  exportFileName = "ifm_export",
}) {
  const storageKey = `ifm.${entityKey}.view`;
  const [view, setViewState] = useState(() => safeStoredView(storageKey));
  const [search, setSearch] = useState("");
  const [primaryFilter, setPrimaryFilter] = useState("all");
  const [secondaryFilter, setSecondaryFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const listRef = useRef(null);
  const cardRefs = useRef({});
  const drag = useRef(null);

  const safeItems = Array.isArray(items) ? items : [];

  const primaryOptions = useMemo(() => {
    const vals = new Set();
    safeItems.forEach((item) => {
      const v = String(getPrimaryFilterValue(item) || "").trim();
      if (v) vals.add(v);
    });
    return Array.from(vals).sort();
  }, [safeItems, getPrimaryFilterValue]);

  const secondaryOptions = useMemo(() => {
    const vals = new Set();
    safeItems.forEach((item) => {
      const v = String(getSecondaryFilterValue(item) || "").trim();
      if (v) vals.add(v);
    });
    return Array.from(vals).sort();
  }, [safeItems, getSecondaryFilterValue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeItems.filter((item) => {
      const cfg = getCardConfig(item);
      const pVal = String(getPrimaryFilterValue(item) || "").trim();
      const sVal = String(getSecondaryFilterValue(item) || "").trim();
      const matchesPrimary = primaryFilter === "all" || pVal === primaryFilter;
      const matchesSecondary = secondaryFilter === "all" || sVal === secondaryFilter;
      if (!matchesPrimary || !matchesSecondary) return false;
      if (!q) return true;
      const haystack = [
        cfg.eyebrow,
        cfg.title,
        cfg.subtitle,
        cfg.status,
        ...(cfg.facts || []).map((f) => `${f.label} ${f.value}`),
        JSON.stringify(item),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [safeItems, search, primaryFilter, secondaryFilter, getCardConfig, getPrimaryFilterValue, getSecondaryFilterValue]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const selectedItem = safeItems.find((item) => String(item.id) === String(selectedId)) || null;
  const selectedCfg = selectedItem ? getCardConfig(selectedItem) : null;

  const setView = (nextView) => {
    try {
      localStorage.setItem(storageKey, nextView);
    } catch {
      // ignore
    }
    setViewState(nextView);
  };

  const scrollCards = (direction) => {
    const list = listRef.current;
    if (!list) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: reduced ? "auto" : "smooth" });
  };

  const dragStart = (event) => {
    if (view !== "carousel" || event.pointerType !== "mouse" || event.button !== 0 || event.target.closest("a,button,input,select")) {
      return;
    }
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragMove = (event) => {
    if (drag.current) {
      event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    }
  };

  const handleExportPdf = async () => {
    const assets = await ensurePdfBrandAssets();
    const doc = new jsPDF({ orientation: "landscape" });
    renderBrandedPdfHeader(doc, assets, {
      title: `${title} (${filtered.length} records)`,
      subtitle: `Generated: ${new Date().toLocaleString()}`,
    });
    const cols = exportColumns.length
      ? exportColumns
      : [
          { header: "ID", accessor: (r) => r.id },
          { header: "Name", accessor: (r) => getCardConfig(r).title },
          { header: "Status", accessor: (r) => getCardConfig(r).status },
        ];
    autoTable(doc, {
      head: [cols.map((c) => c.header)],
      body: filtered.map((row) => cols.map((c) => String(c.accessor(row) ?? "—"))),
      startY: 28,
      margin: { bottom: 16 },
      styles: { fontSize: 8 },
    });
    applyBrandedWatermarkAndFooter(doc, assets);
    doc.save(`${exportFileName}.pdf`);
  };

  const handleExportExcel = () => {
    const cols = exportColumns.length
      ? exportColumns
      : [
          { header: "ID", accessor: (r) => r.id },
          { header: "Name", accessor: (r) => getCardConfig(r).title },
          { header: "Status", accessor: (r) => getCardConfig(r).status },
        ];
    const sheetRows = filtered.map((row) => {
      const obj = {};
      cols.forEach((c) => {
        obj[c.header] = row[c.key] ?? c.accessor(row) ?? "";
      });
      return obj;
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, pluralLabel.slice(0, 31));
    XLSX.writeFile(wb, `${exportFileName}.xlsx`);
  };

  const computedStats = summaryStats.length
    ? summaryStats
    : [
        [`Total ${pluralLabel}`, loading ? "Loading..." : String(safeItems.length), "Authorized records"],
        [
          "Active",
          loading
            ? "—"
            : String(
                safeItems.filter((i) => !["inactive", "0", "suspended"].includes(String(i.status ?? i.active ?? "1").toLowerCase())).length
              ),
          "Active status records",
        ],
        ["Filtered", String(filtered.length), "Matching current search & filters"],
      ];

  return (
    <main className="content-wrapper iso-ui dcc" data-iso-theme="light">
      <header className="dcc-header">
        <div>
          <p className="dcc-eyebrow">{eyebrow || `IFM / Fleet & Partners`}</p>
          <h1>
            {title}
            <span aria-hidden="true">∞</span>
          </h1>
          <p>{subtitle}</p>
        </div>
        <div className="dcc-header-actions">
          {secondaryLinks.map((lnk) => (
            <Link key={lnk.to} to={lnk.to} className="iso-button iso-button--secondary">
              {lnk.label}
            </Link>
          ))}
          {onRefresh && (
            <Button variant="secondary" disabled={loading} onClick={onRefresh}>
              <FiRefreshCw aria-hidden="true" />
              {loading ? "Refreshing..." : "Refresh"}
            </Button>
          )}
          {addRoute && (
            <Link to={addRoute} className="iso-button iso-button--primary">
              <FiPlus aria-hidden="true" />
              {addLabel || `Add ${singularLabel}`}
            </Link>
          )}
        </div>
      </header>

      <section
        className="dcc-summary"
        style={{ gridTemplateColumns: `repeat(${Math.min(5, Math.max(3, computedStats.length))}, minmax(0, 1fr))` }}
        aria-label={`${title} summary`}
      >
        {computedStats.map(([label, val, help]) => (
          <div className="dcc-stat" key={label} aria-label={label}>
            <span>{label}</span>
            <strong>{val}</strong>
            <small>{help}</small>
          </div>
        ))}
      </section>

      {error && (
        <Alert tone="danger" title={`${pluralLabel} data unavailable`}>
          {error}
        </Alert>
      )}

      <section className="dcc-workspace" aria-labelledby={`emw-${entityKey}-title`}>
        <div className="dcc-roster-heading">
          <div>
            <p className="dcc-eyebrow">The {singularLabel.toLowerCase()} workspace</p>
            <h2 id={`emw-${entityKey}-title`}>All {pluralLabel}</h2>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Button variant="secondary" onClick={handleExportPdf} disabled={!filtered.length}>
              <span className="fa fa-file-pdf-o" aria-hidden="true" /> PDF
            </Button>
            <Button variant="secondary" onClick={handleExportExcel} disabled={!filtered.length}>
              <span className="fa fa-file-excel-o" aria-hidden="true" /> Excel
            </Button>
            <div className="dcc-views" role="group" aria-label={`${singularLabel} view`}>
              <Button variant="secondary" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
                <FiGrid aria-hidden="true" />
                Tile Grid
              </Button>
              <Button variant="secondary" aria-label="Carousel view" aria-pressed={view === "carousel"} onClick={() => setView("carousel")}>
                <FiLayers aria-hidden="true" />
                Carousel
              </Button>
              <Button variant="secondary" aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}>
                <FiList aria-hidden="true" />
                List View
              </Button>
            </div>
          </div>
        </div>

        <div className="dcc-filters">
          <Input
            type="search"
            label={`Search ${pluralLabel.toLowerCase()}`}
            value={search}
            placeholder={searchPlaceholder}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <Select
            label={primaryFilterLabel}
            value={primaryFilter}
            onChange={(e) => {
              setPrimaryFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All {primaryFilterLabel.toLowerCase()}</option>
            {primaryOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </Select>
          <Select
            label={secondaryFilterLabel}
            value={secondaryFilter}
            onChange={(e) => {
              setSecondaryFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All {secondaryFilterLabel.toLowerCase()}</option>
            {secondaryOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </Select>
        </div>

        <RecordInsights title={`${pluralLabel} insights`} rows={filtered} loading={loading} unavailable={Boolean(error)} secondaryLabel={secondaryFilterLabel} getSecondary={getSecondaryFilterValue} />
        <div className="dcc-list-toolbar">
          <p role="status">
            {loading
              ? `Loading ${pluralLabel.toLowerCase()}...`
              : `${filtered.length} matching ${pluralLabel.toLowerCase()} / ${safeItems.length} total`}
          </p>
          {view === "carousel" && (
            <div className="dcc-carousel-actions">
              <Button variant="secondary" aria-label="Previous tiles" disabled={!visible.length} onClick={() => scrollCards(-1)}>
                <FiArrowLeft aria-hidden="true" />
              </Button>
              <Button variant="secondary" aria-label="Next tiles" disabled={!visible.length} onClick={() => scrollCards(1)}>
                <FiArrowRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        {loading ? (
          <EmptyState loading title={`Loading ${pluralLabel.toLowerCase()}`}>
            Fetching records...
          </EmptyState>
        ) : !visible.length ? (
          <EmptyState title={`No matching ${pluralLabel.toLowerCase()}`}>
            Adjust your search or filters, or add a new {singularLabel.toLowerCase()}.
          </EmptyState>
        ) : view === "list" ? (
          <div className="dcc-dispatch p-0 overflow-hidden">
            <div className="table-responsive" style={{ maxHeight: 540, overflowY: "auto" }}>
              <table className="table table-hover table-striped align-middle mb-0">
                <thead className="table-dark sticky-top">
                  <tr>
                    <th># / Code</th>
                    <th>{singularLabel}</th>
                    {(getCardConfig(visible[0]).facts || []).slice(0, 4).map((f, idx) => (
                      <th key={idx}>{f.label}</th>
                    ))}
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => {
                    const cfg = getCardConfig(item);
                    const isSelected = String(selectedId) === String(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? "table-active" : ""}
                        style={{ cursor: "pointer" }}
                        onClick={() => setSelectedId(String(item.id))}
                      >
                        <td className="small text-muted">{cfg.eyebrow}</td>
                        <td>
                          <strong>{cfg.title}</strong>
                          {cfg.subtitle && <div className="small text-muted">{cfg.subtitle}</div>}
                        </td>
                        {(cfg.facts || []).slice(0, 4).map((f, idx) => (
                          <td key={idx}>{f.value || "—"}</td>
                        ))}
                        <td>
                          <span className="badge bg-secondary">{cfg.status || "Active"}</span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="d-flex flex-wrap gap-1">
                            {renderCustomActions && renderCustomActions(item)}
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => setSelectedId(String(item.id))}
                            >
                              Details
                            </button>
                            {editRoutePrefix && (
                              <Link to={`${editRoutePrefix}/${item.id}`} className="btn btn-sm btn-outline-secondary">
                                <i className="fa fa-pencil" aria-hidden="true" />
                              </Link>
                            )}
                            {onDelete && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                aria-label={`Delete ${cfg.title}`}
                                onClick={() => onDelete(item)}
                              >
                                <i className="fa fa-trash" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div
            ref={listRef}
            className={`dcc-list dcc-list--${view}`}
            role="group"
            aria-label={`${title} ${view}`}
            onPointerDown={dragStart}
            onPointerMove={dragMove}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
          >
            {visible.map((item) => {
              const cfg = getCardConfig(item);
              const isSelected = String(selectedId) === String(item.id);
              return (
                <article
                  key={item.id}
                  className={`dcc-driver${isSelected ? " dcc-driver--selected" : ""}`}
                  aria-label={`${cfg.title} ${singularLabel.toLowerCase()} tile`}
                >
                  <div className="dcc-driver-top">
                    <EntityAvatar name={cfg.title} image={cfg.image} />
                    <span className="dcc-driver-symbol" aria-hidden="true">
                      ∞
                    </span>
                  </div>
                  <p className="dcc-driver-id">{cfg.eyebrow}</p>
                  <h3>
                    <button
                      ref={(el) => {
                        cardRefs.current[String(item.id)] = el;
                      }}
                      type="button"
                      onClick={() => setSelectedId(String(item.id))}
                      aria-expanded={isSelected}
                    >
                      {cfg.title}
                      <FiArrowUpRight aria-hidden="true" />
                    </button>
                  </h3>
                  <p className="dcc-driver-phone">{cfg.subtitle || "—"}</p>
                  <span className="dcc-driver-status">{cfg.status || "Active"}</span>
                  <dl className="dcc-driver-facts">
                    {(cfg.facts || []).map((f, idx) => (
                      <div key={idx}>
                        <dt>{f.label}</dt>
                        <dd>{f.value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  {cfg.footerNote && <p className="dcc-driver-alert">{cfg.footerNote}</p>}
                  <div className="d-flex flex-wrap gap-2 mt-3" onClick={(e) => e.stopPropagation()}>
                    {renderCustomActions && renderCustomActions(item)}
                    {editRoutePrefix && (
                      <Link to={`${editRoutePrefix}/${item.id}`} className="btn btn-sm btn-outline-light">
                        Edit
                      </Link>
                    )}
                    {onDelete && (
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onDelete(item)}>
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <nav className="dcc-pagination" aria-label={`${title} pages`}>
          <Button
            variant="secondary"
            disabled={currentPage === 0}
            onClick={() => {
              setPage(currentPage - 1);
              if (listRef.current) listRef.current.scrollLeft = 0;
            }}
          >
            Previous page
          </Button>
          <span>
            Page {currentPage + 1} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={currentPage + 1 >= pages}
            onClick={() => {
              setPage(currentPage + 1);
              if (listRef.current) listRef.current.scrollLeft = 0;
            }}
          >
            Next page
          </Button>
        </nav>
      </section>

      {selectedItem && selectedCfg && (
        <section className="dcc-profile" aria-label={`${selectedCfg.title} details`}>
          <div className="dcc-profile-header">
            <EntityAvatar name={selectedCfg.title} image={selectedCfg.image} />
            <div>
              <p className="dcc-eyebrow">{selectedCfg.eyebrow}</p>
              <h2>{selectedCfg.title}</h2>
              <p>{selectedCfg.subtitle || selectedCfg.status}</p>
            </div>
            <Button
              variant="secondary"
              aria-label={`Close ${selectedCfg.title} details`}
              onClick={() => {
                const prevId = selectedId;
                setSelectedId(null);
                cardRefs.current[prevId]?.focus();
              }}
            >
              <FiX aria-hidden="true" />
            </Button>
          </div>
          <div className="dcc-profile-actions">
            {editRoutePrefix && (
              <Link to={`${editRoutePrefix}/${selectedItem.id}`} className="iso-button iso-button--primary">
                Edit {singularLabel}
              </Link>
            )}
            {renderCustomActions && renderCustomActions(selectedItem)}
            {onDelete && (
              <Button variant="secondary" onClick={() => onDelete(selectedItem)}>
                Remove {singularLabel}
              </Button>
            )}
          </div>
          <div className="dcc-tab-panel">
            <h3>Profile &amp; Specifications</h3>
            <dl className="dcc-profile-facts">
              {(selectedCfg.details || selectedCfg.facts || []).map((d, idx) => (
                <div key={idx}>
                  <dt>{d.label}</dt>
                  <dd>{d.value || "—"}</dd>
                </div>
              ))}
            </dl>
            {renderDetailExtra && renderDetailExtra(selectedItem)}
          </div>
        </section>
      )}
    </main>
  );
}
