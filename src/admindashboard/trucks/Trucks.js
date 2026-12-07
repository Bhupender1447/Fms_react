import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";

const Trucks = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTrucks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchtruckProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load trucks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrucks();
  }, [loadTrucks]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove truck "${item.truckunitnumber || item.name || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_trucks" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Truck removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove truck.");
    }
  };

  const compliantCount = items.filter((t) => String(t.compliance_status || "").toLowerCase() === "compliant").length;
  const elderCount = items.filter((t) => Boolean(t.samsara_vehicle_id)).length;

  return (
    <EntityManagementWorkspace
      entityKey="trucks"
      eyebrow="IFM / Fleet & Partners"
      title="Truck Management"
      subtitle="Manage power units, plates, VINs, ELD odometer links, and compliance expiries."
      singularLabel="Truck"
      pluralLabel="Trucks"
      items={items}
      loading={loading}
      error={error}
      onRefresh={loadTrucks}
      addRoute="/trucks/create"
      addLabel="Add Truck"
      editRoutePrefix="/trucks/update"
      onDelete={handleRemove}
      secondaryLinks={[
        { label: "Bulk Upload", to: "/truckbulk" },
        { label: "Compliance", to: "/truckcompliancechecklist" },
        { label: "Truck Faults", to: "/truckfaults" },
      ]}
      summaryStats={[
        ["Total Trucks", loading ? "Loading..." : String(items.length), "Power units registered"],
        ["Compliant Units", loading ? "—" : String(compliantCount), "Marked compliant"],
        ["Samsara / ELD Linked", loading ? "—" : String(elderCount), "Connected vehicle IDs"],
      ]}
      searchPlaceholder="Unit #, truck name, plate, VIN, make..."
      primaryFilterLabel="Compliance"
      getPrimaryFilterValue={(t) => t.compliance_status || "compliant"}
      secondaryFilterLabel="Country"
      getSecondaryFilterValue={(t) => t.country || ""}
      exportFileName="IFM_Trucks_Report"
      exportColumns={[
        { header: "ID", key: "id", accessor: (r) => r.id },
        { header: "Unit #", key: "truckunitnumber", accessor: (r) => r.truckunitnumber || r.unitno || r.name },
        { header: "Name", key: "name", accessor: (r) => r.name },
        { header: "Plate", key: "plateno", accessor: (r) => r.plateno },
        { header: "Make/Model", key: "make", accessor: (r) => `${r.make || ""} ${r.model || ""}`.trim() },
        { header: "Year", key: "year", accessor: (r) => r.year },
        { header: "State", key: "state", accessor: (r) => r.state },
        { header: "Country", key: "country", accessor: (r) => r.country },
      ]}
      getCardConfig={(t) => {
        const unitLabel = t.truckunitnumber || t.unitno || t.name || `Truck ${t.id}`;
        return {
          eyebrow: `TRUCK ${t.id}${t.unitno ? ` / UNIT ${t.unitno}` : ""}`,
          title: unitLabel,
          subtitle: t.vin ? `VIN: ${t.vin}` : t.company || "Fleet Power Unit",
          image: t.image,
          status: t.compliance_status || (String(t.active) === "0" ? "Inactive" : "Active"),
          facts: [
            { label: "Plate #", value: t.plateno },
            { label: "Make / Model", value: `${t.make || ""} ${t.model || ""}`.trim() || "—" },
            { label: "Year / Fuel", value: [t.year, t.fueltype].filter(Boolean).join(" · ") || "—" },
            { label: "State / Country", value: [t.state, t.country].filter(Boolean).join(", ") || "—" },
            { label: "Odometer", value: t.odometer ? `${t.odometer}` : "—" },
          ],
          footerNote: t.ifta === "yes" || t.ifta === "1" ? "IFTA registered unit" : `Fleet: ${t.fleet || "Main Fleet"}`,
          details: [
            { label: "Truck Name", value: t.name },
            { label: "Unit Number", value: t.truckunitnumber || t.unitno },
            { label: "Plate Number", value: t.plateno },
            { label: "VIN", value: t.vin },
            { label: "Make / Model / Year", value: [t.make, t.model, t.year].filter(Boolean).join(" ") },
            { label: "Company / Owner", value: [t.company, t.owner].filter(Boolean).join(" / ") },
            { label: "State / Country", value: [t.state, t.country].filter(Boolean).join(", ") },
            { label: "Odometer / Last ELD Sync", value: [t.odometer, t.last_eld_sync].filter(Boolean).join(" · ") },
            { label: "Safety Expiry", value: t.safety_expiry },
            { label: "Registration Expiry", value: t.registration_expiry },
            { label: "Insurance Expiry", value: t.insurance_expiry },
            { label: "IFTA Expiry", value: t.ifta_expiry },
          ],
        };
      }}
    />
  );
};

export default Trucks;
