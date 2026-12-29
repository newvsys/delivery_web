import type { Metadata } from "next";
import { Suspense } from "react";
import RiderEarnings from "@/components/rider/RiderEarnings";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Earnings" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderEarnings />
    </Suspense>
  );
}
