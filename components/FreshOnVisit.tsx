"use client";

import { Fragment, useEffect, useState } from "react";

/**
 * Next keeps visited pages alive (hidden) during client-side navigation, so a page you come back to shows its old
 * state (half-filled forms, an OTP step, a "submitted" screen). Wrap one-shot flows (login, registration, password
 * reset) in this to start them fresh every time the page is shown again.
 */
export default function FreshOnVisit({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  // The cleanup runs when the page is hidden (or unmounted); bumping the key remounts the flow for the next visit.
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
