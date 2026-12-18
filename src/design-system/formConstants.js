export const NORTH_AMERICA_COUNTRIES = [
  { value: "Canada", label: "Canada" },
  { value: "USA", label: "United States" },
  { value: "Mexico", label: "Mexico" },
];

export const COUNTRY_CODES = [
  { value: "CA", label: "Canada (CA)" },
  { value: "US", label: "United States (US)" },
  { value: "MX", label: "Mexico (MX)" },
];

export const NA_STATES_PROVINCES = [
  // Canada
  { value: "AB", label: "Alberta (AB)", country: "CA" },
  { value: "BC", label: "British Columbia (BC)", country: "CA" },
  { value: "MB", label: "Manitoba (MB)", country: "CA" },
  { value: "NB", label: "New Brunswick (NB)", country: "CA" },
  { value: "NL", label: "Newfoundland and Labrador (NL)", country: "CA" },
  { value: "NT", label: "Northwest Territories (NT)", country: "CA" },
  { value: "NS", label: "Nova Scotia (NS)", country: "CA" },
  { value: "NU", label: "Nunavut (NU)", country: "CA" },
  { value: "ON", label: "Ontario (ON)", country: "CA" },
  { value: "PE", label: "Prince Edward Island (PE)", country: "CA" },
  { value: "QC", label: "Quebec (QC)", country: "CA" },
  { value: "SK", label: "Saskatchewan (SK)", country: "CA" },
  { value: "YT", label: "Yukon (YT)", country: "CA" },
  // United States
  { value: "AL", label: "Alabama (AL)", country: "US" },
  { value: "AK", label: "Alaska (AK)", country: "US" },
  { value: "AZ", label: "Arizona (AZ)", country: "US" },
  { value: "AR", label: "Arkansas (AR)", country: "US" },
  { value: "CA", label: "California (CA)", country: "US" },
  { value: "CO", label: "Colorado (CO)", country: "US" },
  { value: "CT", label: "Connecticut (CT)", country: "US" },
  { value: "DE", label: "Delaware (DE)", country: "US" },
  { value: "DC", label: "District of Columbia (DC)", country: "US" },
  { value: "FL", label: "Florida (FL)", country: "US" },
  { value: "GA", label: "Georgia (GA)", country: "US" },
  { value: "ID", label: "Idaho (ID)", country: "US" },
  { value: "IL", label: "Illinois (IL)", country: "US" },
  { value: "IN", label: "Indiana (IN)", country: "US" },
  { value: "IA", label: "Iowa (IA)", country: "US" },
  { value: "KS", label: "Kansas (KS)", country: "US" },
  { value: "KY", label: "Kentucky (KY)", country: "US" },
  { value: "LA", label: "Louisiana (LA)", country: "US" },
  { value: "ME", label: "Maine (ME)", country: "US" },
  { value: "MD", label: "Maryland (MD)", country: "US" },
  { value: "MA", label: "Massachusetts (MA)", country: "US" },
  { value: "MI", label: "Michigan (MI)", country: "US" },
  { value: "MN", label: "Minnesota (MN)", country: "US" },
  { value: "MS", label: "Mississippi (MS)", country: "US" },
  { value: "MO", label: "Missouri (MO)", country: "US" },
  { value: "MT", label: "Montana (MT)", country: "US" },
  { value: "NE", label: "Nebraska (NE)", country: "US" },
  { value: "NV", label: "Nevada (NV)", country: "US" },
  { value: "NH", label: "New Hampshire (NH)", country: "US" },
  { value: "NJ", label: "New Jersey (NJ)", country: "US" },
  { value: "NM", label: "New Mexico (NM)", country: "US" },
  { value: "NY", label: "New York (NY)", country: "US" },
  { value: "NC", label: "North Carolina (NC)", country: "US" },
  { value: "ND", label: "North Dakota (ND)", country: "US" },
  { value: "OH", label: "Ohio (OH)", country: "US" },
  { value: "OK", label: "Oklahoma (OK)", country: "US" },
  { value: "OR", label: "Oregon (OR)", country: "US" },
  { value: "PA", label: "Pennsylvania (PA)", country: "US" },
  { value: "RI", label: "Rhode Island (RI)", country: "US" },
  { value: "SC", label: "South Carolina (SC)", country: "US" },
  { value: "SD", label: "South Dakota (SD)", country: "US" },
  { value: "TN", label: "Tennessee (TN)", country: "US" },
  { value: "TX", label: "Texas (TX)", country: "US" },
  { value: "UT", label: "Utah (UT)", country: "US" },
  { value: "VT", label: "Vermont (VT)", country: "US" },
  { value: "VA", label: "Virginia (VA)", country: "US" },
  { value: "WA", label: "Washington (WA)", country: "US" },
  { value: "WV", label: "West Virginia (WV)", country: "US" },
  { value: "WI", label: "Wisconsin (WI)", country: "US" },
  { value: "WY", label: "Wyoming (WY)", country: "US" },
];

