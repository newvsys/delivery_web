import type { Metadata } from "next";
import { Suspense } from "react";
import FreshOnVisit from "@/components/FreshOnVisit";
import RegisterForm from "@/components/RegisterForm";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <FreshOnVisit>
        <RegisterForm />
      </FreshOnVisit>
    </Suspense>
  );
}
