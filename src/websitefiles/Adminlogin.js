import React from "react";
import PortalLogin from "./PortalLogin";

export default function Adminlogin() {
  return <PortalLogin title="Staff portal sign in" description="Use your verified IFM staff identity to access authorized company workspaces." endpoint="api/login" expectedRole="admin" destination="/accounting" formLabel="Staff sign-in" submitLabel="Login" allowedReturns={['/drivers', '/admin', '/planning/orders', '/planning/trips', '/workspace/email']} />;
}
