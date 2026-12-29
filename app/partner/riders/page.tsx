import type { Metadata } from "next";
import { Suspense } from "react";
import PartnerRiders from "@/components/partner/PartnerRiders";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Riders" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <PartnerRiders />
    </Suspense>
  );
}
