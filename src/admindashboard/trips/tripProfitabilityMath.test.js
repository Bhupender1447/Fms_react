import {
  DEFAULT_COMPANY_PROFITABILITY_SETTINGS,
  calculateWorkbookProfitability,
  kmToMiles,
  lPer100KmToUsMpg,
  pricePerLitreToUsGallon,
} from "./tripProfitabilityMath";

describe("ISOVIA Trip Profitability Workbook formulas", () => {
  test("matches the workbook Trip calculator illustrative case", () => {
    const out = calculateWorkbookProfitability(
      {
        rate_confirmation_total: 1800,
        additional_revenue: 0,
        loaded_miles: 550,
        empty_miles: 50,
        fuel_price_per_us_gallon: 4,
        driver_pay_method: "Per mile",
        driver_payable_miles: 600,
        flat_driver_pay: 350,
        driver_rate_per_mile: 0.6,
        tolls: 50,
        other_direct_costs: 25,
      },
      DEFAULT_COMPANY_PROFITABILITY_SETTINGS
    );

    expect(out.total_trip_revenue).toBeCloseTo(1800, 2);
    expect(out.total_trip_miles).toBeCloseTo(600, 2);
    expect(out.gallons_needed).toBeCloseTo(100, 2);
    expect(out.fuel_cost).toBeCloseTo(400, 2);
    expect(out.driver_pay_including_employer_costs).toBeCloseTo(360, 2);
    expect(out.maintenance_and_tire_reserves).toBeCloseTo(114, 2);
    expect(out.revenue_less_direct_costs).toBeCloseTo(851, 2);
    expect(out.allocated_insurance).toBeCloseTo(90, 2);
    expect(out.allocated_equipment_expense).toBeCloseTo(144, 2);
    expect(out.allocated_other_overhead).toBeCloseTo(36, 2);
    expect(out.total_allocated_expenses).toBeCloseTo(270, 2);
    expect(out.total_estimated_cost).toBeCloseTo(1219, 2);
    expect(out.estimated_trip_profit).toBeCloseTo(581, 2);
    expect(out.profit_margin * 100).toBeCloseTo(32.2778, 2);
    expect(out.surplus_after_equipment_payments).toBeCloseTo(545, 2);
    expect(out.break_even_total_revenue).toBeCloseTo(1219, 2);
    expect(out.revenue_for_target_margin).toBeCloseTo(1434.12, 2);
    expect(out.profit_per_total_mile).toBeCloseTo(0.9683, 2);
    expect(out.cost_per_total_mile).toBeCloseTo(2.0317, 2);
  });

  test("returns null for missing inputs and applies exact unit conversions", () => {
    const missing = calculateWorkbookProfitability(
      { rate_confirmation_total: "", loaded_miles: 550 },
      DEFAULT_COMPANY_PROFITABILITY_SETTINGS
    );
    expect(missing.estimated_trip_profit).toBeNull();
    expect(kmToMiles(160.9344)).toBeCloseTo(100, 4);
    expect(pricePerLitreToUsGallon(1)).toBeCloseTo(3.785411784, 6);
    expect(lPer100KmToUsMpg(39.2024305)).toBeCloseTo(6, 3);
  });
});
