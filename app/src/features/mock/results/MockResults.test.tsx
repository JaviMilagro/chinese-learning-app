// The score report against the stand-in server: the marking is asked for by
// itself, once, and again after a failure or an outage.

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { signIn } from "../../../data/fake-supabase";
import { submitMock } from "../../../data/functions";
import { onboarded, setUpShell } from "../../../data/test-shell";
import { mockResultRoutes } from "./routes";

const shell = setUpShell("mock-results");

const marks = () =>
  shell.server.calls.filter((call) => call.path.endsWith("/mark"));
const network = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => {
    dispatchEvent(new Event(online ? "online" : "offline"));
  });
};

// A full mock that the server has stored and that waits to be marked.
async function waiting() {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  shell.server.profiles.set(shell.me, onboarded());
  await act(() => signIn(shell.client, shell.me));
  const id = crypto.randomUUID();
  await act(() =>
    submitMock({
      id,
      level: 2,
      length: "full",
      delivery: "paper",
      formId: "hsk2-full-1",
      answers: [],
    }),
  );
  await waitFor(() => {
    expect(shell.server.results(shell.me).has(id)).toBe(true);
  });
  const row = shell.server.results(shell.me).get(id);
  if (!row) throw new Error("not stored");
  return { id, row };
}

function open(id: string) {
  const router = createMemoryRouter(
    [...mockResultRoutes, { path: "/test", element: <p>Test Me</p> }],
    { initialEntries: [`/test/mock/results/${id}`] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const said = (text: string | RegExp) => screen.findByText(text);

test("a result that waits is marked and shown, with one request", async () => {
  const { id, row } = await waiting();
  // The stand-in's marking ends the row as it is: this is what it ends with.
  Object.assign(row, { total: 190, passed: true });
  const router = open(id);
  await said("Passed");
  expect(marks()).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Done" }), { detail: 1 });
  await said("Test Me");
  expect(router.state.location.search).toBe("?tab=mock");
});

test.each([
  ["provider_unavailable", "Writing could not be marked yet."],
  ["cap_reached", /Today's markings are used up/],
])("a marking refused (%s) says so", async (code, text) => {
  const { id, row } = await waiting();
  shell.server.state.apiError = { status: 503, code };
  open(id);
  await said(text);
  expect(row.status).toBe("marking");
});

test("Try again asks once more", async () => {
  const { id, row } = await waiting();
  Object.assign(row, { total: 190, passed: true });
  shell.server.state.apiError = { status: 503, code: "provider_unavailable" };
  open(id);
  const again = await screen.findByRole("button", { name: "Try again" });
  shell.server.state.apiError = null;
  fireEvent.click(again, { detail: 1 });
  await said("Passed");
});

test("offline nothing is asked, and the connection coming back asks", async () => {
  const { id, row } = await waiting();
  Object.assign(row, { total: 190, passed: true });
  network(false);
  open(id);
  await said("Writing can be marked when you're back online.");
  expect(marks()).toHaveLength(0);
  network(true);
  await said("Passed");
  expect(marks()).toHaveLength(1);
});
