"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FaChevronRight } from "react-icons/fa6";
import { api } from "@/lib/api";
import type { FoodItemSearchResult, PageResponse } from "@/lib/types";

interface Dish {
  label: string;
  q: string;
  emoji: string;
}

// Popular dishes; only the ones actually served near the selected location are shown.
const DISHES: Dish[] = [
  { label: "Biryani", q: "biryani", emoji: "🍛" },
  { label: "Chicken", q: "chicken", emoji: "🍗" },
  { label: "Veg Meal", q: "meal", emoji: "🍚" },
  { label: "Pizza", q: "pizza", emoji: "🍕" },
  { label: "Fried Rice", q: "fried rice", emoji: "🍳" },
  { label: "Thali", q: "thali", emoji: "🥘" },
  { label: "Dosa", q: "dosa", emoji: "🥞" },
  { label: "Idli", q: "idli", emoji: "🍙" },
  { label: "Parotta", q: "parotta", emoji: "🫓" },
  { label: "Burger", q: "burger", emoji: "🍔" },
  { label: "Noodles", q: "noodles", emoji: "🍜" },
  { label: "Sandwich", q: "sandwich", emoji: "🥪" },
  { label: "Shawarma", q: "shawarma", emoji: "🌯" },
  { label: "Cake", q: "cake", emoji: "🍰" },
  { label: "Ice Cream", q: "ice cream", emoji: "🍨" },
  { label: "Juice", q: "juice", emoji: "🥤" },
];

interface Available extends Dish {
  imageUrl?: string | null;
}

export default function FoodInspiration({
  lat,
  lng,
  vegOnly,
  selected,
}: {
  lat: number;
  lng: number;
  vegOnly: boolean;
  selected: string;
}) {
  const key = `${lat},${lng},${vegOnly}`;
  const [state, setState] = useState<{ key: string; dishes: Available[] } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      DISHES.map((d) =>
        api<PageResponse<FoodItemSearchResult>>("/v1/catalog/food-items/search", {
          auth: false,
          signal: controller.signal,
          query: { q: d.q, latitude: lat, longitude: lng, vegOnly: vegOnly || undefined, page: 0, size: 5 },
        })
          .then((res): Available | null =>
            res.content.length === 0
              ? null
              : { ...d, imageUrl: res.content.find((r) => r.item.imageUrl)?.item.imageUrl ?? null },
          )
          .catch(() => null),
      ),
    ).then((list) => {
      if (!controller.signal.aborted) setState({ key, dishes: list.filter((d): d is Available => d !== null) });
    });
    return () => controller.abort();
  }, [key, lat, lng, vegOnly]);

  const dishes = state && state.key === key ? state.dishes : null;
  if (dishes && dishes.length === 0) return null;

  return (
    <section className="-mx-4 bg-gray-50 px-4 py-6 sm:mx-0 sm:rounded-2xl sm:px-6">
      <h2 className="text-xl font-bold text-gray-900">Inspiration for your first order</h2>
      <div className="relative mt-4">
        <div ref={scroller} className="flex gap-6 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {dishes
            ? dishes.map((d) => (
                <Link
                  key={d.q}
                  href={selected.toLowerCase() === d.q ? "/food" : `/food?q=${encodeURIComponent(d.q)}`}
                  className="group flex w-24 shrink-0 flex-col items-center gap-2 sm:w-28"
                >
                  <span
                    className={`relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-5xl shadow-sm ring-2 transition group-hover:scale-105 sm:h-28 sm:w-28 ${
                      selected.toLowerCase() === d.q ? "ring-orange-500" : "ring-transparent"
                    }`}
                  >
                    {d.imageUrl ? (
                      <Image src={d.imageUrl} alt={d.label} fill sizes="112px" className="object-cover" />
                    ) : (
                      <span aria-hidden>{d.emoji}</span>
                    )}
                  </span>
                  <span className="text-sm font-medium text-gray-700">{d.label}</span>
                </Link>
              ))
            : Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex w-24 shrink-0 flex-col items-center gap-2 sm:w-28">
                  <div className="h-24 w-24 animate-pulse rounded-full bg-gray-200 sm:h-28 sm:w-28" />
                  <div className="h-3 w-16 animate-pulse rounded bg-gray-200" />
                </div>
              ))}
        </div>
        {dishes && dishes.length > 5 && (
          <button
            type="button"
            aria-label="Scroll right"
            onClick={() => scroller.current?.scrollBy({ left: 320 })}
            className="absolute right-0 top-10 flex h-8 w-8 items-center justify-center rounded-full bg-white text-gray-700 shadow-md hover:bg-gray-100"
          >
            <FaChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </section>
  );
}
