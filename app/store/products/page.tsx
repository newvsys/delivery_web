import type { Metadata } from "next";
import { Suspense } from "react";
import StoreProducts from "@/components/store/StoreProducts";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Products & stock" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreProducts />
    </Suspense>
  );
}
