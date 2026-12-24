import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
// A test waits for a state, not for a time: a busy computer is only slower.
configure({ asyncUtilTimeout: 4000 });
