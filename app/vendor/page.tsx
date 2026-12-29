import type { Metadata } from "next";
import { Suspense } from "react";
import VendorOrders from "@/components/vendor/VendorOrders";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorOrders />
    </Suspense>
  );
}
