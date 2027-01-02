import axios from "axios";
import { postMaintenance } from "./maintenanceApi";

jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn() }));

test("maintenance mutations fetch and attach a one-time CSRF token", async () => {
  const token = "a".repeat(64);
  axios.get.mockResolvedValue({ data: { token } });
  axios.post.mockResolvedValue({ data: { status: true } });

  await postMaintenance("records/save", { id: 12 });

  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining("api/security/csrf-token"), { withCredentials: true });
  expect(axios.post).toHaveBeenCalledWith(
    expect.stringContaining("api/maintenance/records/save"),
    { id: 12 },
    expect.objectContaining({ headers: { "X-IFM-CSRF": token } })
  );
});

test("maintenance mutations reject an invalid token response", async () => {
  axios.get.mockResolvedValue({ data: {} });
  await expect(postMaintenance("records/save", {})).rejects.toThrow("valid request token");
  expect(axios.post).not.toHaveBeenCalled();
});
