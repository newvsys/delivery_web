import type { Metadata } from "next";
import AccountProfile from "@/components/AccountProfile";

export const metadata: Metadata = { title: "Profile info" };

export default function Page() {
  return <AccountProfile />;
}
