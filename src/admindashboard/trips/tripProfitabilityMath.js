export const KMS_PER_MILE = 1.609344;
export const LITRES_PER_US_GALLON = 3.785411784;
export const L_PER_100KM_FACTOR = 235.214583;

export const DEFAULT_COMPANY_PROFITABILITY_SETTINGS = {
  company_name: "",
  reporting_currency: "CAD",
  expected_monthly_miles: 10000,
  fuel_economy_mpg: 6.0,
  maintenance_reserve_per_mile: 0.15,
  tire_reserve_per_mile: 0.04,
  monthly_insurance_per_unit: 1500,
  monthly_equipment_expense_per_unit: 2400,
  monthly_equipment_payments_per_unit: 3000,
  monthly_other_overhead_per_unit: 600,
  default_driver_pay_per_mile: 0.6,
  employer_cost_pct: 0.0,
  target_margin_pct: 0.15,
};

export const kmToMiles = (km) => {
  const n = Number(km);
  return km !== "" && km !== null && km !== undefined && Number.isFinite(n) && n >= 0
    ? n / KMS_PER_MILE
    : null;
};

export const pricePerLitreToUsGallon = (pricePerLitre) => {
  const n = Number(pricePerLitre);
  return pricePerLitre !== "" && pricePerLitre !== null && pricePerLitre !== undefined && Number.isFinite(n) && n >= 0
    ? n * LITRES_PER_US_GALLON
    : null;
};

export const lPer100KmToUsMpg = (lPer100Km) => {
  const n = Number(lPer100Km);
  return lPer100Km !== "" && lPer100Km !== null && lPer100Km !== undefined && Number.isFinite(n) && n > 0
    ? L_PER_100KM_FACTOR / n
    : null;
};

