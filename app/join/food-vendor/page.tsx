import type { Metadata } from "next";
import FoodVendorLanding from "@/components/FoodVendorLanding";
import { APP_NAME } from "@/lib/config";

export const metadata: Metadata = { title: `Partner with ${APP_NAME} - register your restaurant` };

export default function Page() {
  return <FoodVendorLanding />;
}
