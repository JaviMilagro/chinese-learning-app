// docs/contracts/app.md, A new version.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Link, MemoryRouter, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SETTLE_MS } from "./press";
import { standInForDialog } from "./test-dialog";
import { UpdateNotice } from "./UpdateNotice";

const app = vi.hoisted(() => ({
  update: "",
  takeUpdate: vi.fn(),
  putUpdateAway: vi.fn(),
  forgetLeftMiss: vi.fn(),
}));
vi.mock("../lib/update", () => ({
  useUpdate: () => app.update,
  takeUpdate: app.takeUpdate,
  putUpdateAway: app.putUpdateAway,
  forgetLeftMiss: app.forgetLeftMiss,
}));

const reload = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  standInForDialog();
  app.update = "ready";
  app.takeUpdate.mockReset();
  app.putUpdateAway.mockReset();
  reload.mockReset();
  vi.stubGlobal("location", { reload });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Lets the dialog look around, and what has changed in the page be heard.
const after = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

const at = async (path: string) => {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <UpdateNotice />
    </MemoryRouter>,
  );
  await after();
  return view;
};
const said = () => screen.queryByText("A new version is ready.");
const button = (name: string) => screen.getByRole("button", { name });
const buttons = () =>
  screen.queryAllByRole("button").map((one) => one.textContent);
const asked = () =>
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
const tap = (element: Element) => {
  fireEvent.pointerDown(element);
  fireEvent.pointerUp(element);
  fireEvent.click(element);
};

test.each([
  "/",
  "/vocabulary?tab=saved",
  "/writing",
  "/listening",
  "/test?tab=mock",
  "/talk",
  "/profile",
  "/profile/",
])("shows on %s", async (path) => {
  await at(path);
  expect(said()).toBeInTheDocument();
});

// Never where a reload would lose something.
test.each([
  "/sign-in",
  "/onboarding",
  "/profile/levels",
  "/test/mock/mini",
  "/test/mock/full",
  "/test/quiz",
  "/test/speaking",
  "/vocabulary/learn",
  "/vocabulary/review",
  "/vocabulary/games/bubbles",
  "/writing/practise",
  "/writing/sentences",
  "/listening/clip",
  "/talk/live",
])("does not show on %s", async (path) => {
  await at(path);
  expect(said()).not.toBeInTheDocument();
});

test.each(["none", "put-away"])("says nothing while %s", async (update) => {
  app.update = update;
  await at("/");
  expect(said()).not.toBeInTheDocument();
});

test("a dialog of two answers, the focus on its heading and on neither", async () => {
  await at("/");
  screen.getByRole("dialog", { name: "A new version is ready." });
  expect(buttons()).toEqual(["Later", "Update"]);
  expect(screen.getByRole("heading")).toHaveFocus();
  await after(SETTLE_MS);
  fireEvent.click(button("Update"));
  expect(app.takeUpdate).toHaveBeenCalledOnce();
  expect(app.putUpdateAway).not.toHaveBeenCalled();
});

test.each([
  ["Later", () => fireEvent.click(button("Later"))],
  ["Escape", asked],
  [
    "a tap beside it",
    () => {
      tap(screen.getByRole("dialog"));
    },
  ],
])("%s puts it away", async (_, press) => {
  await at("/");
  await after(SETTLE_MS);
  press();
  expect(app.putUpdateAway).toHaveBeenCalledOnce();
  expect(app.takeUpdate).not.toHaveBeenCalled();
});

// A tap meant for the page as it appears.
test("no press that came too soon answers it", async () => {
  await at("/");
  fireEvent.click(button("Update"));
  fireEvent.click(button("Later"));
  tap(screen.getByRole("dialog"));
  // Began too soon, however late it ends.
  fireEvent.pointerDown(button("Update"));
  await after(SETTLE_MS);
  fireEvent.click(button("Update"));
  // The second click of a double tap.
  fireEvent.click(button("Update"), { detail: 2 });
  expect(app.takeUpdate).not.toHaveBeenCalled();
  expect(app.putUpdateAway).not.toHaveBeenCalled();
});

