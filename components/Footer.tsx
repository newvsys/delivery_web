import Link from "next/link";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Explore",
    links: [
      { href: "/", label: "Insta Grocery" },
      { href: "/food", label: "Insta Food" },
      { href: "/cart", label: "Grocery cart" },
      { href: "/food/cart", label: "Food cart" },
      { href: "/orders", label: "Grocery orders" },
      { href: "/food/orders", label: "Food orders" },
    ],
  },
  {
    title: "Partner with us",
    links: [
      { href: "/join/food-vendor", label: "Register your hotel / restaurant" },
      { href: "/join/fulfilment-center", label: "Open a grocery fulfilment center" },
      { href: "/join/delivery-partner", label: "Become a delivery partner" },
      { href: "/join/direct-delivery-person", label: "Ride with us" },
    ],
  },
  {
    title: "Your account",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/register", label: "Sign up" },
      { href: "/account", label: "My account" },
      { href: "/account/addresses", label: "Saved addresses" },
      { href: "/forgot-password", label: "Forgot password" },
    ],
  },
];

export default function Footer() {
  const half = Math.ceil(APP_NAME.length / 2);

  return (
    <footer className="mt-8 border-t border-orange-100 bg-gradient-to-r from-orange-50 via-rose-50 to-indigo-50 pb-24 pt-12 text-gray-500">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link href="/" className="inline-flex flex-col leading-none">
          <span className="text-3xl font-extrabold tracking-tight">
            <span className="text-orange-400">{APP_NAME.slice(0, half)}</span>
            <span className="text-indigo-500">{APP_NAME.slice(half)}</span>
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-gray-500">{APP_TAGLINE}</span>
        </Link>

        <nav aria-label="Footer" className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-gray-900">{col.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:text-gray-900 hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <hr className="mt-10 border-orange-200" />
        <p className="py-5 text-xs">
          &copy; {APP_NAME}. {APP_TAGLINE}. All trademarks are properties of their respective owners.
        </p>
      </div>
    </footer>
  );
}
