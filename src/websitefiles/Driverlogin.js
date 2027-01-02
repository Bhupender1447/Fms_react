import React from "react";
import PortalLogin from "./PortalLogin";

export default function Driverlogin() {
  return <PortalLogin title="Driver portal sign in" description="View assigned trips, complete workflow steps, record evidence, and access truck navigation." endpoint="api/driver_login" expectedRole="driver" destination="/driverdashboard" submitLabel="Login" allowedReturns={['/driverdashboard']} />;
}
