import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Fleets = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFleets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchfleetsProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load fleets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFleets();
  }, [loadFleets]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove fleet "${item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_fleets" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Fleet removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove fleet.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="fleets"
      eyebrow="IFM / Fleet & Partners"
      title="Fleet Management"
      subtitle="Manage fleet divisions, terminals, and regional assignments."
      singularLabel="Fleet"
      pluralLabel="Fleets"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadFleets}
      addRoute="/fleets/create"
      addLabel="Add Fleet"
      editRoutePrefix="/fleets/update"
      onDelete={handleRemove}
      searchPlaceholder="Fleet name, city, state, country..."
      primaryFilterLabel="State / Province"
      getPrimaryFilterValue={(f) => f.state || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(f) => f.country || ""}
      exportFileName="IFM_Fleets_Report"
      getCardConfig={(f) => ({
        eyebrow: `FLEET ${f.id}`,
        title: f.name || `Fleet #${f.id}`,
        subtitle: [f.address1, f.city].filter(Boolean).join(", ") || "Operating Fleet",
        status: f.country || "Active",
        facts: [
          { label: "Address", value: f.address1 },
          { label: "City", value: f.city },
          { label: "State / Province", value: f.state },
          { label: "ZIP / Country", value: [f.zip, f.country].filter(Boolean).join(", ") },
        ],
      })}
    />
  );
};

export default Fleets;
