import type { Metadata } from "next";
import { Suspense } from "react";
import VendorOrderDetail from "@/components/vendor/VendorOrderDetail";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Order" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorOrderDetail />
    </Suspense>
  );
}
