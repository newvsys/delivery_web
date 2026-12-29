"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaUpload } from "react-icons/fa6";
import { ApiError, apiUpload, api, errorMessage } from "@/lib/api";
import { humanize, UPLOAD_LIMITS, type StoredFile } from "@/lib/registration";
import { CATALOG_API, STORAGE_TYPES, UNITS, categoryOptions, type StoreProduct } from "@/lib/store";
import type { GroceryCategory } from "@/lib/types";
import { Spinner } from "../Spinner";

const IMAGE = UPLOAD_LIMITS.BUSINESS_IMAGE;
const s = (n?: number | null) => (n === null || n === undefined ? "" : String(n));
const n = (v: string) => (v.trim() === "" ? undefined : Number(v));

export async function uploadGroceryImage(file: File) {
  if (file.size > IMAGE.maxBytes || !IMAGE.accept.split(",").includes(file.type)) throw new Error("Use a JPEG, PNG or WEBP image up to 5 MB.");
  const form = new FormData();
  form.append("file", file);
  return apiUpload<StoredFile>("/v1/uploads", form, { purpose: "GROCERY_IMAGE" });
}

/** Add or edit a product. On edit, stock is left unchanged (use the stock controls) unless typed here. */
export default function ProductForm({
  product,
  categories,
  storage,
  onSaved,
  onCancel,
}: {
  product?: StoreProduct | null;
  categories: GroceryCategory[];
  storage: { chilled: boolean; frozen: boolean };
  onSaved: (p: StoreProduct) => void;
  onCancel: () => void;
}) {
  const editing = Boolean(product);
  const options = categoryOptions(categories);
  const [f, setF] = useState({
    categoryId: product?.categoryId ?? options.find((o) => !o.parent)?.id ?? options[0]?.id ?? "",
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    description: product?.description ?? "",
    sku: product?.sku ?? "",
    barcode: product?.barcode ?? "",
    quantityValue: s(product?.quantityValue),
    unit: product?.unit ?? "G",
    storageType: product?.storageType ?? "AMBIENT",
    foodType: product?.foodType ?? "",
    price: s(product?.price),
    mrp: s(product?.mrp),
    stockQuantity: editing ? "" : "0",
    lowStockThreshold: s(product?.lowStockThreshold ?? 5),
    maxPerOrder: s(product?.maxPerOrder),
    tags: (product?.tags ?? []).join(", "),
    active: product?.active ?? true,
    displayOrder: s(product?.displayOrder),
  });
  const [image, setImage] = useState<{ url?: string | null; fileId?: string }>({ url: product?.imageUrl });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value;
    setF((x) => ({ ...x, [k]: v }));
  };

  const pickImage = async (file?: File) => {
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

  const removeImage = async () => {
    if (!editing || !product?.imageUrl) {
      setImage({});
      return;
    }
    setUploading(true);
    try {
      await api(`${CATALOG_API}/products/${product.id}/image`, { method: "DELETE" });
      setImage({});
      toast.success("Image removed");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!f.categoryId) e.categoryId = "Create a category first.";
    if (!f.name.trim()) e.name = "Required.";
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(f.sku.trim())) e.sku = "1-40 letters, digits, dot, dash or underscore.";
    if (f.barcode.trim() && !/^\d{8,14}$/.test(f.barcode.trim())) e.barcode = "8 to 14 digits (EAN / UPC).";
    const qty = Number(f.quantityValue);
    if (!(qty >= 0.001 && qty <= 100000)) e.quantityValue = "Pack size between 0.001 and 100000.";
    if (f.price.trim() === "" || !(Number(f.price) >= 0)) e.price = "Enter the selling price.";
    if (f.mrp.trim() && Number(f.mrp) < Number(f.price)) e.mrp = "MRP must be at least the selling price.";
    if (f.stockQuantity.trim() && !(Number.isInteger(Number(f.stockQuantity)) && Number(f.stockQuantity) >= 0)) e.stockQuantity = "Whole number, 0 or more.";
    if (f.maxPerOrder.trim() && !(Number.isInteger(Number(f.maxPerOrder)) && Number(f.maxPerOrder) >= 1 && Number(f.maxPerOrder) <= 1000)) e.maxPerOrder = "1 to 1000.";
    if (f.storageType === "CHILLED" && !storage.chilled) e.storageType = "Your center has no chilled storage (enable it in Store settings).";
    if (f.storageType === "FROZEN" && !storage.frozen) e.storageType = "Your center has no frozen storage (enable it in Store settings).";
    if (f.tags.split(",").filter((t) => t.trim()).length > 10) e.tags = "Up to 10 tags.";
    return e;
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const body = {
        categoryId: f.categoryId,
        name: f.name.trim(),
        brand: f.brand.trim() || undefined,
        description: f.description.trim() || undefined,
        sku: f.sku.trim(),
        barcode: f.barcode.trim() || undefined,
        quantityValue: Number(f.quantityValue),
        unit: f.unit,
        storageType: f.storageType,
        foodType: f.foodType || undefined,
        price: Number(f.price),
        mrp: n(f.mrp),
        // On update, omitted stock keeps the current stock on hand.
        stockQuantity: n(f.stockQuantity),
        lowStockThreshold: n(f.lowStockThreshold),
        maxPerOrder: n(f.maxPerOrder),
        tags: f.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        active: f.active,
        displayOrder: n(f.displayOrder),
        imageFileId: image.fileId,
      };
      const saved = await api<StoreProduct>(editing ? `${CATALOG_API}/products/${product!.id}` : `${CATALOG_API}/products`, {
        method: editing ? "PUT" : "POST",
        body,
      });
      toast.success(editing ? "Product updated" : "Product added");
      onSaved(saved);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((x) => [x.field, x.message])));
      else if (code === "SKU_ALREADY_EXISTS") setErrors({ sku: "This SKU is already used in your store." });
      else if (code === "STORAGE_NOT_SUPPORTED") setErrors({ storageType: err instanceof Error ? err.message : "Storage not supported." });
      else toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const fe = (k: string) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>;

  return (
    <form onSubmit={save} noValidate className="card space-y-4 border-blue-200">
      <h2 className="font-bold text-gray-900">{editing ? `Edit ${product!.name}` : "New product"}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm sm:col-span-2">
          <span className="label">Name *</span>
          <input value={f.name} onChange={set("name")} maxLength={150} className="input" placeholder="Toned Milk" />
          {fe("name")}
        </label>
        <label className="text-sm">
          <span className="label">Brand</span>
          <input value={f.brand} onChange={set("brand")} maxLength={100} className="input" />
        </label>
        <label className="text-sm sm:col-span-3">
          <span className="label">Description</span>
          <textarea value={f.description} onChange={set("description")} maxLength={1000} rows={2} className="input h-auto py-2" />
        </label>
        <label className="text-sm">
          <span className="label">Category *</span>
          <select value={f.categoryId} onChange={set("categoryId")} className="input">
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          {fe("categoryId")}
        </label>
        <label className="text-sm">
          <span className="label">SKU *</span>
          <input value={f.sku} onChange={set("sku")} maxLength={40} className="input uppercase" placeholder="MILK-TONED-500" />
          {fe("sku")}
        </label>
        <label className="text-sm">
          <span className="label">Barcode</span>
          <input value={f.barcode} onChange={set("barcode")} maxLength={14} inputMode="numeric" className="input" placeholder="EAN / UPC" />
          {fe("barcode")}
        </label>
        <div className="text-sm">
          <span className="label">Pack size *</span>
          <div className="flex gap-2">
            <input type="number" min={0.001} step="any" value={f.quantityValue} onChange={set("quantityValue")} className="input" aria-label="Pack size amount" />
            <select value={f.unit} onChange={set("unit")} className="input w-28" aria-label="Unit">
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u === "PIECE" || u === "PACK" ? humanize(u) : u.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          {fe("quantityValue")}
        </div>
        <label className="text-sm">
          <span className="label">Storage *</span>
          <select value={f.storageType} onChange={set("storageType")} className="input">
            {STORAGE_TYPES.map((t) => (
              <option key={t} value={t} disabled={(t === "CHILLED" && !storage.chilled) || (t === "FROZEN" && !storage.frozen)}>
                {humanize(t)}
              </option>
            ))}
          </select>
          {fe("storageType")}
        </label>
        <label className="text-sm">
          <span className="label">Food type</span>
          <select value={f.foodType} onChange={set("foodType")} className="input">
            <option value="">Not food / not marked</option>
            <option value="VEG">Veg</option>
            <option value="NON_VEG">Non-veg</option>
            <option value="EGG">Egg</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Selling price (₹) *</span>
          <input type="number" min={0} step="0.01" value={f.price} onChange={set("price")} className="input" />
          {fe("price")}
        </label>
        <label className="text-sm">
          <span className="label">MRP (₹)</span>
          <input type="number" min={0} step="0.01" value={f.mrp} onChange={set("mrp")} className="input" />
          {fe("mrp")}
        </label>
        <label className="text-sm">
          <span className="label">{editing ? "Set stock on hand" : "Opening stock"}</span>
          <input
            type="number"
            min={0}
            value={f.stockQuantity}
            onChange={set("stockQuantity")}
            className="input"
            placeholder={editing ? `Leave empty to keep ${product!.stockQuantity}` : "0"}
          />
          {fe("stockQuantity")}
        </label>
        <label className="text-sm">
          <span className="label">Low-stock alert at</span>
          <input type="number" min={0} value={f.lowStockThreshold} onChange={set("lowStockThreshold")} className="input" />
        </label>
        <label className="text-sm">
          <span className="label">Max per order</span>
          <input type="number" min={1} max={1000} value={f.maxPerOrder} onChange={set("maxPerOrder")} className="input" placeholder="No limit" />
          {fe("maxPerOrder")}
        </label>
        <label className="text-sm">
          <span className="label">Display order</span>
          <input type="number" min={0} value={f.displayOrder} onChange={set("displayOrder")} className="input" placeholder="Lower shows first" />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="label">Tags</span>
          <input value={f.tags} onChange={set("tags")} className="input" placeholder="organic, bestseller" />
          {fe("tags")}
        </label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm">
          <input type="checkbox" checked={f.active} onChange={set("active")} className="h-4 w-4 accent-blue-600" /> Listed for customers
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {image.url && (
          // eslint-disable-next-line @next/next/no-img-element -- upload CDN URL
          <img src={image.url} alt="" className="h-16 w-16 rounded-lg border border-gray-100 object-contain" />
        )}
        <label className="btn-outline h-9 cursor-pointer text-sm">
          {uploading ? <Spinner className="h-4 w-4" /> : <FaUpload />} {image.url ? "Change image" : "Add image"}
          <input type="file" accept={IMAGE.accept} className="sr-only" onChange={(e) => void pickImage(e.target.files?.[0])} />
        </label>
        {image.url && (
          <button type="button" onClick={removeImage} disabled={uploading} className="text-sm text-red-600 hover:underline">
            Remove image
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <button disabled={saving || uploading} className="btn-primary h-10 text-sm">
          {saving && <Spinner className="h-4 w-4" />} {editing ? "Save product" : "Add product"}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline h-10 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
