import type { Metadata } from "next";
import { Suspense } from "react";
import PartnerShell from "@/components/partner/PartnerShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Partner", template: "%s | Partner" } };

export default function PartnerLayout({ children }: LayoutProps<"/partner">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <PartnerShell>{children}</PartnerShell>
    </Suspense>
  );
}
