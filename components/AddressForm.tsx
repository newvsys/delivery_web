"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FaLocationCrosshairs } from "react-icons/fa6";
import { ApiError, api, errorMessage } from "@/lib/api";
import { PATTERNS } from "@/lib/registration";
import {
  cityStateEditable,
  cleanPin,
  pincodeHint,
  usePincodeLookup,
} from "@/lib/pincode";
import type { Address, AddressInput, AddressLabel } from "@/lib/types";
import { detectCurrentLocation } from "@/store/location";
import { Spinner } from "./Spinner";

export const ADDRESSES_API = "/v1/customers/me/addresses";
const LABELS: AddressLabel[] = ["HOME", "WORK", "OTHER"];

const toInput = (
  a?: Address | null,
): AddressInput & { isDefault: boolean } => ({
  label: a?.label ?? "HOME",
  addressLine1: a?.addressLine1 ?? "",
  addressLine2: a?.addressLine2 ?? "",
  landmark: a?.landmark ?? "",
  city: a?.city ?? "",
  state: a?.state ?? "",
  postalCode: a?.postalCode ?? "",
  latitude: a?.latitude ?? null,
  longitude: a?.longitude ?? null,
  isDefault: false,
});

/**
 * Add (POST) or edit (PUT, all fields replaced) a saved address.
 * `isDefault` only promotes an address; to change the primary, mark another one as primary.
 */
