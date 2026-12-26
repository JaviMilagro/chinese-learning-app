import type { Page } from "@playwright/test";
import { SETTLE_MS } from "../src/ui/press";

// Until a dialog that just came up takes a press.
export const settle = (page: Page) => page.waitForTimeout(SETTLE_MS + 100);
