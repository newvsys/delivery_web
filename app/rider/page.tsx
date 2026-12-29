import type { Metadata } from "next";
import { Suspense } from "react";
import RiderToday from "@/components/rider/RiderToday";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Today" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderToday />
    </Suspense>
  );
}
