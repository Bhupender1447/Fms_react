import React from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Card, PageHeader } from '../../design-system/components';
import './Connections.css';
import { FiActivity, FiArrowRight, FiCheckCircle, FiDatabase, FiEye, FiGitBranch, FiLayers, FiShield } from 'react-icons/fi';

const FOUNDATIONS = [
  { name: 'World Model', icon: FiDatabase, status: 'Account scoped · read-only', description: 'Inspect one operational picture with source and uncertainty kept in view.', detail: 'Account-scoped relationships are available. Freshness and legal authority remain explicit per source.', to: '/sis/world-model', action: 'Inspect account context' },
  { name: 'Event Engine', icon: FiActivity, status: 'Used by audited workflows', description: 'Preserve append-only safety, onboarding and operational review events.', detail: 'Trip events, security audit and SIS decision-history events are normalized with actor, source record and occurrence time.', to: '/sis/supervisor', action: 'Inspect normalized events' },
  { name: 'Governance Engine', icon: FiShield, status: 'Operational controls connected', description: 'Check evidence, permission and human approval before action.', detail: 'Dispatch safety blocks, account capabilities, CSRF and separate reviewer requirements are enforced. A recommendation is never permission to act.', to: '/sis/supervisor', action: 'Create reviewed recommendation' },
  { name: 'Decision Ledger', icon: FiGitBranch, status: 'Available in workflows', description: 'Keep the why, review and outcome with the operational record.', detail: 'Proposals and independent review decisions retain versioned snapshots, evidence references and actor identity.', to: '/sis/supervisor', action: 'Open decision ledger' },
  { name: 'Supervisor', icon: FiEye, status: 'Human review required', description: 'Give the operations team final say with source context.', detail: 'No source automatically approves dispatch, HOS clearance, legal compliance, carrier eligibility or official ELD actions.', to: '/sis/supervisor', action: 'Open Supervisor' },
];

const CONNECTIONS = [
  {
    id: 'native-eld', title: 'Isovia Native ELD Lab', status: 'Hardware-neutral prototype',
    description: 'Test Isovia’s event format, sequence integrity, telemetry consistency and explicit duty intervals. Synthetic/browser-supplied evidence is not an official ELD record.',
    links: [{ to: '/sis/native-eld', label: 'Open Native ELD Lab' }],
  },
  {
    id: 'evidence-review', title: 'Evidence review', status: 'Read-only · page context',
    description: 'Review source-time gaps, unspecified statuses and withheld context from your authorized World Model page. Findings do not authorize actions.',
    links: [{ to: '/sis/review', label: 'Open evidence review' }],
  },
  {
    id: 'drivers',
    title: 'Driver and account association',
    status: 'Manual · unlinked',
    description: 'Submit a driver ID and ownership-evidence reference for separate review. Approved records stay unlinked from legacy ownership and ELD identities.',
    links: [{ to: '/sis/driver-onboarding', label: 'Open driver onboarding' }],
  },
  {
    id: 'world-model',
    title: 'SIS World Model',
    status: 'Read-only · acceptance pending',
    description: 'Inspect account-scoped operational projections. Live authenticated account acceptance and trusted driver ownership mappings are still outstanding.',
    links: [{ to: '/sis/world-model', label: 'Open World Model' }],
  },
  {
    id: 'supervisor',
    title: 'SIS Supervisor and Decision Ledger',
    status: 'Maker-checker review',
    description: 'Review normalized events, analyze dispatch exceptions as recommendations, inspect append-only decision history, and record a separate human decision.',
    links: [{ to: '/sis/supervisor', label: 'Open SIS Supervisor' }],
  },
  {
    id: 'eld',
    title: 'ELD provider workspaces',
    status: 'Connected · assessment separate',
    description: 'Company-scoped Motive/Samsara credentials, verified driver mappings and provider retrieval are available in the ELD workspace. HOS assessment remains not certified.',
    links: [
      { to: '/gomotive/vehicletable', label: 'Open legacy Motive data' },
      { to: '/samsara/samsarausers', label: 'Open legacy Samsara data' },
    ],
  },
  {
    id: 'hos-safety',
    title: 'HOS and Safety',
    status: 'Operational sources connected',
    description: 'Safety cases, defects, qualification evidence, POD gaps, ELD readiness, SAFER snapshots and Open-Meteo weather are aggregated for human review.',
    links: [
      { to: '/sis/safety', label: 'Open SIS Safety' },
      { to: '/hos-fleet', label: 'Open legacy HOS view (not SIS evidence)' },
    ],
  },
];

