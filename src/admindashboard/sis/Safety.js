import React, { useState } from 'react';
import { Alert, Badge, Button, Card, PageHeader, Select } from '../../design-system/components';
import { COMPLIANCE_COVERAGE, REGULATORY_GUIDES, SAFETY_AREAS, SAFETY_GUIDES, SAFETY_REFERENCE_DATE } from './safetyRequirements';
import './Safety.css';
import { BASE_URL } from '../../config';

const VIEWS = [
  { id: 'overview', label: 'Safety overview' },
  { id: 'operations', label: 'Operational status' },
  { id: 'guidance', label: 'Role guidance' },
  { id: 'regulatory', label: 'DOT / MTO guide' },
  { id: 'evidence', label: 'Evidence requirements' },
  { id: 'coverage', label: 'Compliance coverage' },
  { id: 'references', label: 'U.S. references' },
];

function CoverageStatus({ status }) {
  return <Badge tone="warning">{status === 'NOT_ASSESSED' ? 'Not assessed' : 'Disabled · review pending'}</Badge>;
}

function JurisdictionSourceDirectory({ scope }) {
  const [filter, setFilter] = useState('');
  const normalizedFilter = filter.trim().toLocaleLowerCase();
  const sources = scope.jurisdictionSources.filter((source) => (
    `${source.jurisdiction} ${source.title}`.toLocaleLowerCase().includes(normalizedFilter)
  ));

  return <details className="sis-safety-jurisdictions">
    <summary>{scope.portalLabel} ({scope.jurisdictionSources.length})</summary>
    <label className="sis-safety-portal-filter">
      <span>Filter by jurisdiction or portal</span>
      <input
        type="search"
        aria-label={`${scope.portalLabel} filter`}
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
    </label>
    <p className="sis-safety-source-status" role="status">Showing {sources.length} of {scope.jurisdictionSources.length} portals</p>
    {sources.length > 0
      ? <ul>{sources.map((source) => <li key={source.jurisdiction}>
        <strong>{source.jurisdiction}:</strong> <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}<span className="sis-safety-sr-only"> (opens in a new tab)</span></a>
      </li>)}</ul>
      : <p>No jurisdiction or portal matches that filter.</p>}
    <p className="sis-safety-source-status">{scope.portalDisclaimer}</p>
  </details>;
}

function ComplianceCoverage() {
  return <>
    <p className="sis-safety-view-note">Coverage inventory only. No jurisdiction or carrier program is certified by this page. Every scope below remains unavailable for a compliance or dispatch decision.</p>
    <div className="sis-safety-coverage-grid">{COMPLIANCE_COVERAGE.map((scope) => <Card as="article" key={scope.id}>
      <div className="sis-safety-requirement-heading">
        <h3>{scope.title}</h3>
        <CoverageStatus status={scope.status} />
      </div>
      <p>{scope.summary}</p>
      <details className="sis-safety-jurisdictions">
        <summary>Included scopes ({scope.jurisdictions.length})</summary>
        <ul>{scope.jurisdictions.map((jurisdiction) => <li key={jurisdiction}>{jurisdiction}</li>)}</ul>
      </details>
      {scope.sources && <>
        <p className="sis-safety-source-status">{scope.sourceStatus} · source checked {scope.sourceChecked}</p>
        <SourceLinks sources={scope.sources} />
      </>}
      {scope.jurisdictionSources && <JurisdictionSourceDirectory scope={scope} />}
      <p className="sis-safety-boundary">{scope.boundary}</p>
    </Card>)}</div>
  </>;
}

function SourceLinks({ sources }) {
  return <ul className="sis-safety-sources">{sources.map((source) => <li key={source.url}>
    <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}<span className="sis-safety-sr-only"> (opens in a new tab)</span> <i className="fa fa-external-link" aria-hidden="true" /></a>
  </li>)}</ul>;
}

