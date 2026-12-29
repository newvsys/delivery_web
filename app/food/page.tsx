import type { Metadata } from "next";
import { Suspense } from "react";
import FoodHome from "@/components/FoodHome";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Insta Food" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <FoodHome />
    </Suspense>
  );
}
