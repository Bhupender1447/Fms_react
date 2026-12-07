import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Customers = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchcustomersProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove customer "${item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_customers" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Customer removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove customer.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="customers"
      eyebrow="IFM / Partners & Shippers"
      title="Customer Management"
      subtitle="Manage shipper & consignee accounts, billing addresses, regions, and contacts."
      singularLabel="Customer"
      pluralLabel="Customers"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadCustomers}
      addRoute="/customers/create"
      addLabel="Add Customer"
      editRoutePrefix="/customers/update"
      onDelete={handleRemove}
      searchPlaceholder="Customer name, city, region, state..."
      primaryFilterLabel="Region"
      getPrimaryFilterValue={(c) => c.region || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(c) => c.country || ""}
      exportFileName="IFM_Customers_Report"
      getCardConfig={(c) => ({
        eyebrow: `CUSTOMER ${c.id}`,
        title: c.legal || c.name || `Customer #${c.id}`,
        subtitle: c.email || c.phone || c.address1 || "Customer Account",
        status: c.region || c.country || "Active",
        facts: [
          { label: "Address", value: c.address1 },
          { label: "City / State", value: [c.city, c.state].filter(Boolean).join(", ") },
          { label: "Postal / ZIP", value: c.zip },
          { label: "Country", value: c.country },
        ],
        details: [
          { label: "Name", value: c.name },
          { label: "Legal Name", value: c.legal },
          { label: "Email / Phone", value: [c.email, c.phone].filter(Boolean).join(" · ") },
          { label: "Address", value: [c.address1, c.city, c.state, c.zip, c.country].filter(Boolean).join(", ") },
          { label: "Region", value: c.region },
        ],
      })}
    />
  );
};

export default Customers;