function OperationalSafety() {
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}api/work-items/accounts?domain=safety`, { credentials: 'include', signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const body = await response.json();
        if (!response.ok || body.status !== true || !Array.isArray(body.accounts)) throw new Error(body.message || 'Safety accounts could not be loaded.');
        if (!controller.signal.aborted) {
          setAccounts(body.accounts);
          if (body.accounts.length === 1) setAccount(String(body.accounts[0].account_id));
        }
      })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, []);
  React.useEffect(() => {
    const controller = new AbortController();
    setData(null);
    if (!account) return () => controller.abort();
    setLoading(true);
    setError('');
    fetch(`${BASE_URL}api/sis/safety/summary?account_id=${encodeURIComponent(account)}`, { credentials: 'include', signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const body = await response.json();
        if (!response.ok || body.status !== true || body.contract !== 'sis-safety-summary.v1' || String(body.account_id) !== account || body.dispatch_authorized !== false || body.assessment_status !== 'NOT_ASSESSED') throw new Error(body.message || 'Operational safety status could not be verified.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [account, refresh]);
  return <>
    <div className="sis-safety-section-heading">
      <div><span className="sis-safety-kicker">LIVE COMPANY CONTROLS</span><h2>Recorded safety work, source gaps and dispatch blockers</h2></div>
      <div className="sis-safety-live-controls"><Select label="Company" value={account} onChange={event => setAccount(event.target.value)}><option value="">Choose authorized company</option>{accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</Select><Button variant="secondary" disabled={!account || loading} onClick={() => setRefresh(value => value + 1)}>Refresh status</Button></div>
    </div>
    {error && <Alert tone="danger" title="Operational safety unavailable">{error}</Alert>}
    {!account && !error && <p className="sis-safety-view-note">Choose an authorized company. No cross-company records are shown.</p>}
    {loading && <p role="status">Checking scoped safety evidence…</p>}
    {data && <>
      <Alert tone={data.control_status.dispatch_safety_blocks ? 'warning' : 'info'} title={data.control_status.dispatch_safety_blocks ? 'Recorded dispatch blocks require action' : 'No current recorded safety block found'}>
        This is a source-control status, not a safe-to-drive or legal-compliance result. HOS, weather, route restrictions and human review remain separate.
      </Alert>
      <section className="sis-safety-operational-grid" aria-label="Operational safety totals">
        {[
          ['Open safety cases', data.summary.open_safety_cases, '/work-items?domain=safety'],
          ['Overdue cases', data.summary.overdue_safety_cases, '/work-items?domain=safety'],
          ['Critical / out-of-service defects', data.summary.critical_equipment_defects, '/maintenance'],
          ['Expired driver evidence', data.summary.expired_driver_evidence, '/drivers'],
          ['Completed trips missing approved POD', data.summary.completed_trips_missing_approved_pod, '/planning/trips?filter=missing_pod'],
          ['SAFER entities requiring review', (data.safer?.restricted||0)+(data.safer?.operating_attention||0)+(data.safer?.stale||0)+(data.safer?.failed||0), '/carriers'],
        ].map(([label, value, href]) => <Card as="article" key={label}><span>{label}</span><strong>{value}</strong><a href={href}>Open records →</a></Card>)}
      </section>
      {!!data.advisories?.length && <Card as="section" className="sis-safety-advisories" aria-label="SIS carrier and broker advisories">
        <div className="sis-safety-section-heading"><div><span className="sis-safety-kicker">SIS ADVISORY QUEUE</span><h2>Guidance for carriers and brokers</h2></div><span>Source-backed internal guidance · not a regulator</span></div>
        <p className="sis-safety-view-note">SIS watches connected company evidence and recommends next review steps. It does not declare legal compliance, carrier eligibility, roadworthiness, HOS status, or dispatch approval.</p>
        <div className="sis-safety-advisory-grid">{data.advisories.map(item => <article key={item.id} className={`is-${item.priority}`}>
          <div className="sis-safety-advisory-top"><Badge tone={item.priority === 'urgent' ? 'danger' : item.priority === 'high' ? 'warning' : 'info'}>{item.priority}</Badge><span>{item.audience}</span></div>
          <h3>{item.title}</h3>
          <p>{item.guidance}</p>
          <details><summary>Evidence behind this advisory</summary><ul>{Object.entries(item.evidence).map(([key, value]) => <li key={key}><strong>{key.replaceAll('_',' ')}:</strong> {String(value)}</li>)}</ul></details>
          <a className="iso-button iso-button--secondary" href={item.action_link}>Open review workflow</a>
        </article>)}</div>
      </Card>}
      <div className="sis-safety-operational-panels">
        <Card as="article"><h3>ELD / provider readiness</h3><dl><div><dt>Configured connections</dt><dd>{data.eld.configured}</dd></div><div><dt>Previously verified</dt><dd>{data.eld.verified}</dd></div><div><dt>Currently verified</dt><dd>{data.eld.current}</dd></div></dl><p>{data.control_status.hos}</p><a className="iso-button iso-button--secondary" href={data.links.eld}>Review ELD and policy</a></Card>
        <Card as="article"><h3>Weather and route controls</h3><p>{data.control_status.weather}</p><ul><li>Pickup, midpoint and delivery Open-Meteo forecasts appear during trip review.</li><li>Official road closures, load restrictions and local emergency orders remain external checks.</li><li>Driver fitness, HOS and official ELD records remain separate.</li></ul><a className="iso-button iso-button--secondary" href={data.links.trips}>Open trip workspace</a></Card>
        <Card as="article"><h3>SAFER Web company monitoring</h3>
          <span className={`dcc-app-source-status ${data.safer?.configured?'is-live':'is-stale'}`}>{data.safer?.configured?'Monitoring configured':'Provider key required'}</span>
          <dl><div><dt>Monitored entities</dt><dd>{data.safer?.monitored||0}</dd></div><div><dt>Fresh snapshots</dt><dd>{data.safer?.fresh||0}</dd></div><div><dt>Stale snapshots</dt><dd>{data.safer?.stale||0}</dd></div><div><dt>Failed checks</dt><dd>{data.safer?.failed||0}</dd></div><div><dt>Restricted / blocked</dt><dd>{data.safer?.restricted||0}</dd></div><div><dt>Operating-status alerts</dt><dd>{data.safer?.operating_attention||0}</dd></div></dl>
          <p>{data.control_status.safer}</p><p>Last successful check: {data.safer?.last_success_at?new Date(data.safer.last_success_at).toLocaleString():'None'}. Next due: {data.safer?.next_check_at?new Date(data.safer.next_check_at).toLocaleString():'Not scheduled'}.</p>
          <a className="iso-button iso-button--secondary" href={data.links.carriers}>Review customer/carrier records</a>
        </Card>
        <Card as="article"><h3>Human review boundary</h3><p>No safety status grants automatic dispatch approval. Recorded blocks must be resolved and the dispatcher must complete the assignment safety review.</p><p>Last checked: {new Date(data.as_of).toLocaleString()}</p><a className="iso-button iso-button--secondary" href={data.links.cases}>Open corrective-action cases</a></Card>
      </div>
      {Array.isArray(data.readiness)&&<Card as="article" className="sis-safety-readiness-contract"><h3>SIS Safety readiness contract</h3><p>Connected means the source workflow is available to this company. It does not mean regulatory approval or dispatch clearance.</p><ul>{data.readiness.map(item=><li key={item.key} className={`is-${item.state.toLowerCase()}`}><strong>{item.label}</strong><span>{item.state}</span><p>{item.detail}</p></li>)}</ul></Card>}
      {!!data.safer?.entities?.length&&<Card as="article" className="sis-safer-entities"><h3>SAFER monitored companies</h3><p>Customer and carrier regulatory snapshots are evidence for review. Missing, stale, failed, inactive or out-of-service records never become automatic approval.</p><div className="eld-table-wrap"><table><thead><tr><th>Company</th><th>USDOT / MC</th><th>Eligibility</th><th>Operating status</th><th>Freshness</th><th>Last success</th></tr></thead><tbody>{data.safer.entities.map(entity=><tr key={entity.id}><td>{entity.name}</td><td>{entity.usdot?`USDOT ${entity.usdot}`:'No USDOT'}{entity.mc?` / MC ${entity.mc}`:''}</td><td>{entity.eligibility}</td><td>{entity.operating_status}{entity.out_of_service_date?` / OOS ${entity.out_of_service_date}`:''}</td><td>{entity.requires_review?'Review required':entity.fresh?'Current':'Unknown'}</td><td>{entity.last_success_at?new Date(entity.last_success_at).toLocaleString():'No successful check'}</td></tr>)}</tbody></table></div></Card>}
    </>}
  </>;
}

export default function Safety() {
  const [view, setView] = useState('operations');
  const [area, setArea] = useState('all');
  const [role, setRole] = useState('driver');
  const [regulatory, setRegulatory] = useState('dot-fmcsa');
  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState('');
  const areas = SAFETY_AREAS.filter((item) => area === 'all' || item.id === area);
  const guide = SAFETY_GUIDES.find((item) => item.id === role) || SAFETY_GUIDES[0];
  const regulatoryGuide = REGULATORY_GUIDES.find((item) => item.id === regulatory) || REGULATORY_GUIDES[0];
  React.useEffect(() => {
    const controller = new AbortController();
    fetch(`${BASE_URL}api/work-items/accounts?domain=safety`, { credentials: 'include', signal: controller.signal })
      .then(async accountsResponse => {
      const accountsBody = await accountsResponse.json();
      if (!accountsResponse.ok || accountsBody.status !== true || !Array.isArray(accountsBody.accounts)) throw new Error(accountsBody.message || 'Safety accounts unavailable.');
      const requested = new URLSearchParams(window.location.search).get('account_id');
      const account = accountsBody.accounts.find(row => String(row.account_id) === requested)?.account_id
        || (accountsBody.accounts.length === 1 ? accountsBody.accounts[0].account_id : null);
      if (!account) return;
      const safetyResponse = await fetch(`${BASE_URL}api/sis/safety/summary?account_id=${encodeURIComponent(account)}`, { credentials:'include', signal:controller.signal, cache:'no-store' });
      const safetyBody = await safetyResponse.json();
      if (!safetyResponse.ok || safetyBody.status !== true || safetyBody.contract !== 'sis-safety-summary.v1') throw new Error(safetyBody.message || 'Safety evidence unavailable.');
      if (!controller.signal.aborted) setOverview({ account, ...safetyBody });
    }).catch(failure => { if (!controller.signal.aborted) setOverviewError(failure.message); });
    return () => controller.abort();
  }, []);

  function reviewArea(id) {
    setArea(id);
    setView('evidence');
  }

  return <main className="iso-ui sis-safety-page" data-iso-theme="dark">
    <PageHeader eyebrow="ISOVIA / SAFETY INTELLIGENCE" title="SIS Safety" actions={<Badge tone="warning">Advisory workspace</Badge>}>
      Bring the evidence into focus. Keep safety decisions with the people responsible.
    </PageHeader>

    <Alert tone={overviewError ? 'warning' : overview ? 'info' : 'warning'} title={overview ? 'Live safety evidence is connected.' : 'Live safety evidence is partially connected.'} className="sis-safety-notice">
      {overview
        ? 'SIS is monitoring saved safety cases, ELD configuration, equipment restrictions, driver evidence, approved POD gaps, Open-Meteo trip forecasts and SAFER snapshots. This does not provide legal compliance clearance or dispatch approval.'
        : overviewError
          ? `${overviewError} Open Operational status to review the selected company and its source availability.`
          : 'Available safety services are being checked. Open Operational status for account-scoped evidence and source gaps.'}
    </Alert>

    <section className="sis-safety-hero" aria-labelledby="safety-review-title">
      <div className="sis-safety-hero-copy">
        <span className="sis-safety-kicker"><i className="fa fa-shield" aria-hidden="true" /> EVIDENCE BEFORE ACTION</span>
        <h2 id="safety-review-title">A clearer view.<br />A considered decision.</h2>
        <p>Review hours, equipment, route conditions and driver concerns together. Missing information stays visible at every step.</p>
        <Button onClick={() => { setArea('all'); setView('evidence'); }}>Explore evidence requirements <i className="fa fa-arrow-right" aria-hidden="true" /></Button>
      </div>
      <div className="sis-safety-readiness">
        <div className="sis-safety-readiness-heading"><span>Assessment readiness</span><Badge tone={overview?'info':'warning'}>{overview?'Evidence connected · not assessed':'Not assessed'}</Badge></div>
        <ol>
          <li><i className="fa fa-circle-o" aria-hidden="true" /><div><strong>Confirm authorized context</strong><span>Company, driver, vehicle and trip</span></div></li>
          <li><i className="fa fa-circle-o" aria-hidden="true" /><div><strong>Verify source evidence</strong><span>Identity, freshness and complete history</span></div></li>
          <li><i className="fa fa-circle-o" aria-hidden="true" /><div><strong>Apply reviewed requirements</strong><span>Jurisdiction, exceptions and rule version</span></div></li>
          <li><i className="fa fa-circle-o" aria-hidden="true" /><div><strong>Present for human review</strong><span>Explanation, uncertainty and alternatives</span></div></li>
        </ol>
      </div>
    </section>

    <section className="sis-safety-metrics" aria-label="Current assessment availability">
      {[
        ['clock-o', 'HOS availability', overview?.eld?.current ? `${overview.eld.current} current provider` : 'Provider review required', 'Official ELD provider records remain authoritative; IFM HOS assessment is not legal clearance'],
        ['truck', 'Vehicle readiness', overview ? `${overview.summary.critical_equipment_defects} recorded blocks` : 'Checking', 'Critical/out-of-service defects are sourced from saved maintenance and inspection records'],
        ['map-signs', 'Route & weather', 'Connected', 'Verified trip routes receive pickup, midpoint and delivery Open-Meteo advisory forecasts'],
        ['user-o', 'Human review workflow', overview ? `${overview.summary.open_safety_cases} open safety cases` : 'Connected', 'Corrective action, expiry and inspection cases retain immutable review history'],
      ].map(([icon, title, status, detail]) => <Card as="article" key={title}>
        <div className="sis-safety-metric-title"><i className={`fa fa-${icon}`} aria-hidden="true" /><span>{title}</span></div>
        <strong>{status}</strong><p>{detail}</p>
      </Card>)}
    </section>

    <nav className="sis-safety-views" aria-label="Safety workspace views">
      {VIEWS.map((item) => <Button key={item.id} variant="secondary" aria-pressed={view === item.id} aria-controls="sis-safety-content" onClick={() => setView(item.id)}>{item.label}</Button>)}
    </nav>

    <section id="sis-safety-content" className="sis-safety-content" aria-label={VIEWS.find((item) => item.id === view).label}>
      {view === 'operations' ? <OperationalSafety /> : view === 'overview' ? <>
        <div className="sis-safety-section-heading"><div><span className="sis-safety-kicker">REVIEW DOMAINS</span><h2>One safety context. Every source matters.</h2></div><span>U.S. federal property-carrying reference scope</span></div>
        <div className="sis-safety-domains">{SAFETY_AREAS.map((item) => <Card as="article" className="sis-safety-domain" key={item.id}>
          <div className="sis-safety-domain-top"><span className="sis-safety-icon"><i className={`fa fa-${item.icon}`} aria-hidden="true" /></span><Badge>Awaiting evidence</Badge></div>
          <h3>{item.title}</h3><p>{item.description}</p>
          <Button variant="secondary" onClick={() => reviewArea(item.id)} aria-label={`Review ${item.title} evidence`}>Review requirements <i className="fa fa-arrow-right" aria-hidden="true" /></Button>
        </Card>)}</div>
        <Card className="sis-safety-alert-empty"><i className="fa fa-inbox" aria-hidden="true" /><div><h2>{overview?.control_status?.dispatch_safety_blocks ? 'Operational safety actions require review' : 'Operational safety controls connected'}</h2><p>{overview ? `${overview.control_status.dispatch_safety_blocks} recorded blocker(s) across the connected evidence sources. Open Operational status for the company-scoped details; this is not a report of zero risks or a safe-to-drive result.` : 'Open Operational status to select a company and load the connected evidence sources. This is not a report of zero risks or a safe-to-drive result.'}</p><Button variant="secondary" onClick={() => setView('operations')}>Open operational status</Button></div></Card>
      </> : view === 'guidance' ? <>
        <div className="sis-safety-section-heading">
          <div><span className="sis-safety-kicker">ROLE-BASED OPERATING KNOWLEDGE</span><h2>What to do, what blocks work, and where to escalate</h2></div>
          <Select label="Role" value={role} onChange={(event) => setRole(event.target.value)}>{SAFETY_GUIDES.map((item) => <option key={item.id} value={item.id}>{item.audience}</option>)}</Select>
        </div>
        <Card as="article" className="sis-safety-guide">
          <div className="sis-safety-requirement-heading"><h3>{guide.title}</h3><Badge tone="warning">Advisory guidance</Badge></div>
          <p>{guide.summary}</p>
          <ol className="sis-safety-guide-steps">{guide.steps.map((step, index) => <li key={step.title}><strong>{index + 1}. {step.title}</strong><p>{step.detail}</p></li>)}</ol>
          <h4>Stop and escalate when</h4>
          <ul className="sis-safety-guide-blockers">{guide.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
          <p className="sis-safety-boundary">{guide.boundary}</p>
          <div className="sis-safety-guide-actions">
            <a className="iso-button iso-button--secondary" href={role === 'driver' ? '/driver/eld' : '/work-items?domain=safety'}>
              {role === 'driver' ? 'Open driver ELD workspace' : 'Open safety case register'}
            </a>
            {role !== 'driver' && <a className="iso-button iso-button--secondary" href="/hos/company-settings">Open provider and policy setup</a>}
          </div>
        </Card>
      </> : view === 'regulatory' ? <>
        <div className="sis-safety-section-heading">
          <div><span className="sis-safety-kicker">DOT / MTO OPERATING CONTROL</span><h2>Apply a reviewed compliance sequence, not a score</h2></div>
          <Select label="Regulatory guide" value={regulatory} onChange={(event) => setRegulatory(event.target.value)}>{REGULATORY_GUIDES.map((item) => <option key={item.id} value={item.id}>{item.authority}</option>)}</Select>
        </div>
        <Alert tone="warning" title="Applicability must be reviewed before use">These guides organize official sources and operational controls. SIS does not determine legal applicability, grant compliance clearance, replace a certified ELD, or provide legal advice.</Alert>
        <Card as="article" className="sis-safety-guide">
          <div className="sis-safety-requirement-heading"><h3>{regulatoryGuide.authority}</h3><Badge tone="warning">Reference-guided</Badge></div>
          <p><strong>Scope:</strong> {regulatoryGuide.scope}</p><p>{regulatoryGuide.summary}</p>
          <ol className="sis-safety-guide-steps">{regulatoryGuide.checkpoints.map((checkpoint, index) => <li key={checkpoint.area}><strong>{index + 1}. {checkpoint.area}</strong><p>{checkpoint.action}</p></li>)}</ol>
          <h4>Do not proceed while any of these remain unresolved</h4>
          <ul className="sis-safety-guide-blockers">{regulatoryGuide.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
          <SourceLinks sources={regulatoryGuide.sources} />
          <div className="sis-safety-guide-actions">
            <a className="iso-button iso-button--secondary" href="/work-items?domain=safety">Open compliance case register</a>
            <a className="iso-button iso-button--secondary" href="/hos/company-settings">Review provider and policy</a>
          </div>
        </Card>
      </> : view === 'coverage' ? <>
        <div className="sis-safety-section-heading">
          <div><span className="sis-safety-kicker">JURISDICTION INVENTORY</span><h2>Where SIS safety coverage stands</h2></div>
          <Badge tone="warning">No compliance clearance</Badge>
        </div>
        <ComplianceCoverage />
      </> : <>
        <div className="sis-safety-section-heading"><div><span className="sis-safety-kicker">{view === 'evidence' ? 'INPUT READINESS' : 'REGULATORY REFERENCES'}</span><h2>{view === 'evidence' ? 'What a safety review needs' : 'Start with the source'}</h2></div>
          <Select label="Safety area" value={area} onChange={(event) => setArea(event.target.value)}><option value="all">All safety areas</option>{SAFETY_AREAS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</Select>
        </div>
        <p className="sis-safety-view-note">{view === 'evidence' ? 'These are required inputs, not completed checks. No operational evidence has been loaded into this workspace.' : `References checked ${SAFETY_REFERENCE_DATE}. Applicability, exceptions and effective requirements need qualified review for each operation.`}</p>
        <div className="sis-safety-requirements">{areas.map((item) => <Card as="article" key={item.id}>
          <div className="sis-safety-requirement-heading"><h3><i className={`fa fa-${item.icon}`} aria-hidden="true" /> {item.title}</h3><Badge tone="warning">{view === 'evidence' ? 'Evidence unavailable' : 'Reference only'}</Badge></div>
          {item.id === 'hos' && view === 'evidence' && <Alert tone="warning" title="HOS calculations are disabled">
            U.S. and Canadian federal source records are references only. Qualified applicability and rule review, independently reviewed expected-result cases, and verified duty-history evidence are still required. SIS does not calculate driver hours or authorize dispatch.
          </Alert>}
          {view === 'evidence' && <ul className="sis-safety-evidence-list">{item.evidence.map((requirement) => <li key={requirement}><i className="fa fa-circle-o" aria-hidden="true" /><span>{requirement}</span><span className="sis-safety-evidence-state">Not verified</span></li>)}</ul>}
          <p className="sis-safety-boundary">{item.boundary}</p><SourceLinks sources={item.sources} />
        </Card>)}</div>
      </>}
    </section>

    <footer className="sis-safety-footer"><strong>Scope & applicability</strong><p>This initial design references U.S. federal property-carrying operations and lists Canadian federal sources for discovery only. Neither scope has approved calculation rules or expected-result cases. Passenger operations, state and provincial/territorial rules, cross-border requirements, hazmat, CDL and drug/alcohol programs need operation-specific review. The references are a starting point, not a complete USDOT compliance program or Canadian compliance program.</p><p>Dispatcher workspace · Use detailed review while safely parked or away from driving. No official ELD records are edited here.</p></footer>
  </main>;
}
