import React from "react";
import PortalLogin from "./PortalLogin";

export default function Agentslogin() {
  return <PortalLogin title="Agent portal sign in" description="Access only the authorized broker, dispatch, order, and company workflows assigned to your agent identity." endpoint="api/agent_login" expectedRole="agent" destination="/agentdashboard" submitLabel="Login" allowedReturns={['/agentdashboard', '/planning/orders', '/planning/trips']} />;
}
