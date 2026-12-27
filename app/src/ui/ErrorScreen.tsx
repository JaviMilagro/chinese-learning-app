// What stands in place of the app when a screen throws, which would leave the
// page blank (docs/contracts/app.md, Screens). The router has a way of its own
// only for a data router, so this is React's. It touches nothing on the device.

import { Component, type ReactNode } from "react";
import { Button } from "./Button";
import { useScreenHeading } from "./focus";
import styles from "./ErrorScreen.module.css";

function Crashed() {
  const heading = useScreenHeading("Something went wrong");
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
      {/* A new page, not the router's: nothing of what broke is kept. */}
      <a href="/">Go to Home</a>
    </main>
  );
}

export class ErrorScreen extends Component<
  { children: ReactNode },
  { crashed: boolean }
> {
  override state = { crashed: false };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  override render() {
    return this.state.crashed ? <Crashed /> : this.props.children;
  }
}
