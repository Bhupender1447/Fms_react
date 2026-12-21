import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { BASE_URL } from "../../config";
import { GOOGLE_MAPS_API_KEY } from "../../mapConfig";
import FormPageShell, { FormSection } from "../../design-system/FormPageShell";
import { extractApiRecord, getApiErrorMessage, isApiSuccess } from "../../design-system/formConstants";

const UpdateLocation = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const addressSearchRef = useRef(null);

  const [formData, setFormData] = useState({
    name: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    country: "",
    zip: "",
    lat: "",
    lng: "",
    time_zone: "",
    status: "active",
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    axios
      .get(`${BASE_URL}api/updatelocations/${id}`, { withCredentials: true })
      .then((res) => {
        if (!active) return;
        const d = extractApiRecord(res.data);
        if (!d) {
          setLoadError("Location record not found.");
          return;
        }
        setFormData({
          name: d.name || "",
          address1: d.address1 || "",
          address2: d.address2 || "",
          city: d.city || "",
          state: d.state || "",
          country: d.country || "",
          zip: d.zip || "",
          lat: d.lat || "",
          lng: d.lng || d.long || "",
          time_zone: d.time_zone || "",
          status: d.status || "active",
        });
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, "Failed to load location details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (loading) return;
    const attachAutocomplete = () => {
      if (!addressSearchRef.current || !window.google?.maps?.places) return;
      const autocomplete = new window.google.maps.places.Autocomplete(addressSearchRef.current);
      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        if (!place) return;
        let zip = "";
        let state = "";
        let city = "";
        let country = "";
        (place.address_components || []).forEach((comp) => {
          if (comp.types.includes("postal_code")) zip = comp.long_name;
          if (comp.types.includes("administrative_area_level_1")) state = comp.short_name || comp.long_name;
          if (comp.types.includes("locality") || comp.types.includes("administrative_area_level_2")) {
            city = city || comp.long_name;
          }
          if (comp.types.includes("country")) country = comp.short_name || comp.long_name;
        });

        setFormData((prev) => ({
          ...prev,
          address1: place.formatted_address || prev.address1,
          city: city || prev.city,
          state: state || prev.state,
          country: country || prev.country,
          zip: zip || prev.zip,
          lat: place.geometry?.location ? String(place.geometry.location.lat()) : prev.lat,
          lng: place.geometry?.location ? String(place.geometry.location.lng()) : prev.lng,
        }));
      });
    };

    if (window.google?.maps?.places) {
      attachAutocomplete();
    } else if (GOOGLE_MAPS_API_KEY) {
      const existing = document.querySelector('script[data-google-places="1"]');
      if (existing) {
        existing.addEventListener("load", attachAutocomplete);
      } else {
        const script = document.createElement("script");
        script.dataset.googlePlaces = "1";
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&libraries=places`;
        script.async = true;
        script.onload = attachAutocomplete;
        document.body.appendChild(script);
      }
    }
  }, [loading]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resolveTimeZone = async (lat, lng) => {
    if (lat === "" || lng === "") return;
    try {
      const response = await axios.post(`${BASE_URL}api/mapsapi/timezone`, { lat, lng }, { withCredentials: true });
      const zone = response.data?.timeZone?.timeZoneId;
      if (zone) setFormData((prev) => ({ ...prev, time_zone: zone }));
    } catch {
      setErrorMessage("Time zone could not be detected. Enter an IANA time zone manually.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage("");

    if (!String(formData.name || "").trim()) {
      const msg = "Location Name is required.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await axios.post(
        `${BASE_URL}api/updatelocations/${id}`,
        { ...formData, long: formData.lng },
        { withCredentials: true, headers: { "Content-Type": "application/json" } }
      );

      if (isApiSuccess(res.data)) {
        toast.success(res.data?.message || "Location updated successfully.");
        navigate("/locations");
      } else {
        const msg = res.data?.message || "Unable to update location.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, "Error updating location.");
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormPageShell
      title="Edit Location"
      subtitle={formData.name || `#${id}`}
      breadcrumbParent="Locations"
      breadcrumbParentTo="/locations"
      breadcrumbCurrent="Edit Location"
      backTo="/locations"
      loading={loading}
      loadError={loadError}
      saving={isSubmitting}
      submitLabel="Update Location"
      savingLabel="Saving Changes..."
      errorMessage={errorMessage}
      onDismissError={() => setErrorMessage("")}
      onSubmit={handleSubmit}
    >
      <FormSection title="Address Lookup & Coordinates">
        <div className="col-md-12">
          <label className="form-label">Search Place / Address to Re-Geocode (Optional)</label>
          <input
            ref={addressSearchRef}
            type="text"
            className="form-control"
            placeholder="Start typing an address to update coordinates..."
          />
        </div>
        <div className="col-md-5">
          <label className="form-label">Location Name *</label>
          <input type="text" className="form-control" name="name" value={formData.name} onChange={handleChange} required />
        </div>
        <div className="col-md-5">
          <label className="form-label">Address Line 1</label>
          <input type="text" className="form-control" name="address1" value={formData.address1} onChange={handleChange} />
        </div>
        <div className="col-md-2">
          <label className="form-label">Status</label>
          <select className="form-control" name="status" value={formData.status} onChange={handleChange}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="col-md-6">
          <label className="form-label">Address Line 2</label>
          <input type="text" className="form-control" name="address2" value={formData.address2} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">City</label>
          <input type="text" className="form-control" name="city" value={formData.city} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">State / Province</label>
          <input type="text" className="form-control" name="state" value={formData.state} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Country</label>
          <input type="text" className="form-control" name="country" value={formData.country} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Postal / ZIP</label>
          <input type="text" className="form-control" name="zip" value={formData.zip} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Latitude</label>
          <input type="text" className="form-control" name="lat" value={formData.lat} onChange={handleChange} />
        </div>
        <div className="col-md-3">
          <label className="form-label">Longitude</label>
          <input type="text" className="form-control" name="lng" value={formData.lng} onChange={handleChange} />
        </div>
        <div className="col-md-6">
          <label className="form-label">Appointment Time Zone</label>
          <div className="input-group">
            <input type="text" className="form-control" name="time_zone" value={formData.time_zone} onChange={handleChange} placeholder="e.g. America/Toronto" list="ifm-update-timezones" />
            <span className="input-group-btn"><button type="button" className="btn btn-default" onClick={() => resolveTimeZone(formData.lat, formData.lng)}>Detect</button></span>
          </div>
          <datalist id="ifm-update-timezones">{["America/Toronto","America/Winnipeg","America/Edmonton","America/Vancouver","America/Halifax","America/St_Johns","America/New_York","America/Chicago","America/Denver","America/Los_Angeles","America/Phoenix"].map(zone => <option key={zone} value={zone}/>)}</datalist>
          <small className="help-block">Planner appointments use this saved IANA facility time zone.</small>
        </div>
      </FormSection>
    </FormPageShell>
  );
};

export default UpdateLocation;
