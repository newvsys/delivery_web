import type { Metadata } from "next";
import { Suspense } from "react";
import StoreSettings from "@/components/store/StoreSettings";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Store settings" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreSettings />
    </Suspense>
  );
}
