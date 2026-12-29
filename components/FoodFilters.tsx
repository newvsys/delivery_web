"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FaChevronDown } from "react-icons/fa6";

export type Sort = "DISTANCE" | "DELIVERY_TIME";

const pill = (active: boolean) =>
  `flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm transition ${
    active ? "border-orange-500 bg-orange-50 text-orange-600" : "border-gray-300 bg-white text-gray-700 hover:border-gray-400"
  }`;

function Popover({
  label,
  count,
  active,
  align = "left",
  children,
}: {
  label: string;
  count?: number;
  active?: boolean;
  align?: "left" | "right";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" className={pill(active ?? !!count)} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
        {!!count && <span className="rounded-full bg-orange-500 px-1.5 text-xs font-semibold text-white">{count}</span>}
        <FaChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          className={`absolute top-11 z-30 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-lg ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export default function FoodFilters({
  vegOnly,
  onVegOnly,
  openNow,
  onOpenNow,
  sort,
  onSort,
  cuisines,
  cuisineOptions,
  onCuisines,
}: {
  vegOnly: boolean;
  onVegOnly: (v: boolean) => void;
  openNow: boolean;
  onOpenNow: (v: boolean) => void;
  sort: Sort;
  onSort: (s: Sort) => void;
  cuisines: string[];
  cuisineOptions: string[];
  onCuisines: (c: string[]) => void;
}) {
  const toggle = (c: string) => onCuisines(cuisines.includes(c) ? cuisines.filter((x) => x !== c) : [...cuisines, c]);
  const sortOptions = [
    ["DISTANCE", "Distance"],
    ["DELIVERY_TIME", "Delivery time"],
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={pill(openNow)} aria-pressed={openNow} onClick={() => onOpenNow(!openNow)}>
        Open now
      </button>

      <button type="button" className={pill(vegOnly)} aria-pressed={vegOnly} onClick={() => onVegOnly(!vegOnly)}>
        <span className="inline-block h-3 w-3 rounded-sm border border-green-600 p-px">
          <span className="block h-full w-full rounded-full bg-green-600" />
        </span>
        Pure Veg
      </button>

      <Popover label="Cuisines" count={cuisines.length}>
        {cuisineOptions.length === 0 ? (
          <p className="text-sm text-gray-500">No cuisines available.</p>
        ) : (
          <>
            <div className="max-h-60 space-y-0.5 overflow-y-auto text-sm">
              {cuisineOptions.map((c) => (
                <label key={c} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 hover:bg-gray-50">
                  <input type="checkbox" checked={cuisines.includes(c)} onChange={() => toggle(c)} className="h-4 w-4 accent-orange-500" />
                  {c}
                </label>
              ))}
            </div>
            {cuisines.length > 0 && (
              <button type="button" onClick={() => onCuisines([])} className="mt-2 text-sm font-medium text-orange-600 hover:underline">
                Clear all
              </button>
            )}
          </>
        )}
      </Popover>

      <div className="ml-auto">
        <Popover label={`Sort by: ${sortOptions.find(([v]) => v === sort)?.[1]}`} active={sort !== "DISTANCE"} align="right">
          <div className="space-y-1 text-sm">
            {sortOptions.map(([value, text]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 hover:bg-gray-50">
                <input type="radio" name="food-sort" checked={sort === value} onChange={() => onSort(value)} className="h-4 w-4 accent-orange-500" />
                {text}
              </label>
            ))}
          </div>
        </Popover>
      </div>
    </div>
  );
}
