import type { Metadata } from "next";
import { Suspense } from "react";
import AdminNotifications from "@/components/admin/AdminNotifications";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminNotifications />
    </Suspense>
  );
}
