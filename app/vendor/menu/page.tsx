import type { Metadata } from "next";
import { Suspense } from "react";
import VendorMenu from "@/components/vendor/VendorMenu";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Menu" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorMenu />
    </Suspense>
  );
}
