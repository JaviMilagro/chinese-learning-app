// What stands in place of the app when a screen throws, which would leave the
// page blank (docs/contracts/app.md, Screens). The router has a way of its own
// only for a data router, so this is React's. It touches nothing on the device.

import { Component, useEffect, type MouseEvent, type ReactNode } from "react";
import { useNeverShown } from "../lib/update";
import { Button } from "./Button";
import { useScreenHeading } from "./focus";
import styles from "./ErrorScreen.module.css";

// Back and the way home leave this screen without loading the page: with no
// connection and no stored copy, a load would lose the running app. The router
// then draws the address, and a screen that throws again brings this one back.
function Crashed({ onLeave }: { onLeave: () => void }) {
  const heading = useScreenHeading("Something went wrong");
  useNeverShown();
  useEffect(() => {
    addEventListener("popstate", onLeave);
    return () => {
      removeEventListener("popstate", onLeave);
    };
  }, [onLeave]);
  const home = (event: MouseEvent) => {
    // A click meant for another tab stays the browser's.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    // Already there, an added entry would make the next Back seem to do nothing.
    if (location.pathname === "/") history.replaceState(null, "", "/");
    else history.pushState(null, "", "/");
    onLeave();
  };
  return (
    <main className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Something went wrong.
      </h1>
      <Button
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </Button>
      <a href="/" onClick={home}>
        Go to Home
      </a>
    </main>
  );
}

export class ErrorScreen extends Component<
  { children: ReactNode },
  { crashed: boolean }
> {
  override state = { crashed: false };
  private leave = () => {
    this.setState({ crashed: false });
  };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  override render() {
    return this.state.crashed ? (
      <Crashed onLeave={this.leave} />
    ) : (
      this.props.children
    );
  }
}
