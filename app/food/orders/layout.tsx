import { Suspense } from "react";
import AccountShell from "@/components/AccountShell";
import { PageLoader } from "@/components/Spinner";

export default function Layout({ children }: LayoutProps<"/food/orders">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
