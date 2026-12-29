import type { Metadata } from "next";
import { Suspense } from "react";
import VendorOutlet from "@/components/vendor/VendorOutlet";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Outlet settings" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorOutlet />
    </Suspense>
  );
}
