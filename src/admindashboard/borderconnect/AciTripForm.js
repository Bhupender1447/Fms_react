import React from "react";
import CustomsPageHeader from "./CustomsPageHeader";
import ManifestEditorTools from "./ManifestEditorTools";
import { useManifestEditor } from "./useCustomsWorkspace";
import CustomsSubmissionNotice from "./CustomsSubmissionNotice";

const DEFAULT_FIELDS = Object.freeze({
    tripNumber: "",
    caPortOfEntry: "",
    estimatedArrivalDateTime: "",
    truckNumber: "",
    truckType: "TR",
    truckVin: "",
    truckPlate: "",
    truckPlateProvince: "",
    trailerNumber: "",
    trailerPlate: "",
    trailerPlateProvince: "",
    driverNumber: "",
    driverFirstName: "",
    driverLastName: "",
    driverGender: "",
    driverDob: "",
    driverCitizenship: "",
    driverFast: "",
    shipmentControlNumber: "",
    shipperName: "",
    shipperAddress: "",
    shipperCity: "",
    shipperState: "",
    shipperPostal: "",
    consigneeName: "",
    consigneeAddress: "",
    consigneeCity: "",
    consigneeState: "",
    consigneePostal: "",
    commodityDescription: "",
    commodityQuantity: "",
    commodityUnit: "BOX",
    commodityWeight: "",
    commodityWeightUnit: "KGS", // ACI के लिए KGS
  });

