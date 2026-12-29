"use client";

import { useEffect } from "react";
import { Toaster } from "react-hot-toast";
import { useAuth } from "@/store/auth";
import { useCart, useFoodCart } from "@/store/cart";

export default function Providers({ children }: { children: React.ReactNode }) {
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const bootstrap = useAuth((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    // Carts exist only for customers; admins and other roles would get 403.
    const customer = status === "authenticated" && user?.role === "CUSTOMER";
    for (const store of [useCart, useFoodCart]) {
      if (customer) store.getState().load().catch(() => undefined);
      else if (status !== "loading") store.getState().reset();
    }
  }, [status, user?.role]);

  return (
    <>
      {children}
      <Toaster position="top-center" toastOptions={{ duration: 3500 }} />
    </>
  );
}
