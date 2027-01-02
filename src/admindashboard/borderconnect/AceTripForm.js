import React from "react";
import CustomsPageHeader from "./CustomsPageHeader";
import ManifestEditorTools from "./ManifestEditorTools";
import { useManifestEditor } from "./useCustomsWorkspace";
import CustomsSubmissionNotice from "./CustomsSubmissionNotice";

const DEFAULT_FIELDS = Object.freeze({
    tripNumber: "",
    usPortOfArrival: "",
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
    commodityWeightUnit: "L",
  });

const AceTripForm = () => {
  const editor = useManifestEditor("ACE", DEFAULT_FIELDS);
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
      <CustomsPageHeader portal title="BorderConnect ACE">Shipments entering the United States.</CustomsPageHeader>
      <ManifestEditorTools editor={editor} />
      <CustomsSubmissionNotice />
      <form onSubmit={handleSubmit} aria-label="Manual ACE form (live sending unavailable)">
        <fieldset>
          <legend>Manual ACE details</legend>

        {/* Trip Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-primary text-white">Trip Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-tripNumber">Trip Number</label>
              <input className="form-control" name="tripNumber" onChange={handleChange}  value={formData.tripNumber || ""}  id="customs-ace-tripNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-usPortOfArrival">US Port of Arrival</label>
              <input className="form-control" name="usPortOfArrival" onChange={handleChange}  value={formData.usPortOfArrival || ""}  id="customs-ace-usPortOfArrival" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-estimatedArrivalDateTime">Estimated Arrival</label>
              <input type="datetime-local" className="form-control" name="estimatedArrivalDateTime" onChange={handleChange}  value={formData.estimatedArrivalDateTime || ""}  id="customs-ace-estimatedArrivalDateTime" />
            </div>
          </div>
        </div>

        {/* Truck Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-success text-white">Truck Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-truckNumber">Truck Number</label>
              <input className="form-control" name="truckNumber" onChange={handleChange}  value={formData.truckNumber || ""}  id="customs-ace-truckNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-truckVin">Truck VIN</label>
              <input className="form-control" name="truckVin" onChange={handleChange}  value={formData.truckVin || ""}  id="customs-ace-truckVin" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-truckPlate">Truck Plate</label>
              <input className="form-control" name="truckPlate" onChange={handleChange}  value={formData.truckPlate || ""}  id="customs-ace-truckPlate" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-truckPlateProvince">Truck Plate Province</label>
              <input className="form-control" name="truckPlateProvince" onChange={handleChange}  value={formData.truckPlateProvince || ""}  id="customs-ace-truckPlateProvince" />
            </div>
          </div>
        </div>

        {/* Trailer Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-info text-white">Trailer Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-trailerNumber">Trailer Number</label>
              <input className="form-control" name="trailerNumber" onChange={handleChange}  value={formData.trailerNumber || ""}  id="customs-ace-trailerNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-trailerPlate">Trailer Plate</label>
              <input className="form-control" name="trailerPlate" onChange={handleChange}  value={formData.trailerPlate || ""}  id="customs-ace-trailerPlate" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-trailerPlateProvince">Trailer Plate Province</label>
              <input className="form-control" name="trailerPlateProvince" onChange={handleChange}  value={formData.trailerPlateProvince || ""}  id="customs-ace-trailerPlateProvince" />
            </div>
          </div>
        </div>

        {/* Driver Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-warning">Driver Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverNumber">Driver Number</label>
              <input className="form-control" name="driverNumber" onChange={handleChange}  value={formData.driverNumber || ""}  id="customs-ace-driverNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverFirstName">First Name</label>
              <input className="form-control" name="driverFirstName" onChange={handleChange}  value={formData.driverFirstName || ""}  id="customs-ace-driverFirstName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverLastName">Last Name</label>
              <input className="form-control" name="driverLastName" onChange={handleChange}  value={formData.driverLastName || ""}  id="customs-ace-driverLastName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverDob">Date of Birth</label>
              <input type="date" className="form-control" name="driverDob" onChange={handleChange}  value={formData.driverDob || ""}  id="customs-ace-driverDob" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverCitizenship">Citizenship</label>
              <input className="form-control" name="driverCitizenship" maxLength={2} placeholder="Country code from original documents" onChange={handleChange} value={formData.driverCitizenship || ''} id="customs-ace-driverCitizenship" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-driverFast">FAST Card</label>
              <input className="form-control" name="driverFast" onChange={handleChange}  value={formData.driverFast || ""}  id="customs-ace-driverFast" />
            </div>
          </div>
        </div>

        {/* Shipment Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-secondary text-white">Shipment Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipmentControlNumber">Shipment Control Number</label>
              <input className="form-control" name="shipmentControlNumber" onChange={handleChange}  value={formData.shipmentControlNumber || ""}  id="customs-ace-shipmentControlNumber" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipperName">Shipper Name</label>
              <input className="form-control" name="shipperName" onChange={handleChange}  value={formData.shipperName || ""}  id="customs-ace-shipperName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipperAddress">Shipper Address</label>
              <input className="form-control" name="shipperAddress" onChange={handleChange}  value={formData.shipperAddress || ""}  id="customs-ace-shipperAddress" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipperCity">Shipper City</label>
              <input className="form-control" name="shipperCity" onChange={handleChange}  value={formData.shipperCity || ""}  id="customs-ace-shipperCity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipperState">Shipper State</label>
              <input className="form-control" name="shipperState" onChange={handleChange}  value={formData.shipperState || ""}  id="customs-ace-shipperState" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-shipperPostal">Shipper Postal</label>
              <input className="form-control" name="shipperPostal" onChange={handleChange}  value={formData.shipperPostal || ""}  id="customs-ace-shipperPostal" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-consigneeName">Consignee Name</label>
              <input className="form-control" name="consigneeName" onChange={handleChange}  value={formData.consigneeName || ""}  id="customs-ace-consigneeName" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-consigneeAddress">Consignee Address</label>
              <input className="form-control" name="consigneeAddress" onChange={handleChange}  value={formData.consigneeAddress || ""}  id="customs-ace-consigneeAddress" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-consigneeCity">Consignee City</label>
              <input className="form-control" name="consigneeCity" onChange={handleChange}  value={formData.consigneeCity || ""}  id="customs-ace-consigneeCity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-consigneeState">Consignee State</label>
              <input className="form-control" name="consigneeState" onChange={handleChange}  value={formData.consigneeState || ""}  id="customs-ace-consigneeState" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-consigneePostal">Consignee Postal</label>
              <input className="form-control" name="consigneePostal" onChange={handleChange}  value={formData.consigneePostal || ""}  id="customs-ace-consigneePostal" />
            </div>
          </div>
        </div>

        {/* Commodity Info */}
        <div className="card mb-3 shadow-sm">
          <div className="card-header bg-dark text-white">Commodity Info</div>
          <div className="card-body row g-3">
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-commodityDescription">Description</label>
              <input className="form-control" name="commodityDescription" onChange={handleChange}  value={formData.commodityDescription || ""}  id="customs-ace-commodityDescription" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-commodityQuantity">Quantity</label>
              <input type="number" className="form-control" name="commodityQuantity" onChange={handleChange}  value={formData.commodityQuantity || ""}  id="customs-ace-commodityQuantity" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-commodityUnit">Unit</label>
              <input className="form-control" name="commodityUnit" onChange={handleChange}  value={formData.commodityUnit || ""}  id="customs-ace-commodityUnit" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-commodityWeight">Weight</label>
              <input type="number" className="form-control" name="commodityWeight" onChange={handleChange}  value={formData.commodityWeight || ""}  id="customs-ace-commodityWeight" />
            </div>
            <div className="col-md-6">
              <label className="form-label" htmlFor="customs-ace-commodityWeightUnit">Weight Unit</label>
              <input className="form-control" name="commodityWeightUnit" onChange={handleChange}  value={formData.commodityWeightUnit || ""}  id="customs-ace-commodityWeightUnit" />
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

export default AceTripForm;
