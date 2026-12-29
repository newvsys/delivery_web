import type { Metadata } from "next";
import { Suspense } from "react";
import RiderDeliveryDetail from "@/components/rider/RiderDeliveryDetail";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Delivery" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderDeliveryDetail />
    </Suspense>
  );
}
