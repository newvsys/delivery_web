import type { Metadata } from "next";
import { Suspense } from "react";
import OnboardingList from "@/components/admin/OnboardingList";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OnboardingList />
    </Suspense>
  );
}
