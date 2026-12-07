import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Vendors = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadVendors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchvendorsProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load vendors.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove vendor "${item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_vendors" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Vendor removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove vendor.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="vendors"
      eyebrow="IFM / Partners & Payables"
      title="Vendor Management"
      subtitle="Manage fuel, maintenance, and logistics service vendors."
      singularLabel="Vendor"
      pluralLabel="Vendors"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadVendors}
      addRoute="/vendors/create"
      addLabel="Add Vendor"
      editRoutePrefix="/vendors/update"
      onDelete={handleRemove}
      searchPlaceholder="Vendor name, currency, city, state..."
      primaryFilterLabel="Payment Method"
      getPrimaryFilterValue={(v) => v.payment_method || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(v) => v.country || ""}
      exportFileName="IFM_Vendors_Report"
      getCardConfig={(v) => ({
        eyebrow: `VENDOR ${v.id}`,
        title: v.name || `Vendor #${v.id}`,
        subtitle: v.address1 || "Service Vendor",
        status: v.currency || "Active",
        facts: [
          { label: "City / State", value: [v.city, v.state].filter(Boolean).join(", ") },
          { label: "Country", value: v.country },
          { label: "Currency", value: v.currency },
          { label: "Payment Method", value: v.payment_method },
        ],
      })}
    />
  );
};

export default Vendors;
