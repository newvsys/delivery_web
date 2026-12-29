import type { Metadata } from "next";
import { Suspense } from "react";
import AgentShell from "@/components/agent/AgentShell";
import { PageLoader } from "@/components/Spinner";

export const metadata: Metadata = { title: { default: "Support desk", template: "%s | Support desk" } };

export default function AgentLayout({ children }: LayoutProps<"/agent">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AgentShell>{children}</AgentShell>
    </Suspense>
  );
}