export default function AddressForm({
  address,
  allowDefault = false,
  onSaved,
  onCancel,
}: {
  address?: Address | null;
  allowDefault?: boolean;
  onSaved: (a: Address) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => toInput(address));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const editing = Boolean(address);
  const lookup = usePincodeLookup(form.postalCode, (info) => {
    setForm((f) => ({ ...f, city: info.city, state: info.state }));
    setErrors((e) => ({ ...e, city: "", state: "", postalCode: "" }));
  });
  const hint = pincodeHint(lookup);
  const cityStateLocked = !cityStateEditable(lookup);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (key === "postalCode") {
        const pin = cleanPin(e.target.value);
        // City and state belong to the PIN; clear them until the new one is looked up.
        setForm((f) =>
          pin === f.postalCode
            ? f
            : { ...f, postalCode: pin, city: "", state: "" },
        );
        return;
      }
      const value =
        e.target.type === "checkbox"
          ? (e.target as HTMLInputElement).checked
          : e.target.value;
      setForm((f) => ({ ...f, [key]: value }));
    };

  const pin = async () => {
    setLocating(true);
    try {
      const p = await detectCurrentLocation();
      setForm((f) => ({ ...f, latitude: p.latitude, longitude: p.longitude }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLocating(false);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.addressLine1.trim()) e.addressLine1 = "Required.";
    if (!PATTERNS.postalCode.test(form.postalCode.trim()))
      e.postalCode = "Enter a valid PIN code.";
    else if (cityStateLocked && (!form.city.trim() || !form.state.trim()))
      e.postalCode =
        lookup.status === "loading"
          ? "Wait for the PIN code lookup to finish."
          : "Enter a valid PIN code - city and state are filled from it.";
    else {
      if (!form.city.trim()) e.city = "Required.";
      if (!form.state.trim()) e.state = "Required.";
    }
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
        label: form.label,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2?.trim() || undefined,
        landmark: form.landmark?.trim() || undefined,
        city: form.city.trim(),
        state: form.state.trim(),
        postalCode: form.postalCode.trim(),
        countryCode: address?.countryCode ?? "IN",
        // Latitude and longitude must be sent together.
        latitude:
          form.latitude != null && form.longitude != null
            ? form.latitude
            : undefined,
        longitude:
          form.latitude != null && form.longitude != null
            ? form.longitude
            : undefined,
        isDefault: form.isDefault || undefined,
      };
      const saved = await api<Address>(
        editing ? `${ADDRESSES_API}/${address!.id}` : ADDRESSES_API,
        {
          method: editing ? "PUT" : "POST",
          body,
        },
      );
      toast.success(editing ? "Address updated" : "Address saved");
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.length) {
        setErrors(
          Object.fromEntries(
            err.fieldErrors.map((f) => [
              f.field.replace(/^address\./, ""),
              f.message,
            ]),
          ),
        );
      } else {
        toast.error(
          err instanceof ApiError && err.code === "ADDRESS_LIMIT_REACHED"
            ? "You can save up to 20 addresses."
            : errorMessage(err),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const field = (
    key: keyof typeof form,
    label: string,
    opts: {
      required?: boolean;
      max: number;
      wide?: boolean;
      placeholder?: string;
      numeric?: boolean;
      note?: React.ReactNode;
      readOnly?: boolean;
    },
  ) => (
    <div className={opts.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`addr-${key}`} className="label">
        {label}
        {opts.required && <span className="text-red-500"> *</span>}
      </label>
      <input
        id={`addr-${key}`}
        value={String(form[key] ?? "")}
        onChange={set(key)}
        readOnly={opts.readOnly}
        tabIndex={opts.readOnly ? -1 : undefined}
        className={`input ${opts.readOnly ? "cursor-not-allowed bg-gray-100 text-gray-700" : ""}`}
        maxLength={opts.max}
        placeholder={opts.placeholder}
        inputMode={opts.numeric ? "numeric" : undefined}
        autoComplete={key === "postalCode" ? "postal-code" : undefined}
      />
      {errors[key] ? (
        <p className="mt-1 text-xs text-red-600">{errors[key]}</p>
      ) : (
        opts.note
      )}
    </div>
  );

  const pinNote = hint && (
    <p
      className={`mt-1 flex items-center gap-1 text-xs ${hint.tone === "ok" ? "text-green-700" : hint.tone === "warn" ? "text-amber-700" : "text-gray-500"}`}
    >
      {lookup.status === "loading" && <Spinner className="h-3 w-3" />}
      {hint.text}
    </p>
  );

  return (
    <form
      onSubmit={save}
      noValidate
      className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <span className="label">Save as</span>
        <div className="flex gap-2">
          {LABELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setForm((f) => ({ ...f, label: l }))}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                form.label === l
                  ? "bg-blue-600 text-white"
                  : "border border-gray-300 bg-white text-gray-700"
              }`}
            >
              {l[0] + l.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      {field("addressLine1", "Flat / house, building", {
        required: true,
        max: 200,
        wide: true,
      })}
      {field("addressLine2", "Area, street", { max: 200, wide: true })}
      {field("landmark", "Landmark", { max: 100, wide: true })}
      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
        {field("postalCode", "PIN code", {
          required: true,
          max: 6,
          numeric: true,
          placeholder: "6-digit PIN",
          note: pinNote,
        })}
        {field("city", "City", {
          required: true,
          max: 100,
          readOnly: cityStateLocked,
          placeholder: cityStateLocked ? "Filled from PIN code" : undefined,
        })}
        {field("state", "State", {
          required: true,
          max: 100,
          readOnly: cityStateLocked,
          placeholder: cityStateLocked ? "Filled from PIN code" : undefined,
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button
          type="button"
          onClick={pin}
          disabled={locating}
          className="btn-outline h-10 text-sm"
        >
          {locating ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <FaLocationCrosshairs />
          )}
          {form.latitude != null
            ? "Location pinned ✓ (update)"
            : "Pin my location"}
        </button>
        {form.latitude != null && (
          <button
            type="button"
            onClick={() =>
              setForm((f) => ({ ...f, latitude: null, longitude: null }))
            }
            className="text-sm text-gray-500 hover:underline"
          >
            Remove pin
          </button>
        )}
        <span className="text-xs text-gray-500">
          A pinned location lets us show the store that delivers here.
        </span>
      </div>
      {allowDefault && !address?.isDefault && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={form.isDefault}
            onChange={set("isDefault")}
            className="h-4 w-4 accent-blue-600"
          />
          Make this my primary address
        </label>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={saving} className="btn-primary">
          {saving && <Spinner className="h-4 w-4" />}{" "}
          {editing ? "Update address" : "Save address"}
        </button>
        <button type="button" onClick={onCancel} className="btn-outline">
          Cancel
        </button>
      </div>
    </form>
  );
}
