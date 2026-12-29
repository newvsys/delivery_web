import type { Metadata } from "next";
import { Suspense } from "react";
import OrdersView from "@/components/OrdersView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Food orders" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OrdersView kind="food" />
    </Suspense>
  );
}
