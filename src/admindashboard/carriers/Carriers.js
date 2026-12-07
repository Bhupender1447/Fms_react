import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import EntityManagementWorkspace from "../../design-system/EntityManagementWorkspace";
import CarriersEmailpopup from "./CarriersEmailpopup";

const Carriers = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCarrier, setSelectedCarrier] = useState(null);

  const loadCarriers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}api/fetchcarriersProductData`, { withCredentials: true });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Could not load carriers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCarriers();
  }, [loadCarriers]);

  const handleRemove = async (item) => {
    if (!window.confirm(`Remove carrier "${item.name || item.company || item.id}"?`)) return;
    try {
      await axios.post(
        `${BASE_URL}api/remove`,
        new URLSearchParams({ id: item.id, type: "fms_carriers" }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, withCredentials: true }
      );
      setItems((prev) => prev.filter((r) => String(r.id) !== String(item.id)));
      toast.success("Carrier removed.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove carrier.");
    }
  };

  return (
    <>
      <EntityManagementWorkspace
        entityKey="carriers"
        eyebrow="IFM / Fleet & Partners"
        title="Carrier Management"
        subtitle="Manage partner carriers, MC/USDOT/CVOR credentials, agreements, and risk profiles."
        singularLabel="Carrier"
        pluralLabel="Carriers"
        items={items}
        loading={loading}
        error={error}
        onRefresh={loadCarriers}
        addRoute="/carriers/create"
        addLabel="Add Carrier"
        editRoutePrefix="/carriers/update"
        onDelete={handleRemove}
        secondaryLinks={[
          { label: "Carriers Upload", to: "/carriers/updateupload" },
          { label: "Autosuspend Rules", to: "/carriers/autosuspend" },
        ]}
        searchPlaceholder="Carrier name, MC#, USDOT#, CVOR, state..."
        primaryFilterLabel="Risk Rating"
        getPrimaryFilterValue={(c) => c.risk_rating || c.status || "Active"}
        secondaryFilterLabel="Country"
        getSecondaryFilterValue={(c) => c.country || ""}
        exportFileName="IFM_Carriers_Report"
        exportColumns={[
          { header: "ID", key: "id", accessor: (r) => r.id },
          { header: "Name", key: "name", accessor: (r) => r.name },
          { header: "Company", key: "company", accessor: (r) => r.company },
          { header: "MC #", key: "mcno", accessor: (r) => r.mcno },
          { header: "USDOT #", key: "usdot", accessor: (r) => r.usdot || r.dotno },
          { header: "State", key: "state", accessor: (r) => r.state },
          { header: "Country", key: "country", accessor: (r) => r.country },
          { header: "Risk", key: "risk_rating", accessor: (r) => r.risk_rating },
        ]}
        renderCustomActions={(c) => (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => setSelectedCarrier(c)}
          >
            Send Agreement
          </button>
        )}
        getCardConfig={(c) => ({
          eyebrow: `CARRIER ${c.id}${c.mcno ? ` / MC ${c.mcno}` : ""}`,
          title: c.name || c.legal || `Carrier #${c.id}`,
          subtitle: c.phone || c.email || c.company || "Partner Carrier",
          status: c.risk_rating ? `${c.risk_rating} Risk` : c.status || "Active",
          facts: [
            { label: "Company", value: c.company || c.legal },
            { label: "MC / USDOT", value: [c.mcno, c.usdot && c.usdot !== "na" ? c.usdot : c.dotno].filter(Boolean).join(" / ") || "—" },
            { label: "Region / Yard", value: [c.region, c.yard].filter(Boolean).join(" · ") || "—" },
            { label: "State / Country", value: [c.state, c.country].filter(Boolean).join(", ") || "—" },
            { label: "Compliance Score", value: c.compliance_score ? `${c.compliance_score}%` : "—" },
          ],
          footerNote: Number(c.signed) === 1 ? "Carrier agreement signed" : "Agreement pending signature",
          details: [
            { label: "Carrier Name", value: c.name },
            { label: "Legal / Company", value: [c.legal, c.company].filter(Boolean).join(" / ") },
            { label: "Email / Phone", value: [c.email, c.phone].filter(Boolean).join(" · ") },
            { label: "Address", value: [c.address1, c.city, c.state, c.zip, c.country].filter(Boolean).join(", ") },
            { label: "MC # / DOT # / CVOR", value: [c.mcno, c.dotno || c.usdot, c.cvorno].filter(Boolean).join(" / ") },
            { label: "Payment Method / Currency", value: [c.payment_method, c.currency].filter(Boolean).join(" · ") },
            { label: "Region / Yard", value: [c.region, c.yard].filter(Boolean).join(" / ") },
            { label: "Operating Status", value: c.operating_status },
            { label: "Risk / Score", value: `${c.risk_rating || "Low"} (${c.compliance_score || 0}%)` },
          ],
        })}
      />
      {selectedCarrier && (
        <CarriersEmailpopup
          pdfLink={`${BASE_URL}pdf/agreement.php?id=${selectedCarrier.id}`}
          carrierId={selectedCarrier.id}
          onClose={() => setSelectedCarrier(null)}
        />
      )}
    </>
  );
};

export default Carriers;
