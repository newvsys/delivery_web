"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaEye, FaEyeSlash, FaPen, FaPlus, FaTrash, FaUpload } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { CATALOG_API } from "@/lib/store";
import type { GroceryCategory } from "@/lib/types";
import { PageLoader, Spinner } from "../Spinner";
import { uploadGroceryImage } from "./ProductForm";

const API = `${CATALOG_API}/categories`;

function CategoryForm({
  category,
  parentId,
  onSaved,
  onCancel,
}: {
  category?: GroceryCategory;
  parentId?: string | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [displayOrder, setDisplayOrder] = useState(category ? String(category.displayOrder) : "");
  const [image, setImage] = useState<{ url?: string | null; fileId?: string }>({ url: category?.imageUrl });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const stored = await uploadGroceryImage(file);
      setImage({ url: stored.url, fileId: stored.fileId });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Enter a category name.");
      return;
    }
    setSaving(true);
    try {
      await api(category ? `${API}/${category.id}` : API, {
        method: category ? "PUT" : "POST",
        body: {
          parentId: (category ? category.parentId : parentId) ?? undefined,
          name: name.trim(),
          description: description.trim() || undefined,
          displayOrder: displayOrder.trim() ? Number(displayOrder) : undefined,
          active: category ? category.active : undefined,
          // A new fileId replaces the image; omitted keeps the current one.
          imageFileId: image.fileId,
        },
      });
      toast.success(category ? "Category updated" : "Category added");
      onSaved();
    } catch (err) {
      toast.error(err instanceof ApiError && err.code === "GROCERY_CATEGORY_ALREADY_EXISTS" ? "A category with this name already exists here." : errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:grid-cols-[1fr_2fr_110px]">
      <label className="text-sm">
        <span className="label">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="input h-10" placeholder={parentId ? "Milk" : "Dairy & Bakery"} autoFocus />
      </label>
      <label className="text-sm">
        <span className="label">Description</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className="input h-10" placeholder="Optional" />
      </label>
      <label className="text-sm">
        <span className="label">Order</span>
        <input type="number" min={0} max={10000} value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} className="input h-10" placeholder="End" />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
        {image.url && (
          // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
          <img src={image.url} alt="" className="h-10 w-10 rounded object-cover" />
        )}
        <label className="btn-outline h-9 cursor-pointer text-sm">
          {uploading ? <Spinner className="h-4 w-4" /> : <FaUpload />} {image.url ? "Change image" : "Add image"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
        <span className="flex-1" />
        <button disabled={saving || uploading} className="btn-primary h-9 text-sm">
          {saving && <Spinner className="h-4 w-4" />} {category ? "Save" : "Add"}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline h-9 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function StoreCategories() {
  const [tree, setTree] = useState<GroceryCategory[] | null>(null);
  const [form, setForm] = useState<{ edit?: GroceryCategory; parentId?: string | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = () =>
    api<GroceryCategory[]>(API)
      .then(setTree)
      .catch((e) => toast.error(errorMessage(e)));

  useEffect(() => {
    api<GroceryCategory[]>(API)
      .then(setTree)
      .catch((e) => {
        toast.error(errorMessage(e));
        setTree([]);
      });
  }, []);

  if (!tree) return <PageLoader />;

  const done = () => {
    setForm(null);
    void reload();
  };

  const toggle = async (c: GroceryCategory) => {
    setBusy(c.id);
    try {
      await api(`${API}/${c.id}`, {
        method: "PUT",
        body: { parentId: c.parentId ?? undefined, name: c.name, description: c.description ?? undefined, displayOrder: c.displayOrder, active: !c.active },
      });
      toast.success(c.active ? "Hidden from customers" : "Shown to customers");
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (c: GroceryCategory) => {
    if (!window.confirm(`Delete "${c.name}"?`)) return;
    setBusy(c.id);
    try {
      await api(`${API}/${c.id}`, { method: "DELETE" });
      toast.success("Category deleted");
      await reload();
    } catch (e) {
      toast.error(e instanceof ApiError && e.code === "GROCERY_CATEGORY_NOT_EMPTY" ? "Move or delete its subcategories and products first." : errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const row = (c: GroceryCategory, sub: boolean) =>
    form?.edit?.id === c.id ? (
      <CategoryForm key={c.id} category={c} onSaved={done} onCancel={() => setForm(null)} />
    ) : (
      <div key={c.id} className={`flex items-center gap-3 ${sub ? "py-2 pl-6" : "py-1"} ${c.active ? "" : "opacity-60"}`}>
        {c.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
          <img src={c.imageUrl} alt="" className={`${sub ? "h-8 w-8" : "h-10 w-10"} rounded object-cover`} />
        ) : (
          <span className={`${sub ? "h-8 w-8" : "h-10 w-10"} rounded bg-gray-100`} />
        )}
        <div className="min-w-0 flex-1">
          <p className={`${sub ? "text-sm" : "text-lg font-bold"} text-gray-900`}>
            {c.name}
            <span className="ml-2 text-sm font-normal text-gray-500">
              {c.productCount} product{c.productCount === 1 ? "" : "s"}
            </span>
            {!c.active && <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-600">Hidden</span>}
          </p>
          {c.description && <p className="text-xs text-gray-500">{c.description}</p>}
        </div>
        {busy === c.id && <Spinner className="h-4 w-4 text-blue-600" />}
        <button onClick={() => toggle(c)} disabled={!!busy} aria-label={c.active ? `Hide ${c.name}` : `Show ${c.name}`} className="rounded p-2 text-gray-500 hover:bg-gray-100">
          {c.active ? <FaEyeSlash /> : <FaEye />}
        </button>
        <button onClick={() => setForm({ edit: c })} aria-label={`Edit ${c.name}`} className="rounded p-2 text-gray-500 hover:bg-gray-100">
          <FaPen />
        </button>
        <button onClick={() => remove(c)} disabled={!!busy} aria-label={`Delete ${c.name}`} className="rounded p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
          <FaTrash />
        </button>
      </div>
    );

  const sorted = [...tree].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500">Two levels: categories (e.g. Dairy &amp; Bakery) and subcategories (e.g. Milk). Hidden ones are not shown to customers.</p>
        </div>
        {!(form && !form.edit && !form.parentId) && (
          <button onClick={() => setForm({ parentId: null })} className="btn-primary h-10 text-sm">
            <FaPlus /> Add category
          </button>
        )}
      </div>

      {form && !form.edit && !form.parentId && <CategoryForm onSaved={done} onCancel={() => setForm(null)} />}

      {sorted.length === 0 ? (
        <div className="card py-12 text-center text-gray-500">No categories yet.</div>
      ) : (
        sorted.map((c) => (
          <section key={c.id} className="card space-y-1">
            {row(c, false)}
            <div className="divide-y divide-gray-100">
              {[...(c.subcategories ?? [])].sort((a, b) => a.displayOrder - b.displayOrder).map((sub) => row(sub, true))}
            </div>
            {form?.parentId === c.id ? (
              <CategoryForm parentId={c.id} onSaved={done} onCancel={() => setForm(null)} />
            ) : (
              <button onClick={() => setForm({ parentId: c.id })} className="ml-6 text-sm font-medium text-blue-600 hover:underline">
                <FaPlus className="mr-1 inline h-3 w-3" /> Add subcategory
              </button>
            )}
          </section>
        ))
      )}
    </div>
  );
}
