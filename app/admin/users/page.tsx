import type { Metadata } from "next";
import { Suspense } from "react";
import AdminUsers from "@/components/admin/AdminUsers";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Users" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminUsers />
    </Suspense>
  );
}
