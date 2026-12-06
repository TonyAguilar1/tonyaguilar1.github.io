import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BrowseRates from "../../app/components/BrowseRates";
import { fromDb } from "../../lib/format";

const NOW = "2026-11-14T12:00:00Z";
// Built through fromDb so the rows have the same shape the app uses.
const reports = [
  { id: "DSX8-1111", warehouse: "DSX8", city: "San Antonio, TX", block_length: "4", pay: "80", day_type: "Weekday AM", surge: false, block_type: null, created_at: "2026-11-10T12:00:00Z" },
  { id: "VTX7-2222", warehouse: "VTX7", city: "San Antonio, TX", block_length: "3", pay: "90", day_type: "Weekend", surge: true, block_type: "Sub Same-Day", created_at: "2026-11-13T12:00:00Z" },
  { id: "DSX9-3333", warehouse: "DSX9", city: "Schertz, TX", block_length: "3", pay: "54", day_type: "Weekday PM", surge: false, block_type: null, created_at: "2026-11-12T12:00:00Z" },
].map(fromDb);

function renderBrowse(props = {}) {
  return render(
    <BrowseRates reports={reports} loading={false} flagCounts={{}} flaggedIds={[]} onFlag={jest.fn()} {...props} />
  );
}

const rowIds = () => screen.getAllByTestId("ticket-row").map((row) => within(row).getByText(/^[A-Z0-9]+-[0-9A-F]{4,12}$/).textContent);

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

  it("shows the 'Unusual rate' badge only for ids in outlierIds", () => {
    renderBrowse({ outlierIds: new Set(["DSX8-1111"]) });
    const rows = screen.getAllByTestId("ticket-row");
    expect(within(rows[2]).getByText("Unusual rate")).toBeInTheDocument();
    expect(within(rows[0]).queryByText("Unusual rate")).not.toBeInTheDocument();
  });

  it("formats cents and partial hours", () => {
    const odd = fromDb({ id: "DSX8-AAAA", warehouse: "DSX8", city: "San Antonio, TX", block_length: "3.5", pay: "72.50", day_type: "Weekday AM", surge: false, block_type: null, created_at: "2026-11-14T11:00:00Z" });
    renderBrowse({ reports: [odd] });
    expect(screen.getByText("$72.50")).toBeInTheDocument();
    expect(screen.getByText("3.5hr · $21/hr")).toBeInTheDocument();
  });

  it("marks entries that reach the flag threshold and shows flag errors", () => {
    renderBrowse({ flagCounts: { "DSX8-1111": 3 }, flagError: "You're submitting too quickly." });
    expect(screen.getByText("Flagged by community")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("You're submitting too quickly.");
  });
});
