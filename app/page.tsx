import { Suspense } from "react";
import Home from "@/components/Home";
import { PageLoader } from "@/components/Spinner";

export default function HomePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Home />
    </Suspense>
  );
}
