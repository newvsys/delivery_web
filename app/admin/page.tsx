import type { Metadata } from "next";
import { Suspense } from "react";
import Dashboard from "@/components/admin/Dashboard";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Dashboard />
    </Suspense>
  );
}
