"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaClockRotateLeft, FaLocationCrosshairs, FaLocationDot, FaXmark } from "react-icons/fa6";
import { api, errorMessage } from "@/lib/api";
import type { Address } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { detectCurrentLocation, useLocation } from "@/store/location";
import { Spinner } from "./Spinner";

export function addressText(a: Pick<Address, "addressLine1" | "addressLine2" | "landmark" | "city" | "postalCode">) {
  return [a.addressLine1, a.addressLine2, a.landmark, a.city, a.postalCode].filter(Boolean).join(", ");
}

export default function LocationPicker({
  open,
  onClose,
  anchored = false,
}: {
  open: boolean;
  onClose: () => void;
  /** Render as a dropdown under the (relatively positioned) parent instead of a centered modal */
  anchored?: boolean;
}) {
  const status = useAuth((s) => s.status);
  const setLocation = useLocation((s) => s.setLocation);
  const recent = useLocation((s) => s.recent);
  const current = useLocation((s) => s.location);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");

  useEffect(() => {
    if (!open || status !== "authenticated") return;
    api<Address[]>("/v1/customers/me/addresses")
      .then(setAddresses)
      .catch(() => setAddresses([]));
  }, [open, status]);

  if (!open) return null;

  const useGps = async () => {
    setDetecting(true);
    try {
      setLocation(await detectCurrentLocation());
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDetecting(false);
    }
  };

  const useManual = (e: React.FormEvent) => {
    e.preventDefault();
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      toast.error("Enter a valid latitude and longitude.");
      return;
    }
    setLocation({ latitude, longitude, label: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` });
    onClose();
  };

  const located = addresses.filter((a) => a.latitude != null && a.longitude != null);

  const body = (
    <>
      <button
        onClick={useGps}
        disabled={detecting}
        className="flex w-full items-start gap-3 rounded-lg px-4 py-3 text-left hover:bg-gray-50 disabled:opacity-60"
      >
        {detecting ? (
          <Spinner className="mt-1 h-4 w-4 text-rose-500" />
        ) : (
          <FaLocationCrosshairs className="mt-1 h-4 w-4 shrink-0 text-rose-500" />
        )}
        <span>
          <span className="block font-medium text-rose-500">{detecting ? "Detecting location..." : "Detect current location"}</span>
          <span className="block text-xs text-gray-400">Using GPS</span>
        </span>
      </button>

      {recent.length > 0 && (
        <div className="mt-2 border-t border-gray-100 px-4 pt-3">
          <p className="mb-1 text-base font-medium text-gray-800">Recent Locations</p>
          <ul>
            {recent.map((r) => (
              <li key={`${r.latitude},${r.longitude}`}>
                <button
                  onClick={() => {
                    setLocation(r);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg py-2.5 text-left text-sm hover:bg-gray-50 ${
                    current && r.latitude === current.latitude && r.longitude === current.longitude ? "font-semibold text-rose-500" : "text-gray-700"
                  }`}
                >
                  <FaClockRotateLeft className="h-3.5 w-3.5 shrink-0 text-gray-500" />
                  <span className="truncate">{r.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {located.length > 0 && (
        <div className="mt-2 border-t border-gray-100 px-4 pt-3">
          <p className="mb-1 text-base font-medium text-gray-800">Saved addresses</p>
          <ul>
            {located.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => {
                    setLocation({
                      latitude: Number(a.latitude),
                      longitude: Number(a.longitude),
                      label: `${a.label} - ${a.addressLine1}`,
                      addressId: a.id,
                    });
                    onClose();
                  }}
                  className="flex w-full items-start gap-3 rounded-lg py-2.5 text-left text-sm hover:bg-gray-50"
                >
                  <FaLocationDot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" />
                  <span className="min-w-0">
                    <span className="font-medium text-gray-800">{a.label}</span>
                    {a.isDefault && <span className="ml-2 text-xs text-rose-500">Primary</span>}
                    <span className="block truncate text-gray-500">{addressText(a)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <details className="mt-2 border-t border-gray-100 px-4 py-3">
        <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">Enter coordinates manually</summary>
        <form onSubmit={useManual} className="mt-2 flex gap-2">
          <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="Latitude" inputMode="decimal" className="input" />
          <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="Longitude" inputMode="decimal" className="input" />
          <button className="rounded-lg border border-rose-500 px-3 text-sm font-semibold text-rose-500 hover:bg-rose-50">Set</button>
        </form>
      </details>
    </>
  );

  if (anchored) {
    return (
      <div
        className="absolute left-0 top-full z-50 mt-3 max-h-[70vh] w-80 max-w-[90vw] overflow-y-auto rounded-xl border border-gray-200 bg-white py-2 shadow-xl"
        role="dialog"
        aria-label="Choose delivery location"
      >
        {body}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-white py-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Choose delivery location"
      >
        <div className="mb-2 flex items-center justify-between px-5">
          <h2 className="text-lg font-bold text-gray-900">Choose delivery location</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1 text-gray-500 hover:bg-gray-100">
            <FaXmark />
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
