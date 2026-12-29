import type { Metadata } from "next";
import { Suspense } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
