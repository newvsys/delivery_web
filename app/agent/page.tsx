import type { Metadata } from "next";
import { Suspense } from "react";
import AgentDesk from "@/components/agent/AgentDesk";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: "Chats" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AgentDesk />
    </Suspense>
  );
}