export const FUEL_TYPES = ["Diesel", "Gasoline", "CNG", "LNG", "Electric", "Hybrid"];

export const PAYMENT_METHODS = ["Direct Deposit", "EFT", "ACH", "Cheque", "Wire Transfer", "Credit Card"];

export const CURRENCIES = ["CAD", "USD"];

export const DRIVER_PAY_TYPES = [
  { value: "mileage", label: "Per Mile (Mileage)" },
  { value: "percentage", label: "Percentage of Load (%)" },
  { value: "hourly", label: "Hourly" },
  { value: "flat", label: "Flat Rate per Trip" },
];

export const TRAILER_TYPES = [
  "BOX TRUCK",
  'Dry VAN 53"',
  'Refirigrated Trailors/Reefers Vn 53"',
  'Refirigrated Trailors/Reefers Vn 28"',
  "Flatbed Trailors",
  "Step Deck/Single Drop Trailors",
  "Low Boy or Double-Drop Trailors",
  "RGN OR Removable GooSeneck Trailors",
  "Constoga or Curtainside Trailors",
  "Sprinter VAN",
  "20 feet sea container(closed top)",
  "20 feet sea container(open top)",
  "40 feet sea container(closed top)",
  "40 feet sea container(open top)",
  "Auto Carrier Trailer",
  "Beverage Rack Trailer",
  "Chassis",
  "Container(closed top)",
  "Container(open top)",
  "Double-drop trailer",
  "Drop back Trailer",
];

export const TRUCK_TYPES = [
  "Sleeper Tractor",
  "Day Cab Tractor",
  "Box Truck",
  "Straight Truck",
  "Hotshot / Pickup",
  "Flatbed Truck",
  "Dump Truck",
  "Yard Spotter",
  "Other",
];

export const DIMENSION_UNITS = ["Feet", "Inches", "Meter", "Cms"];
export const WEIGHT_UNITS = ["Pounds", "Kilograms", "Tons", "Metric Ton"];

export const extractApiRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.rows)) return payload.rows;
  return [];
};

export const extractApiRecord = (payload) => {
  if (!payload || typeof payload !== "object") return null;
  if (payload.product_data && typeof payload.product_data === "object") {
    return Array.isArray(payload.product_data) ? payload.product_data[0] || null : payload.product_data;
  }
  if (payload.data && typeof payload.data === "object") {
    return Array.isArray(payload.data) ? payload.data[0] || null : payload.data;
  }
  return payload.id ? payload : null;
};

export const isApiSuccess = (payload) => {
  if (!payload || typeof payload !== "object") return false;
  if (payload.status === false || payload.status === "error") return false;
  return Boolean(
    payload.status === true ||
      payload.status === "success" ||
      payload.success ||
      (typeof payload.message === "string" && /success/i.test(payload.message))
  );
};

export const getApiErrorMessage = (error, fallback = "Unable to save changes. Please try again.") => {
  const resData = error?.response?.data;
  if (typeof resData === "string" && resData.trim()) return resData.replace(/<[^>]+>/g, "").trim();
  if (resData?.message) return String(resData.message).replace(/<[^>]+>/g, "").trim();
  if (resData?.error) return String(resData.error).replace(/<[^>]+>/g, "").trim();
  return error?.message || fallback;
};

export const toDateInputValue = (val) => {
  if (!val) return "";
  const s = String(val).trim();
  if (!s || s === "0000-00-00" || s === "null") return "";
  return s.slice(0, 10);
};

