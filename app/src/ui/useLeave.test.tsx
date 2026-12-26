import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { useLeave } from "./useLeave";

function Session() {
  const leave = useLeave("/stories");
  return (
    <button type="button" onClick={leave}>
      Leave
    </button>
  );
}

const open = (path: string) => {
  window.history.replaceState(null, "", path);
  render(
    <BrowserRouter>
      <Routes>
        <Route path="/from" element={<Link to="/session">Start</Link>} />
        <Route path="/session" element={<Session />} />
        <Route path="/stories" element={null} />
      </Routes>
    </BrowserRouter>,
  );
};
const leave = () => {
  fireEvent.click(screen.getByRole("button", { name: "Leave" }));
};

test("out of a session: back to where the learner was", async () => {
  open("/from");
  fireEvent.click(screen.getByRole("link", { name: "Start" }));
  leave();
  await waitFor(() => {
    expect(window.location.pathname).toBe("/from");
  });
});

test("one the app was opened in gives its place to the fallback", () => {
  open("/session");
  leave();
  expect(window.location.pathname).toBe("/stories");
  // The router's count: a screen added after this one would make it 1.
  expect(window.history.state).toMatchObject({ idx: 0 });
});
