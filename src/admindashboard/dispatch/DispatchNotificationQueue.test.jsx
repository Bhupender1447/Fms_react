import React from "react";
import axios from "axios";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import DispatchNotificationQueue from "./DispatchNotificationQueue";

jest.mock("axios");
test("dispatchers see durable sent, failed and blocked notification state", async () => {
  axios.get.mockResolvedValue({ data: { status: true, summary: { sent: 1, failed: 1, blocked: 1, retryable: 1 }, transport: { configured: false, state: "BLOCKED", guidance: "Configure an account SMTP connection." }, notifications: [
    { id: 1, tms_trip_id: "T1", milestone: "LOADED", recipient: "customer@example.test", status: "SENT", attempt_count: 1 },
    { id: 2, tms_trip_id: "T2", milestone: "DELIVERED", recipient: "customer@example.test", status: "BLOCKED", attempt_count: 0, last_error: "SMTP connection is not configured." },
    { id: 3, tms_trip_id: "T3", milestone: "COMPLETED", recipient: "customer@example.test", status: "FAILED", attempt_count: 1, last_error: "Connection failed.", next_attempt_at: "2020-01-01T00:00:00Z" },
  ] } });
  axios.post.mockResolvedValue({ data: { status: true } });
  render(<DispatchNotificationQueue />);
  expect(await screen.findByText("SMTP connection is not configured.")).toBeInTheDocument();
  expect(screen.getByText("Customer Milestone Notification Queue")).toBeInTheDocument();
  expect(screen.getByText("sent")).toBeInTheDocument();
  expect(screen.getByText("retryable")).toBeInTheDocument();
  expect(screen.getByText("Configure an account SMTP connection.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry notification" }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/notifications/3/retry"), {}, expect.objectContaining({ withCredentials: true })));
});
