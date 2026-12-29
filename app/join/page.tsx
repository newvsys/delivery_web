import type { Metadata } from "next";
import Link from "next/link";
import { REGISTRATION, type DeliveryRegistrationType } from "@/lib/registration";

export const metadata: Metadata = { title: "Partner with us" };

const ORDER: DeliveryRegistrationType[] = [
  "food-vendor",
  "fulfilment-center",
  "delivery-partner",
  "delivery-person",
  "direct-delivery-person",
];

export default function JoinPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-600 to-blue-600 p-8 text-white shadow-xl">
        <h1 className="text-3xl font-extrabold">Partner with us</h1>
        <p className="mt-2 max-w-2xl text-blue-100">
          List your hotel on Insta Food, run an Insta Grocery dark store, or earn by delivering groceries and food in your city. Choose an option, verify your
          mobile number and submit your details. Our team reviews every registration before you can start.
        </p>
      </section>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ORDER.map((type) => {
          const r = REGISTRATION[type];
          return (
            <Link
              key={type}
              href={`/join/${type}`}
              className="card flex flex-col gap-3 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
            >
              <span className="text-4xl" aria-hidden>
                {r.icon}
              </span>
              <div>
                <h2 className="text-lg font-bold text-gray-900">{r.title}</h2>
                <p className="text-sm font-medium text-blue-600">{r.short}</p>
              </div>
              <p className="flex-1 text-sm text-gray-600">{r.description}</p>
              <span className="btn-primary h-10 text-sm">Register</span>
            </Link>
          );
        })}
      </div>
      <p className="text-center text-sm text-gray-500">
        Already registered? Approval status, menus, stock and deliveries are managed in the partner apps.
      </p>
    </div>
  );
}
