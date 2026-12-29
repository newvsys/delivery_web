import type { Metadata } from "next";
import { Suspense } from "react";
import CheckoutView from "@/components/CheckoutView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Food checkout" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CheckoutView kind="food" />
    </Suspense>
  );
}
