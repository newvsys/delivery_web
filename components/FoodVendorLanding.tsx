import Link from "next/link";
import { FaCircleCheck, FaEnvelopeOpenText, FaMotorcycle, FaUsers } from "react-icons/fa6";
import { APP_NAME } from "@/lib/config";

export const REGISTER_HREF = "/join/food-vendor/register";

const READY: { label: string; note?: React.ReactNode }[] = [
  { label: "PAN card" },
  { label: "GST number, if applicable" },
  {
    label: "FSSAI license",
    note: (
      <>
        Don&apos;t have a FSSAI license?{" "}
        <a
          href="https://foscos.fssai.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-blue-600 hover:underline"
        >
          Apply here.
        </a>
      </>
    ),
  },
  {
    label: "Menu and profile food image",
    note: "Outlet logo and a cover photo of your food.",
  },
  { label: "Bank account details" },
];

const BENEFITS = [
  {
    icon: <FaUsers />,
    title: "Attract new customers",
    text: `Reach people ordering food near you on ${APP_NAME}.`,
  },
  {
    icon: <FaMotorcycle />,
    title: "Doorstep delivery convenience",
    text: "Get your orders delivered through our trained delivery partners.",
  },
  {
    icon: <FaEnvelopeOpenText />,
    title: "Onboarding support",
    text: "Our team reviews your details and documents and helps you get live.",
  },
];

const FAQS = [
  {
    q: "What do I need to register my restaurant?",
    a: "A mobile number for OTP verification, your PAN, FSSAI licence number and expiry date, and your outlet address with its location on the map. GSTIN, bank account details, logo, cover photo and menu are optional at sign-up.",
  },
  {
    q: "What happens after I register?",
    a: "Our team reviews your details and documents. Meanwhile you can set up your menu and outlet from your restaurant dashboard, and you can start taking orders once you are approved.",
  },
  {
    q: "Can I register more than one outlet?",
    a: "Yes. Each outlet is registered as a separate account with its own e-mail address and mobile number.",
  },
  {
    q: "Is a GST number mandatory?",
    a: "No. Add your GSTIN only if it applies to your business.",
  },
];

export default function FoodVendorLanding() {
  return (
    <div className="-mx-4 -my-6 sm:-mx-6 lg:-mx-10">
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-gray-900 via-gray-800 to-orange-900 px-4 pb-16 pt-20 text-center text-white">
        <div className="pointer-events-none absolute inset-0 -z-10 select-none overflow-hidden text-7xl opacity-10" aria-hidden>
          <div className="flex flex-wrap justify-around gap-10 p-6">
            {["🍛", "🥗", "🍕", "🍜", "🥘", "🍔", "🍰", "🥤", "🍗", "🥞", "🌯", "🍨"].map((e) => (
              <span key={e}>{e}</span>
            ))}
          </div>
        </div>
        <h1 className="mx-auto max-w-xl text-3xl font-bold leading-tight sm:text-4xl">
          Partner with {APP_NAME} and grow your business
        </h1>
        <Link
          href={REGISTER_HREF}
          className="mt-8 inline-block rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-blue-700"
        >
          Register your restaurant
        </Link>

        <div className="mx-auto mt-10 max-w-2xl rounded-xl bg-white p-6 text-left text-gray-900 shadow-xl sm:p-8">
          <h2 className="text-lg font-semibold">Get started: It only takes 10 minutes</h2>
          <p className="text-sm text-gray-500">Please keep these documents and details ready for a smooth sign-up.</p>
          <ul className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            {READY.map((r) => (
              <li key={r.label} className="flex items-start gap-2.5">
                <FaCircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                <div>
                  <p className="font-medium">{r.label}</p>
                  {r.note && <p className="text-xs text-gray-500">{r.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-14">
        <h2 className="flex items-center gap-4 text-center text-xl font-semibold text-gray-900 before:h-px before:flex-1 before:bg-gray-300 after:h-px after:flex-1 after:bg-gray-300">
          Why should you partner with {APP_NAME}?
        </h2>
        <div className="mt-10 grid gap-8 text-center sm:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="space-y-2">
              <span className="text-2xl text-blue-600" aria-hidden>
                <span className="inline-block">{b.icon}</span>
              </span>
              <h3 className="font-semibold text-gray-900">{b.title}</h3>
              <p className="text-sm text-gray-500">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-blue-50/60 px-4 py-14">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-xl font-semibold text-gray-900">Frequently asked questions</h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-gray-200 bg-white px-5 py-4">
                <summary className="cursor-pointer list-none font-medium text-gray-900 marker:hidden">{f.q}</summary>
                <p className="mt-2 text-sm text-gray-600">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              href={REGISTER_HREF}
              className="inline-block rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Register your restaurant
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
