"use client";

import { createContext } from "react";

/** What a `SetupGuide` needs from the `SetupGuideDock` around it. Internal: not exported from the package root. */
export type SetupGuideDockContextValue = {
  /** Closes (minimises) the panel and returns focus to the launcher. */
  close: () => void;
  /** Accessible name of the close control. */
  closeLabel: string;
};

/** `null` outside a dock, where a `SetupGuide` behaves as a standalone card. */
export const SetupGuideDockContext = createContext<SetupGuideDockContextValue | null>(null);
