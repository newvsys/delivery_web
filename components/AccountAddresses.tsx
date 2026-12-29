"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaLocationDot, FaPen, FaPlus, FaStar, FaTrash } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import type { Address } from "@/lib/types";
import { useLocation } from "@/store/location";
import AddressForm, { ADDRESSES_API } from "./AddressForm";
import { addressText } from "./LocationPicker";
import { PageLoader, Spinner } from "./Spinner";

const MAX_ADDRESSES = 20;

export default function AccountAddresses() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const location = useLocation((s) => s.location);
  const setLocation = useLocation((s) => s.setLocation);
  const clearLocation = useLocation((s) => s.clearLocation);

  // The API returns the primary address first, then oldest first.
  const reload = () =>
    api<Address[]>(ADDRESSES_API)
      .then(setAddresses)
      .catch((e) => {
        toast.error(errorMessage(e));
        setAddresses((a) => a ?? []);
      });

  useEffect(() => {
    void reload();
  }, []);

  if (!addresses) return <PageLoader label="Loading addresses..." />;

  const makePrimary = async (a: Address) => {
    setBusy(a.id);
    try {
      await api(`${ADDRESSES_API}/${a.id}/default`, { method: "PATCH" });
      toast.success(`${a.label.toLowerCase()} is now your primary address`);
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (a: Address) => {
    if (!window.confirm(`Delete this ${a.label.toLowerCase()} address?\n${addressText(a)}`)) return;
    setBusy(a.id);
    try {
      await api(`${ADDRESSES_API}/${a.id}`, { method: "DELETE" });
      toast.success("Address deleted");
      if (location?.addressId === a.id) clearLocation();
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const deliverHere = (a: Address) => {
    if (a.latitude == null || a.longitude == null) {
      toast("Edit the address and pin its location first.");
      return;
    }
    setLocation({ latitude: Number(a.latitude), longitude: Number(a.longitude), label: `${a.label} - ${a.addressLine1}`, addressId: a.id });
    toast.success("Delivery location updated");
  };

  const onSaved = async () => {
    setEditing(null);
    await reload();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Addresses</h1>
          <p className="text-sm text-gray-500">
            {addresses.length} of {MAX_ADDRESSES} saved. Your primary address is used by default at checkout.
          </p>
        </div>
        {editing !== "new" && addresses.length < MAX_ADDRESSES && (
          <button onClick={() => setEditing("new")} className="btn-primary h-10 text-sm">
            <FaPlus /> Add address
          </button>
        )}
      </div>

      {editing === "new" && <AddressForm allowDefault={addresses.length > 0} onSaved={onSaved} onCancel={() => setEditing(null)} />}

      {addresses.length === 0 && editing !== "new" ? (
        <div className="card py-12 text-center text-gray-500">
          <FaLocationDot className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-3">You have no saved addresses yet.</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((a) =>
            editing === a.id ? (
              <li key={a.id} className="md:col-span-2">
                <AddressForm address={a} allowDefault onSaved={onSaved} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={a.id} className={`card flex flex-col gap-3 ${a.isDefault ? "border-blue-300 ring-1 ring-blue-200" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                      {a.label[0] + a.label.slice(1).toLowerCase()}
                      {a.isDefault && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">Primary</span>}
                      {location?.addressId === a.id && (
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">Delivering here</span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">{addressText(a)}</p>
                    <p className="text-xs text-gray-400">{[a.state, a.countryCode].filter(Boolean).join(", ")}</p>
                    {a.latitude == null && <p className="mt-1 text-xs text-amber-600">Location not pinned</p>}
                  </div>
                  {busy === a.id && <Spinner className="h-4 w-4 text-blue-600" />}
                </div>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-gray-100 pt-3 text-sm">
                  <button onClick={() => setEditing(a.id)} disabled={!!busy} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-gray-700 hover:bg-gray-100">
                    <FaPen className="h-3 w-3" /> Edit
                  </button>
                  {!a.isDefault && (
                    <button onClick={() => makePrimary(a)} disabled={!!busy} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-blue-700 hover:bg-blue-50">
                      <FaStar className="h-3 w-3" /> Make primary
                    </button>
                  )}
                  <button onClick={() => deliverHere(a)} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-orange-700 hover:bg-orange-50">
                    <FaLocationDot className="h-3 w-3" /> Deliver here
                  </button>
                  <button
                    onClick={() => remove(a)}
                    disabled={!!busy}
                    className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-red-600 hover:bg-red-50"
                    aria-label={`Delete ${a.label.toLowerCase()} address`}
                  >
                    <FaTrash className="h-3 w-3" /> Delete
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {addresses.some((a) => a.isDefault) && addresses.length > 1 && (
        <p className="text-xs text-gray-500">Deleting your primary address makes your oldest remaining address primary.</p>
      )}
    </div>
  );
}
