import type { Metadata } from "next";
import { Suspense } from "react";
import RiderDocuments from "@/components/rider/RiderDocuments";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderDocuments />
    </Suspense>
  );
}
