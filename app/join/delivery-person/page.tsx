import type { Metadata } from "next";
import DeliveryRegistrationForm from "@/components/DeliveryRegistrationForm";
import { REGISTRATION } from "@/lib/registration";

export const metadata: Metadata = { title: `Register as ${REGISTRATION["delivery-person"].title.toLowerCase()}` };

export default function Page() {
  return <DeliveryRegistrationForm type="delivery-person" />;
}
