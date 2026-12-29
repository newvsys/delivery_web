import type { Metadata } from "next";
import DeliveryRegistrationForm from "@/components/DeliveryRegistrationForm";
import { REGISTRATION } from "@/lib/registration";

export const metadata: Metadata = { title: `Register as ${REGISTRATION["direct-delivery-person"].title.toLowerCase()}` };

export default function Page() {
  return <DeliveryRegistrationForm type="direct-delivery-person" />;
}
