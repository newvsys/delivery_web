import type { Metadata } from "next";
import { Suspense } from "react";
import AdminOrders from "@/components/admin/AdminOrders";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Orders" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminOrders />
    </Suspense>
  );
}
