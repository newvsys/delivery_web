import type { Metadata } from "next";
import { Suspense } from "react";
import StoreShell from "@/components/store/StoreShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Store", template: "%s | Store" } };

export default function StoreLayout({ children }: LayoutProps<"/store">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <StoreShell>{children}</StoreShell>
    </Suspense>
  );
}
