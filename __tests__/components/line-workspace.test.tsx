import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddTelephoneLineModal } from "@/components/modals/add-telephone-line-modal";
import { useAuth } from "@/contexts/auth-context";

jest.mock("@/contexts/auth-context", () => ({ useAuth: jest.fn() }));
jest.mock("@/contexts/notification-context", () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));

const line = {
  id: "line-1", telephone_no: "0342200001", date: "2026-12-24", dp: "HR-ABC-0536-021-05",
  name: "Test customer", address: "Test address", power_dp: 21, power_inbox: 22,
  cable_start: 100, cable_middle: 80, cable_end: 75, total_cable: 25, f1: 20, g1: 5,
  c_hook: 2, status: "completed", assignees: [{ id: "worker-1", full_name: "Test worker" }],
};
const fetchMock = global.fetch as jest.Mock;
const mutations = () => fetchMock.mock.calls.filter(([, options]) => options?.method === "PUT" || options?.method === "POST");

beforeEach(() => {
  jest.clearAllMocks();
  (useAuth as jest.Mock).mockReturnValue({ user: { id: "manager" }, role: "admin" });
  Element.prototype.scrollTo = jest.fn();
  fetchMock.mockImplementation(async (url: string) => ({
    ok: true,
    json: async () => url === "/api/lines/line-1" ? { data: line } : url.includes("/usage") ? { data: null } : { data: [], exists: false },
  }));
});

async function renderSaved() {
  const onSuccess = jest.fn();
  render(<AddTelephoneLineModal open onOpenChange={jest.fn()} onSuccess={onSuccess} line={line} />);
  await waitFor(() => expect(screen.getByLabelText("Customer")).toHaveValue(line.name));
  return onSuccess;
}

it("unlocks the same fields in place and restores saved values when editing is cancelled", async () => {
  await renderSaved();
  const user = userEvent.setup();
  const customer = screen.getByLabelText("Customer");
  const cable = screen.getByLabelText("Start (m)");
  const material = screen.getByLabelText("C Hook");
  expect(customer).toHaveAttribute("readonly");
  await user.type(customer, " accidental edit");
  expect(customer).toHaveValue(line.name);
  await user.click(screen.getByRole("button", { name: /^Edit$/i }));
  expect(screen.getByLabelText("Customer")).toBe(customer);
  expect(screen.getByLabelText("Start (m)")).toBe(cable);
  expect(screen.getByLabelText("C Hook")).toBe(material);
  expect(customer).not.toHaveAttribute("readonly");
  fireEvent.change(customer, { target: { value: "Changed name" } });
  fireEvent.change(cable, { target: { value: "110" } });
  expect(screen.getByText("35.00")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel edits" }));
  expect(screen.getByLabelText("Customer")).toBe(customer);
  expect(customer).toHaveValue(line.name);
  expect(cable).toHaveValue(100);
  expect(customer).toHaveAttribute("readonly");
  expect(mutations()).toHaveLength(0);
});

it("saves reviewed edits to the selected record, including zero material quantities", async () => {
  const onSuccess = await renderSaved();
  fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
  fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "Updated customer" } });
  fireEvent.change(screen.getByLabelText("C Hook"), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  expect(mutations()).toHaveLength(1);
  expect(mutations()[0][0]).toBe("/api/lines/line-1");
  expect(JSON.parse(mutations()[0][1].body)).toMatchObject({ name: "Updated customer", c_hook: 0, cable_start: 100, cable_middle: 80, cable_end: 75 });
});

it("uses the same field groups for creation and keeps required fields validated", async () => {
  const onSuccess = jest.fn();
  render(<AddTelephoneLineModal open onOpenChange={jest.fn()} onSuccess={onSuccess} />);
  expect(screen.getByLabelText("Customer")).not.toHaveAttribute("readonly");
  expect(screen.getByLabelText("Start (m)")).toHaveAttribute("required");
  fireEvent.click(screen.getByRole("button", { name: "Create line" }));
  expect(mutations()).toHaveLength(0);
  for (const [label, value] of [["Phone number", "0342200002"], ["Customer", "New customer"], ["Address", "New address"], ["Distribution point (DP)", "HR-ABC-0536-021-06"], ["DP power", "21"], ["Inbox power", "22"], ["Start (m)", "100"], ["Middle (m)", "80"], ["End (m)", "75"]]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Create line" }));
  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  expect(mutations()[0][0]).toBe("/api/lines/create-with-usage");
  expect(JSON.parse(mutations()[0][1].body)).toMatchObject({ telephone_no: "0342200002", total_cable: 25 });
});

it("keeps existing records read-only for a user without editing access", async () => {
  (useAuth as jest.Mock).mockReturnValue({ user: { id: "viewer" }, role: "user" });
  await renderSaved();
  expect(screen.queryByRole("button", { name: /^Edit$/i })).not.toBeInTheDocument();
  expect(screen.getByLabelText("Customer")).toHaveAttribute("readonly");
  expect(mutations()).toHaveLength(0);
});

it("does not allow editing a record whose complete data failed to load", async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: "Unavailable" }) });
  render(<AddTelephoneLineModal open onOpenChange={jest.fn()} onSuccess={jest.fn()} line={line} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the complete line record");
  expect(screen.getByRole("button", { name: /^Edit$/i })).toBeDisabled();
  expect(screen.queryByLabelText("Customer")).not.toBeInTheDocument();
});
