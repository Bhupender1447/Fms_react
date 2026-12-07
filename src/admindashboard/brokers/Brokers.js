import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Brokers = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBrokers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchbrokersProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load brokers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBrokers();
  }, [loadBrokers]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove broker "${item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_brokers" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Broker removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove broker.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="brokers"
      eyebrow="IFM / Customs & Dispatch"
      title="Customs Broker Management"
      subtitle="Manage customs brokers, ports of entry, and contact details."
      singularLabel="Broker"
      pluralLabel="Brokers"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadBrokers}
      addRoute="/brokers/create"
      addLabel="Add Broker"
      editRoutePrefix="/brokers/update"
      onDelete={handleRemove}
      searchPlaceholder="Broker name, port, company, phone..."
      primaryFilterLabel="Port of Entry"
      getPrimaryFilterValue={(b) => b.port || ""}
      secondaryFilterLabel="Company"
      getSecondaryFilterValue={(b) => b.company || ""}
      exportFileName="IFM_Brokers_Report"
      getCardConfig={(b) => ({
        eyebrow: `BROKER ${b.id}`,
        title: b.name || `Broker #${b.id}`,
        subtitle: b.phone || b.company || "Customs Broker",
        status: b.port || "Active",
        facts: [
          { label: "Port", value: b.port },
          { label: "Phone / Ext", value: [b.phone, b.ext].filter(Boolean).join(" ext ") },
          { label: "Fax", value: b.fax },
          { label: "Company", value: b.company },
        ],
      })}
    />
  );
};

export default Brokers;
