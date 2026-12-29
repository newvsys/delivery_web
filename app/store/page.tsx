import type { Metadata } from "next";
import { Suspense } from "react";
import StoreOrders from "@/components/store/StoreOrders";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreOrders />
    </Suspense>
  );
}
