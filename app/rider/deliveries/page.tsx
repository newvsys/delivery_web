import type { Metadata } from "next";
import { Suspense } from "react";
import RiderDeliveries from "@/components/rider/RiderDeliveries";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "My deliveries" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderDeliveries />
    </Suspense>
  );
}
