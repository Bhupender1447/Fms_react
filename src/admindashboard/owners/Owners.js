import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Owners = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOwners = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchownersProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load truck owners.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOwners();
  }, [loadOwners]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove owner "${item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_truck_owners" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Owner removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove owner.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="owners"
      eyebrow="IFM / Fleet & Partners"
      title="Truck Owner Management"
      subtitle="Manage owner-operators, addresses, and linked fleet accounts."
      singularLabel="Truck Owner"
      pluralLabel="Truck Owners"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadOwners}
      addRoute="/owners/create"
      addLabel="Add Truck Owner"
      editRoutePrefix="/owners/update"
      onDelete={handleRemove}
      secondaryLinks={[
        { label: "Owner Bulk Upload", to: "/ownerbulkupload" },
        { label: "Fleet Summary", to: "/ownerfleetsummary" },
      ]}
      searchPlaceholder="Owner name, city, state, country..."
      primaryFilterLabel="State / Province"
      getPrimaryFilterValue={(o) => o.state || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(o) => o.country || ""}
      exportFileName="IFM_Owners_Report"
      exportColumns={[
        { header: "ID", key: "id", accessor: (r) => r.id },
        { header: "Name", key: "name", accessor: (r) => r.name },
        { header: "City", key: "city", accessor: (r) => r.city },
        { header: "State", key: "state", accessor: (r) => r.state },
        { header: "Country", key: "country", accessor: (r) => r.country },
      ]}
      getCardConfig={(o) => ({
        eyebrow: `OWNER ${o.id}`,
        title: o.name || `Owner #${o.id}`,
        subtitle: [o.address1, o.address2].filter(Boolean).join(", ") || "Truck Owner",
        status: o.country || "Active",
        facts: [
          { label: "City", value: o.city },
          { label: "State / Province", value: o.state },
          { label: "Postal / ZIP", value: o.zip },
          { label: "Country", value: o.country },
        ],
        details: [
          { label: "Owner Name", value: o.name },
          { label: "Address 1", value: o.address1 },
          { label: "Address 2", value: o.address2 },
          { label: "City / State", value: [o.city, o.state].filter(Boolean).join(", ") },
          { label: "ZIP / Country", value: [o.zip, o.country].filter(Boolean).join(", ") },
        ],
      })}
    />
  );
};

export default Owners;
