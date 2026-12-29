import type { Metadata } from "next";
import { Suspense } from "react";
import PartnerProfile from "@/components/partner/PartnerProfile";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Business profile" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <PartnerProfile />
    </Suspense>
  );
}