const numOrNull = (val) => {
  if (val === null || val === undefined || val === "" || typeof val === "boolean") {
    return null;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

export function calculateWorkbookProfitability(tripInputs = {}, companySettings = {}) {
  const s = { ...DEFAULT_COMPANY_PROFITABILITY_SETTINGS, ...(companySettings || {}) };
  const rateConf = numOrNull(tripInputs.rate_confirmation_total);
  const addRev = numOrNull(tripInputs.additional_revenue ?? 0);
  const loadedMiles = numOrNull(tripInputs.loaded_miles);
  const emptyMiles = numOrNull(tripInputs.empty_miles ?? 0);
  const fuelPrice = numOrNull(tripInputs.fuel_price_per_us_gallon);
  const payMethod = String(tripInputs.driver_pay_method || "Per mile").trim();
  const payableMiles = numOrNull(tripInputs.driver_payable_miles);
  const flatPay = numOrNull(tripInputs.flat_driver_pay);
  const driverRate = numOrNull(tripInputs.driver_rate_per_mile ?? s.default_driver_pay_per_mile);
  const tolls = numOrNull(tripInputs.tolls ?? 0);
  const otherDirect = numOrNull(tripInputs.other_direct_costs ?? 0);

  const expectedMonthlyMiles = numOrNull(s.expected_monthly_miles);
  const mpg = numOrNull(s.fuel_economy_mpg);
  const maintRes = numOrNull(s.maintenance_reserve_per_mile);
  const tireRes = numOrNull(s.tire_reserve_per_mile);
  const monthlyIns = numOrNull(s.monthly_insurance_per_unit);
  const monthlyEquipExp = numOrNull(s.monthly_equipment_expense_per_unit);
  const monthlyEquipPay = numOrNull(s.monthly_equipment_payments_per_unit);
  const monthlyOther = numOrNull(s.monthly_other_overhead_per_unit);
  const employerPct = numOrNull(s.employer_cost_pct ?? 0);
  const targetMarginPct = numOrNull(s.target_margin_pct ?? 0.15);

  const totalTripRevenue =
    rateConf !== null && addRev !== null && Math.min(rateConf, addRev) >= 0 ? rateConf + addRev : null;
  const totalTripMiles =
    loadedMiles !== null && emptyMiles !== null && Math.min(loadedMiles, emptyMiles) >= 0
      ? loadedMiles + emptyMiles
      : null;
  const gallonsNeeded = totalTripMiles !== null && mpg !== null && mpg > 0 ? totalTripMiles / mpg : null;
  const fuelCost = gallonsNeeded !== null && fuelPrice !== null && fuelPrice >= 0 ? gallonsNeeded * fuelPrice : null;

  let driverBasePay = null;
  if (payMethod.toLowerCase() === "flat") {
    if (flatPay !== null && flatPay >= 0) driverBasePay = flatPay;
  } else if (payMethod.toLowerCase() === "per mile") {
    if (payableMiles !== null && driverRate !== null && Math.min(payableMiles, driverRate) >= 0) {
      driverBasePay = payableMiles * driverRate;
    }
  }

  const driverPayIncludingEmployerCosts =
    driverBasePay !== null && employerPct !== null && employerPct >= 0 ? driverBasePay * (1 + employerPct) : null;
  const maintenanceAndTireReserves =
    totalTripMiles !== null && maintRes !== null && tireRes !== null && Math.min(maintRes, tireRes) >= 0
      ? totalTripMiles * (maintRes + tireRes)
      : null;

  const revenueLessDirectCosts =
    totalTripRevenue !== null &&
    tolls !== null &&
    otherDirect !== null &&
    Math.min(tolls, otherDirect) >= 0 &&
    fuelCost !== null &&
    driverPayIncludingEmployerCosts !== null &&
    maintenanceAndTireReserves !== null
      ? totalTripRevenue - (tolls + otherDirect + fuelCost + driverPayIncludingEmployerCosts + maintenanceAndTireReserves)
      : null;

  const allocDiv = expectedMonthlyMiles !== null && expectedMonthlyMiles > 0 ? expectedMonthlyMiles : null;
  const allocatedInsurance =
    totalTripMiles !== null && allocDiv && monthlyIns !== null && monthlyIns >= 0
      ? (totalTripMiles * monthlyIns) / allocDiv
      : null;
  const allocatedEquipmentExpense =
    totalTripMiles !== null && allocDiv && monthlyEquipExp !== null && monthlyEquipExp >= 0
      ? (totalTripMiles * monthlyEquipExp) / allocDiv
      : null;
  const allocatedOtherOverhead =
    totalTripMiles !== null && allocDiv && monthlyOther !== null && monthlyOther >= 0
      ? (totalTripMiles * monthlyOther) / allocDiv
      : null;

  const totalAllocatedExpenses =
    allocatedInsurance !== null && allocatedEquipmentExpense !== null && allocatedOtherOverhead !== null
      ? allocatedInsurance + allocatedEquipmentExpense + allocatedOtherOverhead
      : null;

  const totalEstimatedCost =
    totalTripRevenue !== null && revenueLessDirectCosts !== null && totalAllocatedExpenses !== null
      ? totalTripRevenue - revenueLessDirectCosts + totalAllocatedExpenses
      : null;

  const allocatedEquipmentPayments =
    totalTripMiles !== null && allocDiv && monthlyEquipPay !== null && monthlyEquipPay >= 0
      ? (totalTripMiles * monthlyEquipPay) / allocDiv
      : null;

  const estimatedTripProfit =
    revenueLessDirectCosts !== null && totalAllocatedExpenses !== null
      ? revenueLessDirectCosts - totalAllocatedExpenses
      : null;
  const profitMargin =
    estimatedTripProfit !== null && totalTripRevenue !== null && totalTripRevenue > 0
      ? estimatedTripProfit / totalTripRevenue
      : null;
  const surplusAfterEquipmentPayments =
    revenueLessDirectCosts !== null &&
    allocatedInsurance !== null &&
    allocatedOtherOverhead !== null &&
    allocatedEquipmentPayments !== null
      ? revenueLessDirectCosts - (allocatedInsurance + allocatedOtherOverhead + allocatedEquipmentPayments)
      : null;

  const breakEvenTotalRevenue = totalEstimatedCost;
  const revenueForTargetMargin =
    totalEstimatedCost !== null && targetMarginPct !== null && targetMarginPct >= 0 && targetMarginPct < 1
      ? totalEstimatedCost / (1 - targetMarginPct)
      : null;
  const profitPerTotalMile =
    estimatedTripProfit !== null && totalTripMiles !== null && totalTripMiles > 0
      ? estimatedTripProfit / totalTripMiles
      : null;
  const costPerTotalMile =
    totalEstimatedCost !== null && totalTripMiles !== null && totalTripMiles > 0
      ? totalEstimatedCost / totalTripMiles
      : null;

  return {
    reporting_currency: String(s.reporting_currency || "CAD").toUpperCase(),
    total_trip_revenue: totalTripRevenue,
    total_trip_miles: totalTripMiles,
    gallons_needed: gallonsNeeded,
    fuel_cost: fuelCost,
    driver_base_pay: driverBasePay,
    driver_pay_including_employer_costs: driverPayIncludingEmployerCosts,
    maintenance_and_tire_reserves: maintenanceAndTireReserves,
    revenue_less_direct_costs: revenueLessDirectCosts,
    allocated_insurance: allocatedInsurance,
    allocated_equipment_expense: allocatedEquipmentExpense,
    allocated_other_overhead: allocatedOtherOverhead,
    total_allocated_expenses: totalAllocatedExpenses,
    total_estimated_cost: totalEstimatedCost,
    allocated_equipment_payments: allocatedEquipmentPayments,
    estimated_trip_profit: estimatedTripProfit,
    profit_margin: profitMargin,
    surplus_after_equipment_payments: surplusAfterEquipmentPayments,
    break_even_total_revenue: breakEvenTotalRevenue,
    revenue_for_target_margin: revenueForTargetMargin,
    profit_per_total_mile: profitPerTotalMile,
    cost_per_total_mile: costPerTotalMile,
  };
}
