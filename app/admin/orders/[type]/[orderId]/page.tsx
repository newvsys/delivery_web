import type { Metadata } from "next";
import { Suspense } from "react";
import AdminOrderDetail from "@/components/admin/AdminOrderDetail";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Order" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminOrderDetail />
    </Suspense>
  );
}
