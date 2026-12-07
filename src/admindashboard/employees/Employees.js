import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Employees = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchEmployeeData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove employee "${item.fname || ""} ${item.lname || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_employee" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Employee removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove employee.");
    }
  };

  return (
    <EntityManagementWorkspace
      entityKey="employees"
      eyebrow="IFM / People & Operations"
      title="Employee Management"
      subtitle="Manage office, dispatch, and administrative staff profiles."
      singularLabel="Employee"
      pluralLabel="Employees"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadEmployees}
      addRoute="/employees/create"
      addLabel="Add Employee"
      editRoutePrefix="/employees/update"
      onDelete={handleRemove}
      searchPlaceholder="Employee name, email, phone, city..."
      primaryFilterLabel="State / Province"
      getPrimaryFilterValue={(e) => e.state || ""}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(e) => e.country || ""}
      exportFileName="IFM_Employees_Report"
      getCardConfig={(e) => ({
        eyebrow: `EMPLOYEE ${e.id}`,
        title: [e.fname, e.lname].filter(Boolean).join(" ") || `Employee #${e.id}`,
        subtitle: e.email || e.phone || "Staff Member",
        image: e.image,
        status: e.country || "Active",
        facts: [
          { label: "Phone", value: e.phone },
          { label: "Email", value: e.email },
          { label: "City / State", value: [e.city, e.state].filter(Boolean).join(", ") },
          { label: "DOB", value: e.dob },
        ],
      })}
    />
  );
};

export default Employees;
