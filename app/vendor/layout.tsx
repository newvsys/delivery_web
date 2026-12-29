import type { Metadata } from "next";
import { Suspense } from "react";
import VendorShell from "@/components/vendor/VendorShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Restaurant", template: "%s | Restaurant" } };

export default function VendorLayout({ children }: LayoutProps<"/vendor">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <VendorShell>{children}</VendorShell>
    </Suspense>
  );
}
