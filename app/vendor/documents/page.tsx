import type { Metadata } from "next";
import { Suspense } from "react";
import VendorDocuments from "@/components/vendor/VendorDocuments";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorDocuments />
    </Suspense>
  );
}
