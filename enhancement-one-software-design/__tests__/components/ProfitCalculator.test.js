import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfitCalculator from "../../app/components/ProfitCalculator";

describe("ProfitCalculator", () => {
  it("shows no results until pay and block length are entered", async () => {
    const user = userEvent.setup();
    render(<ProfitCalculator />);

    expect(screen.queryByTestId("calc-results")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Block pay ($)"), "90");
    expect(screen.queryByTestId("calc-results")).not.toBeInTheDocument();
  });

  it("calculates gross, gas, net, and the mileage deduction", async () => {
    const user = userEvent.setup();
    render(<ProfitCalculator />);

    await user.type(screen.getByLabelText("Block pay ($)"), "90");
    await user.type(screen.getByLabelText("Block length (hrs)"), "3");
    await user.type(screen.getByLabelText("Estimated miles driven"), "48");
    await user.clear(screen.getByLabelText("Gas price ($/gal)"));
    await user.type(screen.getByLabelText("Gas price ($/gal)"), "3");

    // Defaults: 24 mpg. Gas = 48 / 24 * $3 = $6.
    const results = screen.getByTestId("calc-results");
    expect(results).toHaveTextContent("Gross $/hr$30.00");
    expect(results).toHaveTextContent("Est. gas cost$6.00");
    expect(results).toHaveTextContent("Net profit$84.00");
    expect(results).toHaveTextContent("Real $/hr after gas$28.00");
    expect(results).toHaveTextContent("$33.60"); // 48 miles * $0.70
    expect(results).toHaveTextContent("at $0.70/mi");
  });
});