export default function Connections() {
  return <main className="iso-ui sis-connections-page" data-iso-theme="light">
    <div className="sis-connections-hero" data-iso-theme="dark">
    <PageHeader eyebrow="ISOVIA / SAFETY INTELLIGENCE" title="SIS connections" actions={<Badge tone="warning">Readiness overview</Badge>}>
      A clearer picture. A considered next move.
    </PageHeader>
    <p className="sis-connections-hero-description">Bring operational context, source evidence and human oversight into one connected direction.</p>
    <div className="sis-connections-principles" aria-label="SIS operating principles"><span><FiLayers aria-hidden="true" />Read-only first</span><span><FiShield aria-hidden="true" />Evidence before action</span><span><FiCheckCircle aria-hidden="true" />Human oversight</span></div>
    </div>

    <Alert tone="info" title="SIS operational controls are connected; compliance authority remains external.">
      SIS now surfaces company-scoped safety, ELD, SAFER, weather, onboarding and review evidence. It does not calculate legal HOS, verify road closures, certify a carrier program or authorize dispatch.
    </Alert>

    <section className="sis-foundation-section" aria-labelledby="sis-foundations-heading">
      <div className="sis-connections-section-heading"><div><p className="sis-connections-eyebrow">THE INTELLIGENCE FOUNDATION</p><h2 id="sis-foundations-heading">Five parts. One accountable flow.</h2></div><p>Explore what each foundation does and where it stands today.</p></div>
      <ol className="sis-foundation-grid">{FOUNDATIONS.map((foundation, index) => { const Icon = foundation.icon; return <li key={foundation.name}>
        <details className="sis-foundation-card"><summary><div className="sis-foundation-top"><Icon aria-hidden="true" /><span>0{index + 1}</span></div><h3>{foundation.name}</h3><span className="sis-foundation-status">{foundation.status}</span><p>{foundation.description}</p><span className="sis-foundation-expand">View readiness <span aria-hidden="true">+</span></span></summary><div className="sis-foundation-detail"><p>{foundation.detail}</p>{foundation.to && <Link to={foundation.to}>{foundation.action}<FiArrowRight aria-hidden="true" /></Link>}</div></details>
      </li>; })}</ol>
    </section>
    <div className="sis-connections-section-heading sis-workspace-heading"><div><p className="sis-connections-eyebrow">YOUR WORKSPACES</p><h2>Start with the source.</h2></div><p>Open an existing workspace. Its status stays visible before you enter.</p></div>
    <section className="sis-connections-grid" aria-label="SIS connection status">
      {CONNECTIONS.map((connection) => <Card as="article" key={connection.id} className="sis-connection-card">
        <div className="sis-connection-heading">
          <h2>{connection.title}</h2>
          <Badge tone="warning">{connection.status}</Badge>
        </div>
        <p>{connection.description}</p>
        <nav aria-label={`${connection.title} links`}>
          {connection.links.map((link) => <Link key={link.to} className="sis-connection-link" to={link.to}>{link.label}<span aria-hidden="true"> →</span></Link>)}
        </nav>
      </Card>)}
    </section>

    <p className="sis-connections-footer">A navigation link is not a data mapping, evidence verification, legal review, or authorization to act. SIS keeps unknown and unverified states explicit.</p>
  </main>;
}
