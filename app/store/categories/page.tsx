import type { Metadata } from "next";
import { Suspense } from "react";
import StoreCategories from "@/components/store/StoreCategories";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Categories" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreCategories />
    </Suspense>
  );
}
