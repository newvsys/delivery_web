import type { Metadata } from "next";
import { Suspense } from "react";
import PartnerDashboard from "@/components/partner/PartnerDashboard";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <PartnerDashboard />
    </Suspense>
  );
}
