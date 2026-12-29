"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowDown, FaArrowUp, FaEye, FaEyeSlash, FaPen, FaPlus, FaStar, FaTrash } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { Menu, MenuCategory, MenuItem } from "@/lib/types";
import { VENDOR_API } from "@/lib/vendor";
import { FoodTypeMark } from "../ProductCard";
import { PageLoader, Spinner } from "../Spinner";
import MenuItemForm from "./MenuItemForm";

const MENU_API = `${VENDOR_API}/menu`;

function StockSwitch({ on, busy, onToggle, label }: { on: boolean; busy: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={on ? "In stock - click to mark sold out" : "Sold out - click to mark in stock"}
      onClick={onToggle}
      disabled={busy}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-green-500" : "bg-gray-300"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-5" : "left-0.5"}`} />
    </button>
  );
}

function CategoryForm({ category, onSaved, onCancel }: { category?: MenuCategory; onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Enter a category name.");
      return;
    }
    setSaving(true);
    try {
      await api(category ? `${MENU_API}/categories/${category.id}` : `${MENU_API}/categories`, {
        method: category ? "PUT" : "POST",
        body: { name: name.trim(), description: description.trim() || undefined },
      });
      toast.success(category ? "Category updated" : "Category added");
      onSaved();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      toast.error(
        code === "MENU_CATEGORY_ALREADY_EXISTS" ? "A category with this name already exists." : code === "LIMIT_REACHED" ? "You can have up to 50 categories." : errorMessage(err),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <label className="flex-1 text-sm">
        <span className="label">Category name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="input h-10" placeholder="Starters" autoFocus />
      </label>
      <label className="flex-[2] text-sm">
        <span className="label">Description</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className="input h-10" placeholder="Optional" />
      </label>
      <button disabled={saving} className="btn-primary h-10 bg-orange-500 text-sm hover:bg-orange-600">
        {saving && <Spinner className="h-4 w-4" />} {category ? "Save" : "Add"}
      </button>
      <button type="button" onClick={onCancel} className="btn-outline h-10 text-sm">
        Cancel
      </button>
    </form>
  );
}

export default function VendorMenu() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<string | "new" | null>(null);
  const [itemForm, setItemForm] = useState<{ categoryId: string; item?: MenuItem } | null>(null);

  const reload = async () => {
    try {
      setMenu(await api<Menu>(MENU_API));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  useEffect(() => {
    api<Menu>(MENU_API)
      .then(setMenu)
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (!menu) return <PageLoader label="Loading menu..." />;

  const categories = [...menu.categories].sort((a, b) => a.displayOrder - b.displayOrder);

  const run = async (key: string, fn: () => Promise<unknown>, success?: string) => {
    setBusy(key);
    try {
      await fn();
      if (success) toast.success(success);
      await reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(code === "MENU_CATEGORY_NOT_EMPTY" ? "Move or delete the dishes in this category first." : errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const move = (index: number, delta: number) => {
    const ids = categories.map((c) => c.id);
    const target = index + delta;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void run(`move-${ids[target]}`, () => api(`${MENU_API}/categories/order`, { method: "PUT", body: { ids } }));
  };

  const toggleCategoryVisibility = (c: MenuCategory) =>
    run(
      `cat-${c.id}`,
      () => api(`${MENU_API}/categories/${c.id}`, { method: "PUT", body: { name: c.name, description: c.description ?? undefined, active: !(c.active ?? true) } }),
      c.active === false ? "Category shown on the menu" : "Category hidden from customers",
    );

  const deleteCategory = (c: MenuCategory) => {
    if (!window.confirm(`Delete the category "${c.name}"?`)) return;
    void run(`cat-${c.id}`, () => api(`${MENU_API}/categories/${c.id}`, { method: "DELETE" }), "Category deleted");
  };

  const toggleItemStock = (i: MenuItem) =>
    run(`item-${i.id}`, () => api(`${MENU_API}/items/${i.id}/stock`, { method: "PATCH", body: { inStock: !i.inStock } }), i.inStock ? `${i.name} marked sold out` : `${i.name} back in stock`);

  const toggleVariantStock = (i: MenuItem, variantId: string, inStock: boolean) =>
    run(`var-${variantId}`, () => api(`${MENU_API}/items/${i.id}/variants/${variantId}/stock`, { method: "PATCH", body: { inStock: !inStock } }));

  const deleteItem = (i: MenuItem) => {
    if (!window.confirm(`Delete "${i.name}" from your menu?`)) return;
    void run(`item-${i.id}`, () => api(`${MENU_API}/items/${i.id}`, { method: "DELETE" }), "Dish deleted");
  };

  const totalItems = categories.reduce((n, c) => n + (c.items?.length ?? 0), 0);
  const soldOut = categories.reduce((n, c) => n + (c.items ?? []).filter((i) => !i.inStock).length, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Menu</h1>
          <p className="text-sm text-gray-500">
            {categories.length} {categories.length === 1 ? "category" : "categories"} · {totalItems} {totalItems === 1 ? "dish" : "dishes"}{soldOut > 0 && ` · ${soldOut} sold out`}
          </p>
        </div>
        {editingCategory !== "new" && (
          <button onClick={() => setEditingCategory("new")} className="btn-primary h-10 bg-orange-500 text-sm hover:bg-orange-600">
            <FaPlus /> Add category
          </button>
        )}
      </div>

      {editingCategory === "new" && (
        <CategoryForm
          onCancel={() => setEditingCategory(null)}
          onSaved={() => {
            setEditingCategory(null);
            void reload();
          }}
        />
      )}

      {categories.length === 0 && editingCategory !== "new" && (
        <div className="card py-12 text-center text-gray-500">
          <p>Your menu is empty. Start with a category such as &quot;Starters&quot; or &quot;Main course&quot;.</p>
        </div>
      )}

      {categories.map((c, index) => {
        const hidden = c.active === false;
        const items = [...(c.items ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
        return (
          <section key={c.id} className={`card space-y-3 ${hidden ? "opacity-70" : ""}`}>
            {editingCategory === c.id ? (
              <CategoryForm
                category={c}
                onCancel={() => setEditingCategory(null)}
                onSaved={() => {
                  setEditingCategory(null);
                  void reload();
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                    {c.name}
                    <span className="text-sm font-normal text-gray-500">({items.length})</span>
                    {hidden && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-600">Hidden</span>}
                  </h2>
                  {c.description && <p className="text-sm text-gray-500">{c.description}</p>}
                </div>
                {busy?.endsWith(c.id) && <Spinner className="h-4 w-4 text-orange-500" />}
                <div className="flex items-center gap-1 text-gray-500">
                  <button onClick={() => move(index, -1)} disabled={index === 0 || !!busy} aria-label="Move category up" className="rounded p-2 hover:bg-gray-100 disabled:opacity-30">
                    <FaArrowUp />
                  </button>
                  <button
                    onClick={() => move(index, 1)}
                    disabled={index === categories.length - 1 || !!busy}
                    aria-label="Move category down"
                    className="rounded p-2 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <FaArrowDown />
                  </button>
                  <button onClick={() => toggleCategoryVisibility(c)} disabled={!!busy} aria-label={hidden ? "Show category" : "Hide category"} className="rounded p-2 hover:bg-gray-100">
                    {hidden ? <FaEye /> : <FaEyeSlash />}
                  </button>
                  <button onClick={() => setEditingCategory(c.id)} aria-label="Edit category" className="rounded p-2 hover:bg-gray-100">
                    <FaPen />
                  </button>
                  <button onClick={() => deleteCategory(c)} disabled={!!busy} aria-label="Delete category" className="rounded p-2 hover:bg-red-50 hover:text-red-600">
                    <FaTrash />
                  </button>
                </div>
              </div>
            )}

            <ul className="divide-y divide-gray-100">
              {items.map((i) =>
                itemForm?.item?.id === i.id ? (
                  <li key={i.id} className="py-3">
                    <MenuItemForm
                      item={i}
                      categories={categories}
                      defaultCategoryId={c.id}
                      onCancel={() => setItemForm(null)}
                      onSaved={() => {
                        setItemForm(null);
                        void reload();
                      }}
                    />
                  </li>
                ) : (
                  <li key={i.id} className={`flex flex-wrap items-center gap-3 py-3 ${i.active === false ? "opacity-60" : ""}`}>
                    {i.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
                      <img src={i.imageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-gray-50 text-2xl" aria-hidden>
                        🍛
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                        <FoodTypeMark foodType={i.foodType} /> {i.name}
                        {i.bestseller && <FaStar className="h-3 w-3 text-orange-500" title="Bestseller" />}
                        {i.active === false && <span className="text-xs font-normal text-gray-500">(not listed)</span>}
                      </p>
                      <p className="text-sm text-gray-600">
                        {i.variants?.length
                          ? i.variants.map((v) => `${v.name} ${formatPrice(v.price)}`).join(" · ")
                          : formatPrice(i.price)}
                        {i.preparationMinutes ? <span className="text-gray-400"> · {i.preparationMinutes} min</span> : null}
                      </p>
                      {i.variants?.length > 1 && (
                        <div className="mt-1 flex flex-wrap gap-3">
                          {i.variants.map((v) => (
                            <span key={v.id} className="flex items-center gap-1.5 text-xs text-gray-600">
                              <StockSwitch on={v.inStock} busy={busy === `var-${v.id}`} onToggle={() => toggleVariantStock(i, v.id, v.inStock)} label={`${i.name} ${v.name} in stock`} />
                              {v.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold ${i.inStock ? "text-green-700" : "text-red-600"}`}>{i.inStock ? "In stock" : "Sold out"}</span>
                      <StockSwitch on={i.inStock} busy={busy === `item-${i.id}`} onToggle={() => toggleItemStock(i)} label={`${i.name} in stock`} />
                      <button onClick={() => setItemForm({ categoryId: c.id, item: i })} aria-label={`Edit ${i.name}`} className="rounded p-2 text-gray-500 hover:bg-gray-100">
                        <FaPen />
                      </button>
                      <button onClick={() => deleteItem(i)} disabled={!!busy} aria-label={`Delete ${i.name}`} className="rounded p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
                        <FaTrash />
                      </button>
                    </div>
                  </li>
                ),
              )}
            </ul>

            {itemForm && !itemForm.item && itemForm.categoryId === c.id ? (
              <MenuItemForm
                categories={categories}
                defaultCategoryId={c.id}
                onCancel={() => setItemForm(null)}
                onSaved={() => {
                  setItemForm(null);
                  void reload();
                }}
              />
            ) : (
              <button onClick={() => setItemForm({ categoryId: c.id })} className="text-sm font-medium text-orange-600 hover:underline">
                <FaPlus className="mr-1 inline h-3 w-3" /> Add dish to {c.name}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
