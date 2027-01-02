import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { BASE_URL } from "../../config";
import { Alert, Button, Card, EmptyState, PageHeader, Select, Input } from "../../design-system/components";
import "./Supervisor.css";

async function mutation(path, body, accountId, signal) {
  const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, { withCredentials: true, signal });
  if (!/^[a-f0-9]{64}$/.test(csrf.data?.token || "")) throw new Error("The request token could not be verified. Refresh and try again.");
  return axios.post(`${BASE_URL}api/sis/supervisor/${path}`, { ...body, account_id: accountId }, {
    withCredentials: true, signal,
    headers: { "X-IFM-CSRF": csrf.data.token },
  });
}

export default function Supervisor() {
  const readRequest = useRef(null), writeRequest = useRef(null), writeGate = useRef(false), generation = useRef(0), activeAccount = useRef(""), mounted = useRef(true);
  const [accounts, setAccounts] = useState([]), [account, setAccount] = useState("");
  const [data, setData] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState({ title: "", recommendation_type: "OPERATIONAL_REVIEW", entity_type: "TRIP", entity_id: "", proposed_action: "", evidence_reference: "" });
  const [reviewNotes, setReviewNotes] = useState({});
  const [decisionFilter, setDecisionFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  useEffect(() => {
    let incoming = window.history.state?.usr?.sisProposal;
    if (!incoming) {
      try { incoming = JSON.parse(sessionStorage.getItem('ifm.sis-proposal') || 'null'); sessionStorage.removeItem('ifm.sis-proposal'); } catch { incoming = null; }
    }
    if (!incoming || !incoming.entity_type || !incoming.entity_id) return;
    setProposal(current => ({
      ...current,
      title: String(incoming.title || "").slice(0, 180),
      entity_type: String(incoming.entity_type).toUpperCase(),
      entity_id: String(incoming.entity_id),
      proposed_action: String(incoming.proposed_action || "").slice(0, 500),
      evidence_reference: String(incoming.evidence_reference || "").slice(0, 500),
      priority: ["LOW", "NORMAL", "HIGH", "URGENT"].includes(String(incoming.priority)) ? incoming.priority : "NORMAL",
    }));
  }, []);
  activeAccount.current = String(account);
  const visibleDecisions = (data?.decisions || []).filter(decision => {
    const matchesStatus = decisionFilter === "ALL" || decision.status === decisionFilter || (decisionFilter === "OVERDUE" && decision.triage?.overdue);
    const haystack = `${decision.title} ${decision.entity_type} ${decision.entity_id} ${decision.proposed_action}`.toLowerCase();
    return matchesStatus && (!query || haystack.includes(query.toLowerCase()));
  });

  useEffect(() => {
    const controller = new AbortController(); mounted.current = true;
    axios.get(`${BASE_URL}api/sis/accounts`, { withCredentials: true, signal: controller.signal }).then(({ data: reply }) => {
      if (controller.signal.aborted) return;
      if (reply.status !== "success" || !Array.isArray(reply.accounts)) throw new Error("Authorized SIS accounts unavailable.");
      setAccounts(reply.accounts);
      if (reply.accounts.length === 1) setAccount(reply.accounts[0].account_id);
    }).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message); });
    return () => { mounted.current = false; controller.abort(); readRequest.current?.abort(); writeRequest.current?.abort(); };
  }, []);

  const load = useCallback(async () => {
    readRequest.current?.abort();
    const controller = new AbortController(); readRequest.current = controller;
    const version = ++generation.current;
    setData(null);
    if (!account) { setBusy(false); return; }
    setBusy(true); setError("");
    const current = () => mounted.current && !controller.signal.aborted && generation.current === version && activeAccount.current === String(account);
    try {
      const { data: reply } = await axios.get(`${BASE_URL}api/sis/supervisor`, { withCredentials: true, signal: controller.signal, params: { account_id: account } });
      if (!current()) return;
      if (reply.status !== "success" || reply.contract !== "sis-supervisor-1.0" || String(reply.account_id) !== String(account) || !Array.isArray(reply.events) || !Array.isArray(reply.decisions) || reply.governance?.execution_enabled !== false || reply.governance?.dispatch_authorized !== false) throw new Error("Supervisor response could not be verified.");
      setData(reply);
    } catch (failure) { if (current()) { setData(null); setError(failure.response?.data?.message || failure.message); } }
    finally { if (current()) setBusy(false); }
  }, [account]);
  const invalidate = useCallback(() => { generation.current++; }, []);
  useEffect(() => { load(); return () => { readRequest.current?.abort(); invalidate(); }; }, [load, invalidate]);

  async function write(path, body, after) {
    if (writeGate.current || !account) return;
    writeGate.current = true; setBusy(true); setError("");
    const selected = String(account), controller = new AbortController(); writeRequest.current = controller;
    const current = () => mounted.current && !controller.signal.aborted && activeAccount.current === selected;
    try {
      const { data: reply } = await mutation(path, body, selected, controller.signal);
      if (!current()) return;
      if (reply?.status !== "success") throw new Error("The review request was not confirmed. Refresh before retrying.");
      after(); await load();
    } catch (failure) { if (current()) setError(failure.response?.data?.message || failure.message); }
    finally { writeGate.current = false; if (current()) setBusy(false); }
  }

  function propose(event) {
    event.preventDefault();
    const evidence = proposal.evidence_reference.trim() ? [{ reference: proposal.evidence_reference.trim() }] : [];
    if (!evidence.length) { setError("Provide an evidence reference for the reviewer."); return; }
    write("decisions", { ...proposal, evidence }, () => setProposal(current => ({ ...current, title: "", entity_id: "", proposed_action: "", evidence_reference: "" })));
  }

  function review(id, decision) {
    write(`decisions/${id}/review`, { decision, review_note: reviewNotes[id] || "" }, () => setReviewNotes(current => ({ ...current, [id]: "" })));
  }

  return <main className="content-wrapper iso-ui sis-supervisor">
    <PageHeader eyebrow="SIS / HUMAN OVERSIGHT" title="Governance & Supervisor">
      Review normalized events, evaluate recommendations, and record separate human decisions. SIS approval never executes a dispatch, compliance, financial, or external action.
    </PageHeader>
    <Select label="Authorized company" value={account} disabled={writeGate.current} onChange={event => { readRequest.current?.abort(); setData(null); setError(""); setReviewNotes({}); setProposal(current => ({ ...current, title: "", entity_id: "", proposed_action: "", evidence_reference: "" })); setAccount(event.target.value); }}><option value="">Choose a company</option>{accounts.map(row => <option key={row.account_id} value={row.account_id}>{row.name}</option>)}</Select>
    {error && <Alert tone="danger" title="SIS supervisor unavailable">{error}</Alert>}
    <Alert tone="info" title="Human review only">The Event Engine normalizes durable IFM evidence. The Governance Engine always requires human review. The Decision Ledger retains append-only review history, and Supervisor approval records no automatic execution.</Alert>
    {data?.agent?.dispatch_exception && <Alert tone={data.agent.dispatch_exception.configured ? "info" : "warning"} title="Dispatch Exception Agent">
      {data.agent.dispatch_exception.configured
        ? `${data.agent.dispatch_exception.model} is configured for recommendation-only analysis. It cannot execute a trip, send an external action, or change status.`
        : "The agent is implemented but OPENAI_API_KEY is not configured. Dispatch queues still operate; Ask SIS returns an explicit setup requirement until a production secret is supplied."}
    </Alert>}
    {busy && <EmptyState title="Refreshing SIS evidence" loading>Account-scoped events and decisions are loading.</EmptyState>}
    {data && <div className="sis-supervisor-grid">
      <Card className="sis-supervisor-events"><h2>Event Engine</h2><p>{data.events.length} latest account-scoped events · deduplicated by source identity.</p>
        {data.events.length ? <ol>{data.events.map(event => <li key={event.event_id}><strong>{event.event_type}</strong><span>{event.entity_type} · {event.entity_id}</span><p>{event.summary}</p><small>{event.source.table} #{event.source.record_id} · {new Date(event.occurred_at).toLocaleString()} · {event.actor_role || "system"}</small></li>)}</ol> : <EmptyState title="No recent normalized events" />}
      </Card>
      <Card className="sis-supervisor-propose"><h2>Governance Engine</h2><p>Create an evidence-linked recommendation for a separate reviewer.</p>
        <form aria-label="SIS proposal" onSubmit={propose}>
          <Input label="Recommendation title" required minLength={5} maxLength={180} value={proposal.title} onChange={event => setProposal({ ...proposal, title: event.target.value })} />
          <Select label="Priority" value={proposal.priority || "NORMAL"} onChange={event => setProposal({ ...proposal, priority: event.target.value })}>{["LOW","NORMAL","HIGH","URGENT"].map(value => <option key={value}>{value}</option>)}</Select>
          <Select label="Entity" value={proposal.entity_type} onChange={event => setProposal({ ...proposal, entity_type: event.target.value })}>{["ORDER","TRIP","DRIVER","TRUCK","TRAILER","DOCUMENT"].map(value => <option key={value}>{value}</option>)}</Select>
          <Input label="Source entity ID" required maxLength={100} value={proposal.entity_id} onChange={event => setProposal({ ...proposal, entity_id: event.target.value })} />
          <Input as="textarea" label="Evidence reference" required maxLength={500} value={proposal.evidence_reference} onChange={event => setProposal({ ...proposal, evidence_reference: event.target.value })} />
          <Input as="textarea" label="Proposed action" required minLength={10} maxLength={500} value={proposal.proposed_action} onChange={event => setProposal({ ...proposal, proposed_action: event.target.value })} />
          <Button disabled={busy}>Submit for human review</Button>
        </form>
      </Card>
      <Card className="sis-supervisor-ledger"><h2>Decision Ledger & Supervisor</h2><p>{data.decisions.length} durable recommendations. Approval records review only and never executes work.</p>
        <div className="sis-supervisor-summary" aria-label="Supervisor review summary">
          <div><strong>{data.summary?.pending || 0}</strong><span>Pending review</span></div>
          <div><strong>{data.summary?.overdue || 0}</strong><span>Overdue queue</span></div>
          <div><strong>{data.summary?.high_priority || 0}</strong><span>High / urgent</span></div>
          <div><strong>{data.summary?.evidence_gaps || 0}</strong><span>Evidence gaps</span></div>
        </div>
        <div className="sis-supervisor-filters">
          <Input label="Search decisions" value={query} onChange={event => setQuery(event.target.value)} />
          <Select label="Decision queue" value={decisionFilter} onChange={event => setDecisionFilter(event.target.value)}>{["ALL","PENDING_REVIEW","APPROVED","REJECTED","OVERDUE"].map(value => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</Select>
        </div>
        {visibleDecisions.length ? visibleDecisions.map(decision => <article key={decision.id} className={decision.triage?.overdue ? "is-overdue" : ""}>
          <header><div><strong>{decision.title}</strong><span>{decision.status.replaceAll("_"," ")}</span></div><small>{decision.entity_type} · {decision.entity_id} · {new Date(decision.created_at).toLocaleString()}</small></header>
          <div className="sis-supervisor-triage"><span>{decision.triage?.priority || "NORMAL"}</span><span>{decision.triage?.age_hours || 0}h old</span><span>{decision.triage?.evidence_count || 0} evidence refs</span>{decision.triage?.overdue && <strong>Overdue review</strong>}</div>
          <p>{decision.proposed_action}</p>
          <details><summary>Evidence and governance policy</summary><pre>{JSON.stringify({ evidence: decision.evidence_json, policy: decision.policy_json }, null, 2)}</pre></details>
          <details><summary>Append-only decision history ({decision.history?.length || 0})</summary>{decision.history?.length ? <ol className="sis-supervisor-history">{decision.history.map(item => <li key={`${item.id}-${item.version}`}><strong>{item.action} · version {item.version}</strong><span>Actor {item.actor_user_id} · {item.created_at ? new Date(item.created_at).toLocaleString() : "Timestamp not supplied"}</span><pre>{JSON.stringify(item.snapshot, null, 2)}</pre></li>)}</ol> : <p>No retained history is available for this decision.</p>}</details>
          {decision.status === "PENDING_REVIEW" && <div className="sis-supervisor-review">
            <Input label={`Review note ${decision.id}`} minLength={10} maxLength={1000} value={reviewNotes[decision.id] || ""} onChange={event => setReviewNotes({ ...reviewNotes, [decision.id]: event.target.value })} />
            <Button variant="secondary" disabled={busy || decision.triage?.can_self_review || (reviewNotes[decision.id] || "").trim().length < 10} onClick={() => review(decision.id, "REJECTED")}>Reject</Button>
            <Button disabled={busy || decision.triage?.can_self_review || (reviewNotes[decision.id] || "").trim().length < 10} onClick={() => review(decision.id, "APPROVED")}>Record approval</Button>
            {decision.triage?.can_self_review && <span className="sis-supervisor-separate-review">Separate reviewer required.</span>}
          </div>}
          {decision.review_note && <p className="sis-supervisor-review-note"><strong>Human review:</strong> {decision.review_note}</p>}
        </article>) : <EmptyState title="No supervisor decisions yet">Create an evidence-linked recommendation for review.</EmptyState>}
      </Card>
    </div>}
  </main>;
}
