"use client";

import { useMemo, useState } from "react";
import { calculateProfit } from "../../lib/calculator";
import { DEFAULT_GAS_PRICE, DEFAULT_MPG, IRS_MILEAGE_RATE, IRS_MILEAGE_RATE_YEAR } from "../../lib/constants";
import { inputStyle, TOKENS } from "../../lib/theme";
import { Field, ResultRow } from "./ui";

const money = (n) => `$${n.toFixed(2)}`;

/**
 * Standalone profit calculator. It does not read or write community data;
 * all of the math lives in lib/calculator.js.
 */
export default function ProfitCalculator() {
  const [calc, setCalc] = useState({ pay: "", blockLength: "", miles: "", mpg: DEFAULT_MPG, gasPrice: DEFAULT_GAS_PRICE });
  const result = useMemo(() => calculateProfit(calc), [calc]);
  const set = (key) => (e) => setCalc({ ...calc, [key]: e.target.value });

  return (
    <div style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelEdge}`, borderRadius: 8, padding: 20, maxWidth: 480 }}>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Block pay ($)">
            <input style={inputStyle} type="number" min="0" placeholder="85" value={calc.pay} onChange={set("pay")} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Block length (hrs)">
            <input style={inputStyle} type="number" min="0" step="0.5" placeholder="4" value={calc.blockLength} onChange={set("blockLength")} />
          </Field>
        </div>
      </div>
      <Field label="Estimated miles driven">
        <input style={inputStyle} type="number" min="0" placeholder="35" value={calc.miles} onChange={set("miles")} />
      </Field>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Vehicle MPG">
            <input style={inputStyle} type="number" min="0" value={calc.mpg} onChange={set("mpg")} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Gas price ($/gal)">
            <input style={inputStyle} type="number" min="0" step="0.01" value={calc.gasPrice} onChange={set("gasPrice")} />
          </Field>
        </div>
      </div>

      {result && (
        <div data-testid="calc-results" style={{ marginTop: 18, borderTop: `1.5px dashed ${TOKENS.panelEdge}`, paddingTop: 16 }}>
          <ResultRow label="Gross $/hr" value={money(result.grossPerHour)} />
          <ResultRow label="Est. gas cost" value={money(result.gasCost)} />
          <ResultRow label="Net profit" value={money(result.netProfit)} highlight />
          <ResultRow label="Real $/hr after gas" value={money(result.netPerHour)} highlight />
          <ResultRow
            label="Est. IRS mileage deduction"
            value={money(result.mileageDeduction)}
            sub={`at $${IRS_MILEAGE_RATE.toFixed(2)}/mi, ${IRS_MILEAGE_RATE_YEAR} rate`}
          />
        </div>
      )}
      <div style={{ fontSize: 11.5, color: TOKENS.muted, marginTop: 16, lineHeight: 1.5 }}>
        Estimates only — doesn't account for maintenance, insurance, or self-employment tax. Not tax advice.
      </div>
    </div>
  );
}
