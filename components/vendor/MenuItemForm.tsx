"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaPlus, FaTrash, FaUpload } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { UPLOAD_LIMITS, type StoredFile } from "@/lib/registration";
import type { MenuCategory, MenuItem } from "@/lib/types";
import { VENDOR_API } from "@/lib/vendor";
import { Spinner } from "../Spinner";

const IMAGE = UPLOAD_LIMITS.BUSINESS_IMAGE;

interface VariantRow {
  key: string;
  id?: string;
  name: string;
  price: string;
  mrp: string;
  inStock: boolean;
  defaultVariant: boolean;
}

const str = (n?: number | null) => (n === null || n === undefined ? "" : String(n));
const num = (s: string) => (s.trim() === "" ? undefined : Number(s));

async function uploadMenuImage(file: File) {
  if (file.size > IMAGE.maxBytes || !IMAGE.accept.split(",").includes(file.type)) throw new Error("Use a JPEG, PNG or WEBP image up to 5 MB.");
  const form = new FormData();
  form.append("file", file);
  return apiUpload<StoredFile>("/v1/uploads", form, { purpose: "MENU_ITEM_IMAGE" });
}

/** Add or edit a dish. Editing replaces all fields (PUT); the photo is changed through its own endpoints. */
export default function MenuItemForm({
  item,
  categories,
  defaultCategoryId,
  onSaved,
  onCancel,
}: {
  item?: MenuItem | null;
  categories: MenuCategory[];
  defaultCategoryId: string;
  onSaved: (item: MenuItem) => void;
  onCancel: () => void;
}) {
  const editing = Boolean(item);
  const [f, setF] = useState({
    categoryId: item?.categoryId ?? defaultCategoryId,
    name: item?.name ?? "",
    description: item?.description ?? "",
    foodType: (item?.foodType as string) ?? "VEG",
    price: str(item?.price),
    mrp: str(item?.mrp),
    serves: str(item?.serves),
    preparationMinutes: str(item?.preparationMinutes),
    tags: (item?.tags ?? []).join(", "),
    bestseller: item?.bestseller ?? false,
    recommended: item?.recommended ?? false,
    inStock: item?.inStock ?? true,
    active: item?.active ?? true,
    displayOrder: str(item?.displayOrder),
  });
  const [variants, setVariants] = useState<VariantRow[]>(
    (item?.variants ?? []).map((v) => ({
      key: v.id,
      id: v.id,
      name: v.name,
      price: str(v.price),
      mrp: str(v.mrp),
      inStock: v.inStock,
      defaultVariant: v.defaultVariant,
    })),
  );
  const [image, setImage] = useState<{ url?: string | null; fileId?: string }>({ url: item?.imageUrl });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value;
    setF((x) => ({ ...x, [k]: v }));
  };
  const setVariant = (key: string, patch: Partial<VariantRow>) =>
    setVariants((rows) =>
      rows.map((r) => (r.key === key ? { ...r, ...patch } : patch.defaultVariant ? { ...r, defaultVariant: false } : r)),
    );

  const pickImage = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const stored = await uploadMenuImage(file);
      if (editing) {
        const updated = await api<MenuItem>(`${VENDOR_API}/menu/items/${item!.id}/image`, { method: "PUT", body: { fileId: stored.fileId } });
        setImage({ url: updated.imageUrl });
        toast.success("Photo updated");
      } else {
        setImage({ url: stored.url, fileId: stored.fileId });
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const removeImage = async () => {
    if (!editing) {
      setImage({});
      return;
    }
    setUploading(true);
    try {
      await api(`${VENDOR_API}/menu/items/${item!.id}/image`, { method: "DELETE" });
      setImage({});
      toast.success("Photo removed");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Required.";
    const price = num(f.price);
    if (!variants.length && (price === undefined || !(price >= 0))) e.price = "Enter a price (or add portions).";
    if (f.mrp.trim() && price !== undefined && Number(f.mrp) < price) e.mrp = "MRP cannot be below the price.";
    if (f.serves.trim() && !(Number.isInteger(Number(f.serves)) && Number(f.serves) >= 1 && Number(f.serves) <= 50)) e.serves = "1 to 50.";
    if (f.preparationMinutes.trim() && !(Number.isInteger(Number(f.preparationMinutes)) && Number(f.preparationMinutes) >= 1 && Number(f.preparationMinutes) <= 180))
      e.preparationMinutes = "1 to 180 minutes.";
    if (f.tags.split(",").filter((t) => t.trim()).length > 10) e.tags = "Up to 10 tags.";
    variants.forEach((v, i) => {
      if (!v.name.trim()) e[`variants[${i}].name`] = "Name required.";
      if (!(Number(v.price) >= 0) || v.price.trim() === "") e[`variants[${i}].price`] = "Price required.";
    });
    return e;
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = {
      categoryId: f.categoryId,
      name: f.name.trim(),
      description: f.description.trim() || undefined,
      foodType: f.foodType,
      price: num(f.price),
      mrp: num(f.mrp),
      serves: num(f.serves),
      preparationMinutes: num(f.preparationMinutes),
      tags: f.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      bestseller: f.bestseller,
      recommended: f.recommended,
      inStock: f.inStock,
      active: f.active,
      displayOrder: num(f.displayOrder),
      imageFileId: editing ? undefined : image.fileId,
      variants: variants.map((v) => ({
        id: v.id,
        name: v.name.trim(),
        price: Number(v.price),
        mrp: num(v.mrp),
        inStock: v.inStock,
        defaultVariant: v.defaultVariant,
      })),
    };
    setSaving(true);
    try {
      const saved = await api<MenuItem>(editing ? `${VENDOR_API}/menu/items/${item!.id}` : `${VENDOR_API}/menu/items`, {
        method: editing ? "PUT" : "POST",
        body,
      });
      toast.success(editing ? "Dish updated" : "Dish added");
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((x) => [x.field, x.message])));
      else toast.error(err instanceof ApiError && err.code === "LIMIT_REACHED" ? "You have reached the maximum of 500 dishes." : errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>;

  return (
    <form onSubmit={save} noValidate className="space-y-4 rounded-xl border border-orange-200 bg-orange-50/40 p-4">
      <h3 className="font-semibold text-gray-900">{editing ? `Edit ${item!.name}` : "New dish"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="label">Name *</span>
          <input value={f.name} onChange={set("name")} maxLength={150} className="input" placeholder="Paneer Butter Masala" />
          {fieldError("name")}
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="label">Description</span>
          <textarea value={f.description} onChange={set("description")} maxLength={500} rows={2} className="input h-auto py-2" />
        </label>
        <label className="text-sm">
          <span className="label">Category *</span>
          <select value={f.categoryId} onChange={set("categoryId")} className="input">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="text-sm">
          <span className="label">Type *</span>
          <div className="flex gap-2">
            {[
              ["VEG", "Veg", "border-green-600 text-green-700"],
              ["NON_VEG", "Non-veg", "border-red-600 text-red-700"],
              ["EGG", "Egg", "border-yellow-600 text-yellow-700"],
            ].map(([v, l, cls]) => (
              <button
                key={v}
                type="button"
                onClick={() => setF((x) => ({ ...x, foodType: v }))}
                className={`rounded-full border-2 px-3 py-1.5 text-sm font-medium ${f.foodType === v ? `${cls} bg-white` : "border-gray-200 text-gray-500"}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="text-sm">
          <span className="label">Price (₹){!variants.length && " *"}</span>
          <input type="number" min={0} step="0.01" value={f.price} onChange={set("price")} className="input" />
          {fieldError("price")}
        </label>
        <label className="text-sm">
          <span className="label">MRP (₹)</span>
          <input type="number" min={0} step="0.01" value={f.mrp} onChange={set("mrp")} className="input" placeholder="Optional, shows a discount" />
          {fieldError("mrp")}
        </label>
        <label className="text-sm">
          <span className="label">Serves</span>
          <input type="number" min={1} max={50} value={f.serves} onChange={set("serves")} className="input" />
          {fieldError("serves")}
        </label>
        <label className="text-sm">
          <span className="label">Preparation time (min)</span>
          <input type="number" min={1} max={180} value={f.preparationMinutes} onChange={set("preparationMinutes")} className="input" />
          {fieldError("preparationMinutes")}
        </label>
        <label className="text-sm">
          <span className="label">Tags</span>
          <input value={f.tags} onChange={set("tags")} className="input" placeholder="spicy, chef special" />
          {fieldError("tags")}
        </label>
        <label className="text-sm">
          <span className="label">Display order</span>
          <input type="number" min={0} max={10000} value={f.displayOrder} onChange={set("displayOrder")} className="input" placeholder="Lower shows first" />
        </label>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {(
          [
            ["inStock", "In stock"],
            ["active", "Listed on the menu"],
            ["bestseller", "Bestseller"],
            ["recommended", "Recommended"],
          ] as const
        ).map(([k, l]) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" checked={f[k]} onChange={set(k)} className="h-4 w-4 accent-orange-500" /> {l}
          </label>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="label mb-0">Portions / variants</span>
          {variants.length < 10 && (
            <button
              type="button"
              onClick={() =>
                setVariants((rows) => [...rows, { key: crypto.randomUUID(), name: "", price: "", mrp: "", inStock: true, defaultVariant: rows.length === 0 }])
              }
              className="text-sm font-medium text-orange-600 hover:underline"
            >
              <FaPlus className="mr-1 inline h-3 w-3" /> Add portion
            </button>
          )}
        </div>
        {variants.length === 0 ? (
          <p className="text-xs text-gray-500">Optional, e.g. Half / Full or Regular / Large. Without portions the dish price is used.</p>
        ) : (
          variants.map((v, i) => (
            <div key={v.key} className="grid items-start gap-2 rounded-lg bg-white p-2 sm:grid-cols-[1fr_110px_110px_auto_auto_auto]">
              <div>
                <input value={v.name} onChange={(e) => setVariant(v.key, { name: e.target.value })} maxLength={60} placeholder="Half" className="input h-9" aria-label="Portion name" />
                {fieldError(`variants[${i}].name`)}
              </div>
              <div>
                <input type="number" min={0} step="0.01" value={v.price} onChange={(e) => setVariant(v.key, { price: e.target.value })} placeholder="Price" className="input h-9" aria-label="Portion price" />
                {fieldError(`variants[${i}].price`)}
              </div>
              <input type="number" min={0} step="0.01" value={v.mrp} onChange={(e) => setVariant(v.key, { mrp: e.target.value })} placeholder="MRP" className="input h-9" aria-label="Portion MRP" />
              <label className="flex h-9 items-center gap-1 text-xs">
                <input type="checkbox" checked={v.inStock} onChange={(e) => setVariant(v.key, { inStock: e.target.checked })} className="accent-orange-500" /> In stock
              </label>
              <label className="flex h-9 items-center gap-1 text-xs">
                <input type="radio" name="defaultVariant" checked={v.defaultVariant} onChange={() => setVariant(v.key, { defaultVariant: true })} className="accent-orange-500" /> Default
              </label>
              <button type="button" onClick={() => setVariants((rows) => rows.filter((r) => r.key !== v.key))} aria-label="Remove portion" className="h-9 px-2 text-gray-400 hover:text-red-600">
                <FaTrash />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {image.url && (
          // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
          <img src={image.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
        )}
        <label className="btn-outline h-9 cursor-pointer text-sm">
          {uploading ? <Spinner className="h-4 w-4" /> : <FaUpload />} {image.url ? "Change photo" : "Add photo"}
          <input type="file" accept={IMAGE.accept} className="sr-only" onChange={(e) => void pickImage(e.target.files?.[0])} />
        </label>
        {image.url && (
          <button type="button" onClick={removeImage} disabled={uploading} className="text-sm text-red-600 hover:underline">
            Remove photo
          </button>
        )}
        {editing && <span className="text-xs text-gray-500">Photo changes are saved immediately.</span>}
      </div>

      <div className="flex gap-2">
        <button disabled={saving || uploading} className="btn-primary h-10 bg-orange-500 text-sm hover:bg-orange-600">
          {saving && <Spinner className="h-4 w-4" />} {editing ? "Save dish" : "Add dish"}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline h-10 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
