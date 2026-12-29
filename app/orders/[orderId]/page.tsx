import type { Metadata } from "next";
import { Suspense } from "react";
import OrderDetailView from "@/components/OrderDetailView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Order details" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OrderDetailView />
    </Suspense>
  );
}