test.each(["loading", "taken"])(
  "while %s it says so, and nothing answers or closes it",
  async (update) => {
    app.update = update;
    await at("/");
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
    expect(screen.getByRole("status")).toHaveFocus();
    expect(buttons()).toEqual([]);
    await after(SETTLE_MS);
    tap(screen.getByRole("dialog"));
    asked();
    expect(app.putUpdateAway).not.toHaveBeenCalled();
  },
);

test.each([
  ["OK", () => fireEvent.click(button("OK"))],
  ["Escape", asked],
])(
  "a slow take over says what finishes it, and %s puts it away",
  async (_, press) => {
    app.update = "slow";
    await at("/");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Close the app and open it again to finish updating.",
    );
    expect(buttons()).toEqual(["OK"]);
    expect(screen.getByRole("heading")).toHaveFocus();
    await after(SETTLE_MS);
    press();
    expect(app.putUpdateAway).toHaveBeenCalledOnce();
  },
);

// What the learner is in the middle of, over a screen of the list.
function Page({ sheet = false }) {
  return (
    <MemoryRouter>
      <h1>Home</h1>
      <input aria-label="Search" />
      <button type="button">Elsewhere</button>
      {sheet && <dialog open aria-label="Settings" />}
      <UpdateNotice />
    </MemoryRouter>
  );
}

test("it waits for another dialog to close", async () => {
  const view = render(<Page sheet />);
  await after(SETTLE_MS);
  expect(said()).not.toBeInTheDocument();
  view.rerender(<Page />);
  await after();
  expect(said()).toBeInTheDocument();
});

test("it waits for the learner to leave a field, and then stays", async () => {
  app.update = "none";
  const view = render(<Page />);
  const field = screen.getByRole("textbox", { name: "Search" });
  act(() => {
    field.focus();
  });
  app.update = "ready";
  view.rerender(<Page />);
  await after(SETTLE_MS);
  expect(said()).not.toBeInTheDocument();
  act(() => {
    button("Elsewhere").focus();
  });
  // Not at once: the tap that left the field is still on its way.
  await after(SETTLE_MS - 1);
  expect(said()).not.toBeInTheDocument();
  await after(1);
  expect(said()).toBeInTheDocument();
  view.rerender(<Page />);
  await after(SETTLE_MS);
  expect(said()).toBeInTheDocument();
});

function Leave() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate("/")}>
      Home
    </button>
  );
}

// docs/contracts/app.md, A new version: nothing is lost to the new page.
test("the page is loaded again only on a screen of the list", () => {
  app.update = "taken";
  render(
    <MemoryRouter initialEntries={["/test/mock/mini"]}>
      <UpdateNotice />
      <Leave />
    </MemoryRouter>,
  );
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  expect(reload).toHaveBeenCalledOnce();
});

test("a change in the page does not cut short the pause after a field", async () => {
  render(<Page />);
  act(() => {
    screen.getByRole("textbox", { name: "Search" }).focus();
  });
  await after(SETTLE_MS);
  act(() => {
    button("Elsewhere").focus();
  });
  const added = document.createElement("div");
  act(() => {
    document.body.append(added);
  });
  await after(1);
  expect(said()).not.toBeInTheDocument();
  added.remove();
});

test("each change of address is told, also with no notice up", async () => {
  app.update = "none";
  app.forgetLeftMiss.mockReset();
  render(
    <MemoryRouter>
      <Link to="/talk/live">Away</Link>
      <UpdateNotice />
    </MemoryRouter>,
  );
  expect(app.forgetLeftMiss).toHaveBeenCalledTimes(1);
  await act(async () => {
    fireEvent.click(screen.getByRole("link", { name: "Away" }));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(app.forgetLeftMiss).toHaveBeenCalledTimes(2);
});
