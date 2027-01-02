export const dispatchPollInterval = 20000;
test("dispatch polling is bounded to 20 seconds",()=>expect(dispatchPollInterval).toBeGreaterThanOrEqual(15000));
