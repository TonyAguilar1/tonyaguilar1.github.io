import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BrowseRates from "../../app/components/BrowseRates";

const NOW = "2026-11-14T12:00:00Z";
const reports = [
  { id: "DSX8-1111", warehouse: "DSX8", city: "San Antonio, TX", blockLength: 4, pay: 80, dayType: "Weekday AM", surge: false, blockType: null, createdAt: "2026-11-10T12:00:00Z" },
  { id: "VTX7-2222", warehouse: "VTX7", city: "San Antonio, TX", blockLength: 3, pay: 90, dayType: "Weekend", surge: true, blockType: "Sub Same-Day", createdAt: "2026-11-13T12:00:00Z" },
  { id: "DSX9-3333", warehouse: "DSX9", city: "Schertz, TX", blockLength: 3, pay: 54, dayType: "Weekday PM", surge: false, blockType: null, createdAt: "2026-11-12T12:00:00Z" },
];

function renderBrowse(props = {}) {
  return render(
    <BrowseRates reports={reports} loading={false} flagCounts={{}} flaggedIds={[]} onFlag={jest.fn()} {...props} />
  );
}

const rowIds = () => screen.getAllByTestId("ticket-row").map((row) => within(row).getByText(/^[A-Z0-9]+-\d{4}$/).textContent);

beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] }).setSystemTime(new Date(NOW));
});
afterAll(() => jest.useRealTimers());

const setupUser = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

describe("BrowseRates", () => {
  it("lists reports newest first with their hourly rate", () => {
    renderBrowse();
    expect(rowIds()).toEqual(["VTX7-2222", "DSX9-3333", "DSX8-1111"]);
    expect(screen.getByText("3hr · $30/hr")).toBeInTheDocument();
    expect(screen.getByText("Surge")).toBeInTheDocument();
    expect(screen.getByText(/San Antonio, TX · Weekend · 1d ago/)).toBeInTheDocument();
  });

  it("filters by city and by warehouse code", async () => {
    const user = setupUser();
    renderBrowse();

    await user.selectOptions(screen.getByLabelText("Filter by city"), "Schertz, TX");
    expect(rowIds()).toEqual(["DSX9-3333"]);

    await user.selectOptions(screen.getByLabelText("Filter by city"), "");
    await user.type(screen.getByLabelText("Filter by warehouse code"), "vtx");
    expect(rowIds()).toEqual(["VTX7-2222"]);
  });

  it("re-sorts by highest hourly rate", async () => {
    const user = setupUser();
    renderBrowse();
    await user.selectOptions(screen.getByLabelText("Sort order"), "highest");
    expect(rowIds()).toEqual(["VTX7-2222", "DSX8-1111", "DSX9-3333"]);
  });

  it("shows loading and empty states", async () => {
    const { rerender } = renderBrowse({ loading: true });
    expect(screen.getByText("Loading community data…")).toBeInTheDocument();

    rerender(<BrowseRates reports={[]} loading={false} flagCounts={{}} flaggedIds={[]} onFlag={jest.fn()} />);
    expect(screen.getByText(/No blocks logged for this filter yet/)).toBeInTheDocument();
  });

  it("calls onFlag with the report id and disables entries already flagged", async () => {
    const user = setupUser();
    const onFlag = jest.fn();
    renderBrowse({ onFlag, flaggedIds: ["DSX9-3333"], flagCounts: { "DSX9-3333": 1 } });

    const rows = screen.getAllByTestId("ticket-row");
    await user.click(within(rows[0]).getByRole("button", { name: /Flag/ }));
    expect(onFlag).toHaveBeenCalledWith("VTX7-2222");

    const flaggedButton = within(rows[1]).getByRole("button", { name: "Flagged (1)" });
    expect(flaggedButton).toBeDisabled();
  });

  it("marks entries that reach the flag threshold and shows flag errors", () => {
    renderBrowse({ flagCounts: { "DSX8-1111": 3 }, flagError: "You're submitting too quickly." });
    expect(screen.getByText("Flagged by community")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("You're submitting too quickly.");
  });
});
