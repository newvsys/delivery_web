import type { Metadata } from "next";
import { Suspense } from "react";
import RestaurantView from "@/components/RestaurantView";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Restaurant" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RestaurantView />
    </Suspense>
  );
}
