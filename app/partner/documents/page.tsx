import type { Metadata } from "next";
import { Suspense } from "react";
import PartnerDocuments from "@/components/partner/PartnerDocuments";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <PartnerDocuments />
    </Suspense>
  );
}
