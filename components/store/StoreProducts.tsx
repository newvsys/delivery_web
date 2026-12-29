"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FaMinus, FaPen, FaPlus, FaTrash } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { humanize } from "@/lib/registration";
import { CATALOG_API, categoryOptions, type StockStatus, type StoreProduct } from "@/lib/store";
import type { GroceryCategory, PageResponse } from "@/lib/types";
import { Pager } from "../admin/ui";
import { FoodTypeMark, ProductImage } from "../ProductCard";
import { PageLoader, Spinner } from "../Spinner";
import ProductForm from "./ProductForm";
import { useStoreCenter } from "./StoreShell";

const STOCK_FILTERS: [StockStatus | "", string][] = [
  ["", "All stock"],
  ["IN_STOCK", "In stock"],
  ["LOW_STOCK", "Low stock"],
  ["OUT_OF_STOCK", "Out of stock"],
];

interface Loaded {
  key: string;
  page?: PageResponse<StoreProduct>;
  error?: string;
}

function StockCell({ p, onChange }: { p: StoreProduct; onChange: (updated: StoreProduct) => void }) {
  const [busy, setBusy] = useState(false);
  const update = async (body: { adjustBy?: number; quantity?: number }) => {
    setBusy(true);
    try {
      onChange(await api<StoreProduct>(`${CATALOG_API}/products/${p.id}/stock`, { method: "PATCH", body }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const setExact = () => {
    const v = window.prompt(`Stock on hand for ${p.name}:`, String(p.stockQuantity));
    if (v === null) return;
    const q = Number(v);
    if (!Number.isInteger(q) || q < 0) {
      toast.error("Enter a whole number, 0 or more.");
      return;
    }
    void update({ quantity: q });
  };
  return (
    <div className="flex items-center gap-1">
      <button onClick={() => update({ adjustBy: -1 })} disabled={busy || p.stockQuantity <= 0} aria-label={`Remove one ${p.name}`} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30">
        <FaMinus className="h-3 w-3" />
      </button>
      <button
        onClick={setExact}
        disabled={busy}
        title="Set exact stock"
        className={`min-w-12 rounded px-2 py-1 text-center font-semibold ${!p.inStock ? "bg-red-50 text-red-700" : p.lowStock ? "bg-amber-50 text-amber-700" : "text-gray-900"}`}
      >
        {busy ? <Spinner className="h-3 w-3" /> : p.stockQuantity}
      </button>
      <button onClick={() => update({ adjustBy: 1 })} disabled={busy} aria-label={`Add one ${p.name}`} className="rounded p-1.5 text-gray-500 hover:bg-gray-100">
        <FaPlus className="h-3 w-3" />
      </button>
    </div>
  );
}

export default function StoreProducts() {
  const router = useRouter();
  const params = useSearchParams();
  const { profile } = useStoreCenter();
  const q = params.get("q") ?? "";
  const categoryId = params.get("categoryId") ?? "";
  const stockStatus = params.get("stockStatus") ?? "";
  const page = Number(params.get("page") ?? 0);

  const [categories, setCategories] = useState<GroceryCategory[] | null>(null);
  const [state, setState] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState(q);
  const [editing, setEditing] = useState<StoreProduct | "new" | null>(null);
  const [bulk, setBulk] = useState<Record<string, string> | null>(null);
  const [savingBulk, setSavingBulk] = useState(false);
  const key = JSON.stringify([q, categoryId, stockStatus, page]);

  useEffect(() => {
    api<GroceryCategory[]>(`${CATALOG_API}/categories`)
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const [qq, cat, st, pg] = JSON.parse(key) as [string, string, string, number];
    api<PageResponse<StoreProduct>>(`${CATALOG_API}/products`, {
      query: { q: qq.length >= 2 ? qq : undefined, categoryId: cat || undefined, stockStatus: st || undefined, page: pg, size: 25 },
    })
      .then((res) => setState({ key, page: res }))
      .catch((e) => setState({ key, error: errorMessage(e) }));
  }, [key, tick]);

  const current = state?.key === key ? state : null;
  const options = useMemo(() => categoryOptions(categories ?? []), [categories]);
  const categoryName = useMemo(() => Object.fromEntries(options.map((o) => [o.id, o.label])), [options]);
  const storage = { chilled: Boolean(profile?.center.hasChilledStorage), frozen: Boolean(profile?.center.hasFrozenStorage) };

  const go = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === "") next.delete(k);
      else next.set(k, String(v));
    }
    if (!("page" in patch)) next.delete("page");
    router.push(`/store/products?${next.toString()}`);
  };

  const replace = (p: StoreProduct) =>
    setState((st) => (st?.page ? { ...st, page: { ...st.page, content: st.page.content.map((x) => (x.id === p.id ? p : x)) } } : st));

  const remove = async (p: StoreProduct) => {
    if (!window.confirm(`Delete ${p.name} (${p.sku})?`)) return;
    try {
      await api(`${CATALOG_API}/products/${p.id}`, { method: "DELETE" });
      toast.success("Product deleted");
      setTick((t) => t + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const saveBulk = async () => {
    if (!bulk || !current?.page) return;
    const items = current.page.content
      .filter((p) => bulk[p.id] !== undefined && bulk[p.id] !== String(p.stockQuantity))
      .map((p) => ({ productId: p.id, quantity: Number(bulk[p.id]) }));
    if (items.some((i) => !Number.isInteger(i.quantity) || i.quantity < 0)) {
      toast.error("Stock must be whole numbers, 0 or more.");
      return;
    }
    if (!items.length) {
      setBulk(null);
      return;
    }
    setSavingBulk(true);
    try {
      // All or nothing: either every line is saved or none.
      const updated = await api<StoreProduct[]>(`${CATALOG_API}/stock`, { method: "PUT", body: { items } });
      updated.forEach(replace);
      toast.success(`Stock updated for ${updated.length} product(s)`);
      setBulk(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSavingBulk(false);
    }
  };

  if (!categories) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Products &amp; stock</h1>
        <div className="flex gap-2">
          {current?.page && current.page.content.length > 0 && !bulk && (
            <button onClick={() => setBulk(Object.fromEntries(current.page!.content.map((p) => [p.id, String(p.stockQuantity)])))} className="btn-outline h-10 text-sm">
              Bulk edit stock
            </button>
          )}
          {editing !== "new" && (
            <button onClick={() => setEditing("new")} disabled={!options.length} title={!options.length ? "Create a category first" : undefined} className="btn-primary h-10 text-sm">
              <FaPlus /> Add product
            </button>
          )}
        </div>
      </div>

      {!options.length && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Create a category under Categories before adding products.</p>}

      {editing === "new" && (
        <ProductForm
          categories={categories}
          storage={storage}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setTick((t) => t + 1);
          }}
        />
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: search.trim() });
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, brand or SKU" aria-label="Search products" className="input h-10 w-64" />
        <select value={categoryId} onChange={(e) => go({ categoryId: e.target.value })} aria-label="Category" className="input h-10 w-56">
          <option value="">All categories</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <select value={stockStatus} onChange={(e) => go({ stockStatus: e.target.value })} aria-label="Stock" className="input h-10 w-40">
          {STOCK_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button className="btn-outline h-10 text-sm">Search</button>
      </form>

      {bulk && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-blue-50 p-3 text-sm">
          <span className="flex-1 text-blue-900">Type the counted stock for each product on this page, then save all at once.</span>
          <button onClick={saveBulk} disabled={savingBulk} className="btn-primary h-9 text-sm">
            {savingBulk && <Spinner className="h-4 w-4" />} Save stock
          </button>
          <button onClick={() => setBulk(null)} className="btn-outline h-9 text-sm">
            Cancel
          </button>
        </div>
      )}

      {!current ? (
        <PageLoader />
      ) : current.error ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{current.error}</p>
      ) : current.page!.content.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">No products match.</div>
      ) : (
        <>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {current.page!.content.map((p) =>
                  editing !== "new" && editing?.id === p.id ? (
                    <tr key={p.id}>
                      <td colSpan={5} className="p-3">
                        <ProductForm
                          product={p}
                          categories={categories}
                          storage={storage}
                          onCancel={() => setEditing(null)}
                          onSaved={(saved) => {
                            setEditing(null);
                            replace(saved);
                          }}
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={p.id} className={p.active ? "" : "opacity-60"}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-white">
                            <ProductImage src={p.imageUrl} alt="" sizes="48px" />
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-semibold text-gray-900">
                              <FoodTypeMark foodType={p.foodType} /> {p.name}
                              {!p.active && <span className="text-xs font-normal text-gray-500">(hidden)</span>}
                            </p>
                            <p className="text-xs text-gray-500">
                              {[p.brand, p.packSize, `SKU ${p.sku}`, p.storageType !== "AMBIENT" && humanize(p.storageType)].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">{categoryName[p.categoryId] ?? "-"}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold">{formatPrice(p.price)}</span>
                        {p.mrp != null && p.mrp > p.price && <span className="block text-xs text-gray-400 line-through">{formatPrice(p.mrp)}</span>}
                      </td>
                      <td className="px-4 py-3">
                        {bulk ? (
                          <input
                            type="number"
                            min={0}
                            value={bulk[p.id] ?? ""}
                            onChange={(e) => setBulk((b) => ({ ...(b ?? {}), [p.id]: e.target.value }))}
                            aria-label={`Stock for ${p.name}`}
                            className={`input h-9 w-24 ${bulk[p.id] !== String(p.stockQuantity) ? "border-blue-500 bg-blue-50" : ""}`}
                          />
                        ) : (
                          <>
                            <StockCell p={p} onChange={replace} />
                            {p.lowStock && p.inStock && <span className="text-xs text-amber-600">Low (alert at {p.lowStockThreshold})</span>}
                            {!p.inStock && <span className="text-xs text-red-600">Out of stock</span>}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} className="rounded p-2 text-gray-500 hover:bg-gray-100">
                            <FaPen />
                          </button>
                          <button onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="rounded p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <Pager page={current.page!.page} totalPages={current.page!.totalPages} totalElements={current.page!.totalElements} onPage={(p) => go({ page: p })} />
        </>
      )}
    </div>
  );
}
