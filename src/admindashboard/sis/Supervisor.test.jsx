import React from "react";
import axios from "axios";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Supervisor from "./Supervisor";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));
beforeEach(() => jest.resetAllMocks());
const snapshot = { status: "success", contract: "sis-supervisor-1.0", account_id: "900", events: [{ event_id: "e1", event_type: "TRIP_STATUS_CHANGED", entity_type: "trip", entity_id: "T1", occurred_at: "2027-01-01T00:00:00Z", actor_role: "driver", source: { table: "fms_trip_status_events", record_id: "1" }, summary: "ACTIVE to COMPLETED" }], decisions: [], summary: { pending: 0, approved: 0, rejected: 0, overdue: 0, high_priority: 0, evidence_gaps: 0 }, governance: { execution_enabled: false, dispatch_authorized: false } };

test("supervisor renders all SIS foundations without execution controls", async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes("csrf-token") ? { token: "a".repeat(64) } : url.includes("api/sis/accounts") ? { status: "success", accounts: [{ account_id: "900", name: "Test" }] } : snapshot }));
  render(<Supervisor />);
  expect(await screen.findByRole("heading", { name: "Event Engine" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Governance Engine" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Decision Ledger & Supervisor" })).toBeInTheDocument();
  expect(screen.getByLabelText("Supervisor review summary")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /execute|dispatch/i })).not.toBeInTheDocument();
});

test("proposal requires a source entity and submits to human review", async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes("csrf-token") ? { token: "a".repeat(64) } : url.includes("api/sis/accounts") ? { status: "success", accounts: [{ account_id: "900", name: "Test" }] } : snapshot }));
  axios.post.mockResolvedValue({ data: { status: "success" } });
  render(<Supervisor />);
  await screen.findByRole("heading", { name: "Governance Engine" });
  fireEvent.change(screen.getByLabelText("Recommendation title"), { target: { value: "Review delayed trip" } });
  fireEvent.change(screen.getByLabelText("Source entity ID"), { target: { value: "T1" } });
  fireEvent.change(screen.getByLabelText("Proposed action"), { target: { value: "Ask dispatcher to review the latest source evidence." } });
  fireEvent.change(screen.getByLabelText("Evidence reference"), { target: { value: "IFM trip status event #1" } });
  fireEvent.submit(screen.getByRole("form", { name: "SIS proposal" }));
  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining("api/security/csrf-token"), expect.objectContaining({ withCredentials: true }));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("api/sis/supervisor/decisions"), expect.objectContaining({ entity_id: "T1", account_id: "900" }), expect.objectContaining({ withCredentials: true }));
});

test("switching company discards late evidence from the previous account", async () => {
  let oldReply;
  axios.get.mockImplementation((url, config) => {
    if (url.includes("api/sis/accounts")) return Promise.resolve({ data: { status: "success", accounts: [{ account_id: "900", name: "Account A" }, { account_id: "901", name: "Account B" }] } });
    if (config.params.account_id === "900") return new Promise(resolve => { oldReply = resolve; });
    return Promise.resolve({ data: { ...snapshot, account_id: "901", events: [{ ...snapshot.events[0], event_type: "ACCOUNT_B_EVENT" }] } });
  });
  render(<Supervisor />);
  await screen.findByRole("option", { name: "Account A" });
  fireEvent.change(screen.getByLabelText("Authorized company"), { target: { value: "900" } });
  await waitFor(() => expect(typeof oldReply).toBe("function"));
  fireEvent.change(screen.getByLabelText("Authorized company"), { target: { value: "901" } });
  expect(await screen.findByText("ACCOUNT_B_EVENT")).toBeInTheDocument();
  await act(async () => { oldReply({ data: snapshot }); });
  expect(await screen.findByText("ACCOUNT_B_EVENT")).toBeInTheDocument();
  expect(screen.queryByText("TRIP_STATUS_CHANGED")).not.toBeInTheDocument();
});

test("a mismatched account response is withheld", async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes("api/sis/accounts") ? { status: "success", accounts: [{ account_id: "900", name: "Account A" }] } : { ...snapshot, account_id: "901" } }));
  render(<Supervisor />);
  expect(await screen.findByText("Supervisor response could not be verified.")).toBeInTheDocument();
  expect(screen.queryByText("TRIP_STATUS_CHANGED")).not.toBeInTheDocument();
});

function enterProposal() {
  fireEvent.change(screen.getByLabelText("Recommendation title"), { target: { value: "Inspect synthetic trip" } });
  fireEvent.change(screen.getByLabelText("Source entity ID"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Proposed action"), { target: { value: "Ask an authorized human to inspect the recorded delay." } });
  fireEvent.change(screen.getByLabelText("Evidence reference"), { target: { value: "IFM event fixture 1" } });
}

test("duplicate submissions share one pending token request", async () => {
  let tokenReply;
  axios.get.mockImplementation(url => {
    if (url.includes("csrf-token")) return new Promise(resolve => { tokenReply = resolve; });
    return Promise.resolve({ data: url.includes("api/sis/accounts") ? { status: "success", accounts: [{ account_id: "900", name: "Account A" }] } : snapshot });
  });
  axios.post.mockResolvedValue({ data: { status: "success" } });
  render(<Supervisor />);
  await screen.findByRole("heading", { name: "Governance Engine" });
  enterProposal();
  fireEvent.submit(screen.getByRole("form", { name: "SIS proposal" }));
  fireEvent.submit(screen.getByRole("form", { name: "SIS proposal" }));
  expect(axios.get.mock.calls.filter(([url]) => url.includes("csrf-token"))).toHaveLength(1);
  await act(async () => { tokenReply({ data: { token: "a".repeat(64) } }); });
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
});

test("an invalid token prevents the proposal POST", async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes("csrf-token") ? {} : url.includes("api/sis/accounts") ? { status: "success", accounts: [{ account_id: "900", name: "Account A" }] } : snapshot }));
  render(<Supervisor />);
  await screen.findByRole("heading", { name: "Governance Engine" });
  enterProposal(); fireEvent.submit(screen.getByRole("form", { name: "SIS proposal" }));
  expect(await screen.findByText(/request token could not be verified/)).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
});
