import type { Metadata } from "next";
import { Suspense } from "react";
import StoreOrderDetail from "@/components/store/StoreOrderDetail";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Order" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreOrderDetail />
    </Suspense>
  );
}