const AciTripForm = () => {
  const editor = useManifestEditor("ACI", DEFAULT_FIELDS);
  const { formData, setFormData } = editor;

  const handleChange = (e) => {
    let { name, value } = e.target;

    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <div className="content-wrapper" style={{ minHeight: 440 }}>
      <CustomsPageHeader portal title="BorderConnect ACI">Shipments entering Canada.</CustomsPageHeader>
      <ManifestEditorTools editor={editor} />
      <CustomsSubmissionNotice />
      <form onSubmit={handleSubmit} aria-label="Manual ACI form (live sending unavailable)">
        <fieldset>
          <legend>Manual ACI details</legend>
        {/* Trip Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-primary text-white">Trip Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-tripNumber">Trip Number</label>
              <input
                className="form-control"
                name="tripNumber"
                onChange={handleChange}
               value={formData.tripNumber || ""}  id="customs-aci-tripNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-caPortOfEntry">CA Port of Entry</label>
              <input
                className="form-control"
                name="caPortOfEntry"
                onChange={handleChange}
               value={formData.caPortOfEntry || ""}  id="customs-aci-caPortOfEntry" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-estimatedArrivalDateTime">Estimated Arrival</label>
              <input
                type="datetime-local"
                className="form-control"
                name="estimatedArrivalDateTime"
                onChange={handleChange}
               value={formData.estimatedArrivalDateTime || ""}  id="customs-aci-estimatedArrivalDateTime" />
            </div>
          </div>
        </div>

        {/* Truck Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-success text-white">Truck Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-truckNumber">Truck Number</label>
              <input
                className="form-control"
                name="truckNumber"
                onChange={handleChange}
               value={formData.truckNumber || ""}  id="customs-aci-truckNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-truckVin">Truck VIN</label>
              <input
                className="form-control"
                name="truckVin"
                onChange={handleChange}
               value={formData.truckVin || ""}  id="customs-aci-truckVin" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-truckPlate">Truck Plate</label>
              <input
                className="form-control"
                name="truckPlate"
                onChange={handleChange}
               value={formData.truckPlate || ""}  id="customs-aci-truckPlate" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-truckPlateProvince">Truck Plate Province</label>
              <input
                className="form-control"
                name="truckPlateProvince"
                onChange={handleChange}
               value={formData.truckPlateProvince || ""}  id="customs-aci-truckPlateProvince" />
            </div>
          </div>
        </div>

        {/* Trailer Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-info text-white">Trailer Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-trailerNumber">Trailer Number</label>
              <input
                className="form-control"
                name="trailerNumber"
                onChange={handleChange}
               value={formData.trailerNumber || ""}  id="customs-aci-trailerNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-trailerPlate">Trailer Plate</label>
              <input
                className="form-control"
                name="trailerPlate"
                onChange={handleChange}
               value={formData.trailerPlate || ""}  id="customs-aci-trailerPlate" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-trailerPlateProvince">Trailer Plate Province</label>
              <input
                className="form-control"
                name="trailerPlateProvince"
                onChange={handleChange}
               value={formData.trailerPlateProvince || ""}  id="customs-aci-trailerPlateProvince" />
            </div>
          </div>
        </div>

        {/* Driver Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-warning">Driver Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverNumber">Driver Number</label>
              <input
                className="form-control"
                name="driverNumber"
                onChange={handleChange}
               value={formData.driverNumber || ""}  id="customs-aci-driverNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverFirstName">First Name</label>
              <input
                className="form-control"
                name="driverFirstName"
                onChange={handleChange}
               value={formData.driverFirstName || ""}  id="customs-aci-driverFirstName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverLastName">Last Name</label>
              <input
                className="form-control"
                name="driverLastName"
                onChange={handleChange}
               value={formData.driverLastName || ""}  id="customs-aci-driverLastName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverDob">Date of Birth</label>
              <input
                type="date"
                className="form-control"
                name="driverDob"
                onChange={handleChange}
               value={formData.driverDob || ""}  id="customs-aci-driverDob" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverCitizenship">Citizenship</label>
              <input className="form-control" name="driverCitizenship" maxLength={2} placeholder="Country code from original documents" onChange={handleChange} value={formData.driverCitizenship || ''} id="customs-aci-driverCitizenship" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-driverFast">FAST Card</label>
              <input
                className="form-control"
                name="driverFast"
                onChange={handleChange}
               value={formData.driverFast || ""}  id="customs-aci-driverFast" />
            </div>
          </div>
        </div>

        {/* Shipment Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-secondary text-white">
            Shipment Info
          </div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipmentControlNumber">Shipment Control Number</label>
              <input
                className="form-control"
                name="shipmentControlNumber"
                onChange={handleChange}
               value={formData.shipmentControlNumber || ""}  id="customs-aci-shipmentControlNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipperName">Shipper Name</label>
              <input
                className="form-control"
                name="shipperName"
                onChange={handleChange}
               value={formData.shipperName || ""}  id="customs-aci-shipperName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipperAddress">Shipper Address</label>
              <input
                className="form-control"
                name="shipperAddress"
                onChange={handleChange}
               value={formData.shipperAddress || ""}  id="customs-aci-shipperAddress" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipperCity">Shipper City</label>
              <input
                className="form-control"
                name="shipperCity"
                onChange={handleChange}
               value={formData.shipperCity || ""}  id="customs-aci-shipperCity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipperState">Shipper Province</label>
              <input
                className="form-control"
                name="shipperState"
                onChange={handleChange}
               value={formData.shipperState || ""}  id="customs-aci-shipperState" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-shipperPostal">Shipper Postal</label>
              <input
                className="form-control"
                name="shipperPostal"
                onChange={handleChange}
               value={formData.shipperPostal || ""}  id="customs-aci-shipperPostal" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-consigneeName">Consignee Name</label>
              <input
                className="form-control"
                name="consigneeName"
                onChange={handleChange}
               value={formData.consigneeName || ""}  id="customs-aci-consigneeName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-consigneeAddress">Consignee Address</label>
              <input
                className="form-control"
                name="consigneeAddress"
                onChange={handleChange}
               value={formData.consigneeAddress || ""}  id="customs-aci-consigneeAddress" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-consigneeCity">Consignee City</label>
              <input
                className="form-control"
                name="consigneeCity"
                onChange={handleChange}
               value={formData.consigneeCity || ""}  id="customs-aci-consigneeCity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-consigneeState">Consignee Province</label>
              <input
                className="form-control"
                name="consigneeState"
                onChange={handleChange}
               value={formData.consigneeState || ""}  id="customs-aci-consigneeState" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-consigneePostal">Consignee Postal</label>
              <input
                className="form-control"
                name="consigneePostal"
                onChange={handleChange}
               value={formData.consigneePostal || ""}  id="customs-aci-consigneePostal" />
            </div>
          </div>
        </div>

        {/* Commodity Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-dark text-white">Commodity Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-commodityDescription">Description</label>
              <input
                className="form-control"
                name="commodityDescription"
                onChange={handleChange}
               value={formData.commodityDescription || ""}  id="customs-aci-commodityDescription" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-commodityQuantity">Quantity</label>
              <input
                type="number"
                className="form-control"
                name="commodityQuantity"
                onChange={handleChange}
               value={formData.commodityQuantity || ""}  id="customs-aci-commodityQuantity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-commodityUnit">Unit</label>
              <input
                className="form-control"
                name="commodityUnit"
                onChange={handleChange}
               value={formData.commodityUnit || ""}  id="customs-aci-commodityUnit" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-commodityWeight">Weight</label>
              <input
                type="number"
                className="form-control"
                name="commodityWeight"
                onChange={handleChange}
               value={formData.commodityWeight || ""}  id="customs-aci-commodityWeight" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-aci-commodityWeightUnit">Weight Unit</label>
              <input
                className="form-control"
                name="commodityWeightUnit"
                onChange={handleChange}
               value={formData.commodityWeightUnit || ""}  id="customs-aci-commodityWeightUnit" />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="text-center">
          <button type="submit" disabled className="btn btn-lg btn-primary px-5" title="Live sending requires the approved account-scoped review and submission workflow.">
            Submission unavailable
          </button>
        </div>
        </fieldset>
      </form>
    </div>
  );
};

export default AciTripForm;
