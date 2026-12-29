import type { Metadata } from "next";
import { Suspense } from "react";
import OnboardingDetail from "@/components/admin/OnboardingDetail";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Review registration" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OnboardingDetail />
    </Suspense>
  );
}
