import type { Metadata } from "next";
import { Suspense } from "react";
import RiderProfile from "@/components/rider/RiderProfile";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderProfile />
    </Suspense>
  );
}
