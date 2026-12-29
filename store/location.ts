"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface DeliveryPoint {
  latitude: number;
  longitude: number;
  label: string;
  accuracyMeters?: number;
  /** Set when the point comes from a saved address */
  addressId?: string;
}

const MAX_RECENT = 5;

interface LocationState {
  location: DeliveryPoint | null;
  /** Most recently chosen locations, newest first */
  recent: DeliveryPoint[];
  setLocation: (location: DeliveryPoint) => void;
  clearLocation: () => void;
}

const samePlace = (a: DeliveryPoint, b: DeliveryPoint) =>
  Math.abs(a.latitude - b.latitude) < 1e-4 && Math.abs(a.longitude - b.longitude) < 1e-4;

export const useLocation = create<LocationState>()(
  persist(
    (set) => ({
      location: null,
      recent: [],
      setLocation: (location) =>
        set((s) => ({
          location,
          recent: [location, ...(s.recent ?? []).filter((r) => !samePlace(r, location))].slice(0, MAX_RECENT),
        })),
      clearLocation: () => set({ location: null }),
    }),
    { name: "delivery-location" },
  ),
);

/** Resolves a readable place name for coordinates; falls back to "Current location" if the lookup fails. */
async function placeLabel(latitude: number, longitude: number): Promise<string> {
  try {
    const res = await fetch(`/maps/reverse?lat=${latitude}&lng=${longitude}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return "Current location";
    const { name } = (await res.json()) as { name?: string };
    return name?.trim() || "Current location";
  } catch {
    return "Current location";
  }
}

export async function detectCurrentLocation(): Promise<DeliveryPoint> {
  const point = await getPosition();
  return { ...point, label: await placeLabel(point.latitude, point.longitude) };
}

const GOOD_ENOUGH_METERS = 30;
const MAX_WAIT_MS = 10000;

/** Keeps listening for a few seconds and returns the most accurate fix (the first reading is often a rough Wi-Fi / IP estimate). */
function getPosition(): Promise<DeliveryPoint> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Location is not supported by this browser."));
      return;
    }
    let best: GeolocationPosition | null = null;
    let done = false;
    let watchId = 0;
    let timer = 0;

    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(timer);
      fn();
    };
    const resolveBest = () =>
      finish(() =>
        resolve({
          latitude: Number(best!.coords.latitude.toFixed(6)),
          longitude: Number(best!.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(best!.coords.accuracy),
          label: "Current location",
        }),
      );

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos;
        if (best.coords.accuracy <= GOOD_ENOUGH_METERS) resolveBest();
      },
      (err) => {
        if (best) resolveBest();
        else
          finish(() =>
            reject(
              new Error(err.code === err.PERMISSION_DENIED ? "Location permission denied." : "Could not get location."),
            ),
          );
      },
      { enableHighAccuracy: true, timeout: MAX_WAIT_MS, maximumAge: 0 },
    );
    timer = window.setTimeout(() => {
      if (best) resolveBest();
      else finish(() => reject(new Error("Could not get location.")));
    }, MAX_WAIT_MS);
  });
}
