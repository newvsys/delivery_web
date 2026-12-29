import type { Metadata } from "next";
import { Suspense } from "react";
import RiderShell from "@/components/rider/RiderShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Rider", template: "%s | Rider" } };

export default function RiderLayout({ children }: LayoutProps<"/rider">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <RiderShell>{children}</RiderShell>
    </Suspense>
  );
}
