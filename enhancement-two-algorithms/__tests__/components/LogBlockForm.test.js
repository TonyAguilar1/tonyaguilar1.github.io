import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LogBlockForm, { buildReportPayload } from "../../app/components/LogBlockForm";
import { ApiError, postJson } from "../../lib/api";

jest.mock("../../lib/api", () => ({
  ...jest.requireActual("../../lib/api"),
  postJson: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

async function fillValidForm(user) {
  await user.selectOptions(screen.getByLabelText("Warehouse / station"), "DSX8");
  await user.type(screen.getByLabelText("Block length (hrs)"), "3.5");
  await user.type(screen.getByLabelText("Block pay ($)"), "72");
}

describe("buildReportPayload", () => {
  const base = {
    citySelect: "San Antonio, TX",
    customCity: "",
    warehouseSelect: "DSX8",
    customWarehouse: "",
    blockType: "",
    blockLength: "3.5",
    pay: "72",
    dayType: "Weekday AM",
    surge: false,
  };

  it("uses the selected city and station", () => {
    expect(buildReportPayload(base)).toEqual({
      city: "San Antonio, TX",
      warehouse: "DSX8",
      blockLength: "3.5",
      pay: "72",
      dayType: "Weekday AM",
      surge: false,
      blockType: null,
    });
  });

  it("uses the typed values when the city is 'Other'", () => {
    const payload = buildReportPayload({ ...base, citySelect: "Other", customCity: " New Braunfels, TX ", customWarehouse: " dbx4 " });
    expect(payload.city).toBe("New Braunfels, TX");
    expect(payload.warehouse).toBe("DBX4");
  });

  it("uses the typed station code when the station is 'Other'", () => {
    const payload = buildReportPayload({ ...base, warehouseSelect: "Other", customWarehouse: "abc1" });
    expect(payload.city).toBe("San Antonio, TX");
    expect(payload.warehouse).toBe("ABC1");
  });
});

describe("LogBlockForm", () => {
  it("asks for the missing fields and does not call the API", async () => {
    const user = userEvent.setup();
    render(<LogBlockForm />);

    await user.click(screen.getByRole("button", { name: "Log this block" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Fill in warehouse, city, block length, and pay to submit.");
    expect(postJson).not.toHaveBeenCalled();
  });

  it("pre-fills the block type from the selected station", async () => {
    const user = userEvent.setup();
    render(<LogBlockForm />);

    await user.selectOptions(screen.getByLabelText("Warehouse / station"), "VTX7");
    expect(screen.getByLabelText("Block type / program")).toHaveValue("Sub Same-Day");

    // "Amazon.com" is not itself a block type; it maps to the standard one.
    await user.selectOptions(screen.getByLabelText("Warehouse / station"), "DSX8");
    expect(screen.getByLabelText("Block type / program")).toHaveValue("Amazon.com (Standard)");
  });

  it("submits through the API, confirms with the new id, and refreshes the list", async () => {
    const user = userEvent.setup();
    const onLogged = jest.fn();
    postJson.mockResolvedValue({ ids: ["DSX8-4821"] });
    render(<LogBlockForm onLogged={onLogged} />);

    await fillValidForm(user);
    await user.click(screen.getByLabelText("This was a surge / boosted rate"));
    await user.click(screen.getByRole("button", { name: "Log this block" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Logged as DSX8-4821.");
    expect(postJson).toHaveBeenCalledWith("/api/reports", {
      report: {
        city: "San Antonio, TX",
        warehouse: "DSX8",
        blockLength: "3.5",
        pay: "72",
        dayType: "Weekday AM",
        surge: true,
        blockType: "Amazon.com (Standard)",
      },
    });
    expect(onLogged).toHaveBeenCalledTimes(1);
    // The form resets for the next entry but keeps the city.
    expect(screen.getByLabelText("Block pay ($)")).toHaveValue(null);
    expect(screen.getByLabelText("City")).toHaveValue("San Antonio, TX");
  });

  it("shows the server's message when the save fails and re-enables the button", async () => {
    const user = userEvent.setup();
    const onLogged = jest.fn();
    postJson.mockRejectedValue(new ApiError("You're submitting too quickly. Please wait a bit and try again.", 429));
    render(<LogBlockForm onLogged={onLogged} />);

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Log this block" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("You're submitting too quickly.");
    expect(screen.getByRole("button", { name: "Log this block" })).toBeEnabled();
    expect(onLogged).not.toHaveBeenCalled();
    // What the user typed is still there so they can retry.
    expect(screen.getByLabelText("Block pay ($)")).toHaveValue(72);
  });

  it("reveals the custom fields when the city is not listed", async () => {
    const user = userEvent.setup();
    postJson.mockResolvedValue({ ids: ["DBX4-1000"] });
    render(<LogBlockForm />);

    await user.selectOptions(screen.getByLabelText("City"), "Other");
    await user.type(screen.getByLabelText("City name"), "New Braunfels, TX");
    await user.type(screen.getByLabelText("Warehouse / station code"), "dbx4");
    await user.type(screen.getByLabelText("Block length (hrs)"), "4");
    await user.type(screen.getByLabelText("Block pay ($)"), "88");
    await user.click(screen.getByRole("button", { name: "Log this block" }));

    await screen.findByRole("status");
    expect(postJson.mock.calls[0][1].report).toMatchObject({ city: "New Braunfels, TX", warehouse: "DBX4", blockType: null });
  });
});
