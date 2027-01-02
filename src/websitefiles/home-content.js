export const products = [
  { id: 'ifm', name: 'IFM', subtitle: 'Fleet & Freight Manager', description: 'Bring orders, trips, drivers, equipment, documents, and financial closeout into one operational workspace.', status: 'Existing IFM work areas', tone: 'info', to: '/freightmanagement', action: 'Explore IFM' },
  { id: 'ilb', name: 'ILB', subtitle: 'Isovia Load Board', description: 'Review local truck and load postings, and post eligible unassigned broker orders from IFM.', status: 'Local IFM board', tone: 'info', to: '/alllogin', action: 'Choose your workspace', note: 'External publication, live load feeds, matching, and bidding are not connected.' },
  { id: 'driver', name: 'Driver App', subtitle: 'The field work area', description: 'Access assigned trips, stops, duty records, and trip paperwork through the existing driver workspace.', status: 'Existing driver work area', tone: 'info', to: '/driver-login', action: 'Driver access', note: 'Stored duty records do not establish a certified ELD or verified HOS calculation.' },
  { id: 'visibility', name: 'Visibility', subtitle: 'The operational picture', description: 'Bring map and routing views alongside trip and fleet records so dispatch can review the whole move.', status: 'Integration verification needed', tone: 'warning', to: '/fleetmanagement', action: 'Explore fleet workflows', note: 'Location freshness, provider connectivity, route restrictions, and ETA need runtime verification.' },
  { id: 'sis', name: 'SIS', subtitle: 'Freight intelligence foundations', description: 'Review shared operational context, traceable events, governance checks, decision history, and human supervision.', status: 'Source-governed foundation', tone: 'info', href: '#sis-foundations', action: 'See the foundations', note: 'SIS approval records human review only; autonomous execution, compliance certification, and dispatch authorization are not enabled.' },
  { id: 'ira', name: 'IRA', subtitle: 'Roadside Assist', description: 'A proposed support experience for organizing roadside incidents, relevant vehicle records, and human escalation.', status: 'Planned concept', tone: 'neutral', href: 'mailto:Isoviafreightmanagement@gmail.com?subject=Isovia%20Roadside%20Assist', action: 'Discuss the concept', note: 'Repair dispatch, towing services, and AI diagnostics are not available through IFM today.' },
];

export const sisFoundations = [
  { name: 'World Model', status: 'Connected', description: 'A shared account-scoped representation of IFM records with source IDs, observation times, relationships, and data-quality limits.' },
  { name: 'Event Engine', status: 'Connected', description: 'A normalized account-scoped feed from durable IFM audit and trip status sources, with source identity and duplicate-resistant event IDs.' },
  { name: 'Governance Engine', status: 'Human review required', description: 'Explicit entity, permission, and policy checks block unsupported recommendations and route valid proposals to separate human review.' },
  { name: 'Decision Ledger', status: 'Connected', description: 'A durable record of recommendations, evidence, policy versions, reviewer identity, decisions, and audit history.' },
  { name: 'Supervisor', status: 'Human controlled', description: 'A governed review surface for recommendations, uncertainty resolution, recorded approval or rejection, and escalation without automatic execution.' },
];

export const workflow = [
  ['Capture the order', 'Record the customer, freight, locations, stops, and dates.'],
  ['Coordinate the trip', 'Review the work and assign drivers and equipment.'],
  ['Support the driver', 'Keep assigned trip details and paperwork close to the field team.'],
  ['Close the loop', 'Review completion, documents, invoices, and accounting.'],
];
