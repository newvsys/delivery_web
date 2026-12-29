import type { Metadata } from "next";
import { Suspense } from "react";
import FreshOnVisit from "@/components/FreshOnVisit";
import LoginForm from "@/components/LoginForm";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <FreshOnVisit>
        <LoginForm />
      </FreshOnVisit>
    </Suspense>
  );
}
