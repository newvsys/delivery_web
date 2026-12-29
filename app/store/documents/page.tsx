import type { Metadata } from "next";
import { Suspense } from "react";
import StoreDocuments from "@/components/store/StoreDocuments";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreDocuments />
    </Suspense>
  );
}
