import { IRS_MILEAGE_RATE } from "./constants";

/**
 * Profit calculator math, separated from the form so it can be tested.
 *
 * @param {{pay: string|number, blockLength: string|number, miles?: string|number,
 *   mpg?: string|number, gasPrice?: string|number}} input Raw form values.
 * @param {number} [mileageRate] Dollars per mile for the deduction estimate.
 * @returns {null | {gasCost: number, netProfit: number, netPerHour: number,
 *   grossPerHour: number, mileageDeduction: number}}
 *   null until both pay and block length are positive numbers.
 */
export function calculateProfit(input, mileageRate = IRS_MILEAGE_RATE) {
  const pay = parseFloat(input.pay);
  const blockLength = parseFloat(input.blockLength);
  const miles = parseFloat(input.miles);
  const mpg = parseFloat(input.mpg);
  const gasPrice = parseFloat(input.gasPrice);

  if (!(pay > 0) || !(blockLength > 0)) return null;

  // Gas cost needs all three inputs, and mpg must be positive to divide by it.
  const canEstimateGas = miles > 0 && mpg > 0 && gasPrice > 0;
  const gasCost = canEstimateGas ? (miles / mpg) * gasPrice : 0;
  const mileageDeduction = miles > 0 ? miles * mileageRate : 0;
  const netProfit = pay - gasCost;

  return {
    gasCost,
    netProfit,
    netPerHour: netProfit / blockLength,
    grossPerHour: pay / blockLength,
    mileageDeduction,
  };
}
