import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Trailors = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTrailers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchtrailorsProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load trailers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrailers();
  }, [loadTrailers]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove trailer "${item.trailor || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_trailors" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Trailer removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove trailer.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="trailers"
      eyebrow="IFM / Fleet & Partners"
      title="Trailer Management"
      subtitle="Manage trailers, equipment types, plates, specs, and availability."
      singularLabel="Trailer"
      pluralLabel="Trailers"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadTrailers}
      addRoute="/trailors/create"
      addLabel="Add Trailer"
      editRoutePrefix="/trailors/update"
      onDelete={handleRemove}
      secondaryLinks={[
        { label: "Bulk Upload", to: "/trailerbulk" },
        { label: "Trailer Performance", to: "/trailerPerformance" },
        { label: "Trailer Location", to: "/addTrailerActivity" },
      ]}
      searchPlaceholder="Trailer #, plate, type, VIN, make..."
      primaryFilterLabel="Trailer Type"
      getPrimaryFilterValue={(t) => t.trailortype || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(t) => t.country || ""}
      exportFileName="IFM_Trailers_Report"
      exportColumns={[
        { header: "ID", key: "id", accessor: (r) => r.id },
        { header: "Trailer", key: "trailor", accessor: (r) => r.trailor },
        { header: "Plate", key: "plateno", accessor: (r) => r.plateno },
        { header: "Type", key: "trailortype", accessor: (r) => r.trailortype },
        { header: "Make", key: "make", accessor: (r) => r.make },
        { header: "Year", key: "year", accessor: (r) => r.year },
        { header: "State", key: "state", accessor: (r) => r.state },
        { header: "Country", key: "country", accessor: (r) => r.country },
      ]}
      getCardConfig={(t) => ({
        eyebrow: `TRAILER ${t.id}${t.trailortype ? ` / ${t.trailortype}` : ""}`,
        title: t.trailor || `Trailer #${t.id}`,
        subtitle: t.vin ? `VIN: ${t.vin}` : t.company || "Fleet Trailer Unit",
        image: t.image,
        status: t.status || (String(t.active) === "0" ? "Inactive" : "Active"),
        facts: [
          { label: "Plate #", value: t.plateno },
          { label: "Type", value: t.trailortype },
          { label: "Make / Year", value: [t.make, t.year].filter(Boolean).join(" · ") || "—" },
          { label: "Length / Weight", value: [t.length && `${t.length}${t.lengthunits || ""}`, t.weight && `${t.weight}${t.weighthunits || ""}`].filter(Boolean).join(" / ") || "—" },
          { label: "State / Country", value: [t.state, t.country].filter(Boolean).join(", ") || "—" },
        ],
        footerNote: t.expiarydate ? `Inspection/Expiry: ${t.expiarydate}` : `Fleet: ${t.fleet || "Main"}`,
        details: [
          { label: "Trailer Name / ID", value: t.trailor },
          { label: "Plate Number", value: t.plateno },
          { label: "Trailer Type", value: t.trailortype },
          { label: "VIN", value: t.vin },
          { label: "Make / Model / Year", value: [t.make, t.model, t.year].filter(Boolean).join(" ") },
          { label: "Dimensions (L x W x H)", value: [t.length, t.width, t.height].filter(Boolean).join(" x ") },
          { label: "Company / Fleet", value: [t.company, t.fleet].filter(Boolean).join(" / ") },
          { label: "State / Country", value: [t.state, t.country].filter(Boolean).join(", ") },
          { label: "Expiry Date", value: t.expiarydate },
        ],
      })}
    />
  );
};

export default Trailors;
