export const trackingContract = { create: "api/tracking/:trip/create", list: "api/tracking/:trip/links", revoke: "api/tracking/links/:id/revoke" };
test("tracking management routes are explicit",()=>expect(trackingContract).toHaveProperty("revoke"));
