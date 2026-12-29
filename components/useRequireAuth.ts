"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";

/** Redirects anonymous visitors to the login page and returns the auth status. */
export function useRequireAuth() {
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  return { status, user, ready: status === "authenticated" };
}
