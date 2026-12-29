import type { Metadata } from "next";
import { Suspense } from "react";
import CartView from "@/components/CartView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Cart" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <CartView />
    </Suspense>
  );
}
