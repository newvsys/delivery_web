import type { Metadata } from "next";
import AgentTeam from "@/components/agent/AgentTeam";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return <AgentTeam />;
}
