import type { Metadata } from "next";
import { Suspense } from "react";
import ProductDetailView from "@/components/ProductDetailView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Product" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <ProductDetailView />
    </Suspense>
  );
}
