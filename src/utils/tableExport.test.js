import { exportTableToPdf, exportTableToExcel } from "./tableExport";
import { jsPDF } from "jspdf";
import { applyBrandedWatermarkAndFooter, renderBrandedPdfHeader } from "./pdfBranding";

describe("tableExport & branding utilities", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    jest.restoreAllMocks();
  });

  test("extracts non-action headers/rows from DOM table and generates branded PDF without error", async () => {
    document.body.innerHTML = `
      <table id="manageTable">
        <thead>
          <tr><th>Name</th><th>Remarks</th><th>Action</th></tr>
        </thead>
        <tbody>
          <tr><td>Fuel Charge</td><td>Standard</td><td>Edit Delete</td></tr>
          <tr><td>Detention</td><td>Hourly</td><td>Edit Delete</td></tr>
        </tbody>
      </table>
    `;

    await expect(
      exportTableToPdf({ title: "Extra Charges", filename: "extra_charges" })
    ).resolves.toBeUndefined();

    await expect(
      exportTableToExcel({ title: "Extra Charges", filename: "extra_charges" })
    ).resolves.toBeUndefined();
  });

  test("renders Powered by Isovia Inc. footer and header into jsPDF output", () => {
    const doc = new jsPDF();
    const textSpy = jest.spyOn(doc, "text");
    renderBrandedPdfHeader(doc, { companyName: "Test Logistics Inc." }, { title: "Invoice Report" });
    applyBrandedWatermarkAndFooter(doc, {});
    expect(textSpy).toHaveBeenCalledWith(
      "Powered by Isovia Inc.",
      expect.any(Number),
      expect.any(Number),
      expect.objectContaining({ align: "center" })
    );
  });
});
