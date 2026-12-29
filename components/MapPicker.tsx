"use client";

import "leaflet/dist/leaflet.css";
import type { LeafletMouseEvent, Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import {
  FaArrowUpRightFromSquare,
  FaMagnifyingGlass,
  FaPaste,
} from "react-icons/fa6";
import {
  googleMapsUrl,
  isGoogleMapsLink,
  isShortMapsLink,
  parseCoordinates,
  round6,
  type LatLng,
} from "@/lib/geo";
import { Spinner } from "./Spinner";

interface Place {
  name: string;
  latitude: number;
  longitude: number;
}

const INDIA: [number, number] = [22.5, 79];
const PIN_HTML =
  '<svg viewBox="0 0 24 36" width="30" height="45" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="#ea4335" stroke="#a52714" stroke-width="1"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>';

/**
 * Pick a location on an OpenStreetMap map (free, no API key): search a place, click or drag the pin, or paste a
 * Google Maps link / "lat, lng". Every change is reported through `onChange`.
 */
export default function MapPicker({
  value,
  onChange,
  initialQuery,
  placeLabel = "outlet",
}: {
  value: LatLng | null;
  onChange: (p: LatLng) => void;
  /** Used to centre the map before a pin is set, e.g. "600017, Chennai, Tamil Nadu". */
  initialQuery?: string;
  placeLabel?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const latest = useRef({ value, onChange, initialQuery });
  const [query, setQuery] = useState(initialQuery ?? "");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    tone: "warn" | "ok";
  } | null>(null);
  const [paste, setPaste] = useState("");
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    latest.current = { value, onChange, initialQuery };
  });

  const showPin = (p: LatLng, pan: boolean) => {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    const at: [number, number] = [p.latitude, p.longitude];
    if (marker.current) marker.current.setLatLng(at);
    else {
      marker.current = L.marker(at, {
        draggable: true,
        autoPan: true,
        icon: L.divIcon({
          html: PIN_HTML,
          className: "",
          iconSize: [30, 45],
          iconAnchor: [15, 45],
        }),
      }).addTo(m);
      marker.current.on("dragend", () => {
        const ll = marker.current!.getLatLng();
        latest.current.onChange({
          latitude: round6(ll.lat),
          longitude: round6(ll.lng),
        });
      });
    }
    if (pan) m.setView(at, Math.max(m.getZoom(), 17));
  };

  // Create the map once (Leaflet needs `window`, so it is loaded in the browser only).
  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      const L = mod.default ?? mod;
      leaflet.current = L;
      const start = latest.current.value;
      const m = L.map(el.current, { scrollWheelZoom: true }).setView(
        start ? [start.latitude, start.longitude] : INDIA,
        start ? 17 : 5,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      m.on("click", (e: LeafletMouseEvent) =>
        latest.current.onChange({
          latitude: round6(e.latlng.lat),
          longitude: round6(e.latlng.lng),
        }),
      );
      map.current = m;
      if (start) showPin(start, false);
      else if (latest.current.initialQuery) {
        // Centre on the area (no pin) so the user only has to find the exact building.
        fetch(
          `/maps/search?q=${encodeURIComponent(latest.current.initialQuery)}`,
        )
          .then((r) => (r.ok ? (r.json() as Promise<Place[]>) : []))
          .then((list) => {
            if (!cancelled && list[0] && !latest.current.value)
              m.setView([list[0].latitude, list[0].longitude], 15);
          })
          .catch(() => undefined);
      }
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  // Follow outside changes (map click, drag, search, paste, "use my current location").
  const lat = value?.latitude;
  const lng = value?.longitude;
  useEffect(() => {
    if (lat == null || lng == null || !map.current) return;
    const inView = map.current.getBounds().pad(-0.1).contains([lat, lng]);
    showPin({ latitude: lat, longitude: lng }, !inView);
  }, [lat, lng]);

  const runSearch = async () => {
    const q = query.trim();
    if (q.length < 3) {
      setMessage({
        text: "Type at least 3 characters to search.",
        tone: "warn",
      });
      return;
    }
    setSearching(true);
    setMessage(null);
    try {
      const res = await fetch(`/maps/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error();
      const list = (await res.json()) as Place[];
      setPlaces(list);
      if (!list.length)
        setMessage({
          text: "No places found - try the area or landmark name, or pick on the map.",
          tone: "warn",
        });
    } catch {
      setMessage({
        text: "Place search is unavailable right now - pick the spot on the map.",
        tone: "warn",
      });
    } finally {
      setSearching(false);
    }
  };

  const choosePlace = (p: Place) => {
    setPlaces(null);
    map.current?.setView([p.latitude, p.longitude], 18);
    onChange({ latitude: round6(p.latitude), longitude: round6(p.longitude) });
    setMessage({
      text: "Pin placed - drag it onto the exact entrance if needed.",
      tone: "ok",
    });
  };

  const applyPaste = async () => {
    const text = paste.trim();
    if (!text) return;
    // Only Google Maps links - typed coordinates are not accepted.
    if (!isGoogleMapsLink(text)) {
      setMessage({
        text: "Paste a link copied from Google Maps (Share → Copy link).",
        tone: "warn",
      });
      return;
    }
    let found = parseCoordinates(text);
    if (!found && isShortMapsLink(text)) {
      setResolving(true);
      try {
        const res = await fetch(
          `/maps/resolve?url=${encodeURIComponent(text)}`,
        );
        found = res.ok ? ((await res.json()) as LatLng) : null;
      } catch {
        found = null;
      } finally {
        setResolving(false);
      }
    }
    if (!found) {
      setMessage({
        text: "Couldn't find a location in that link. Open the place in Google Maps and copy its link again.",
        tone: "warn",
      });
      return;
    }
    onChange(found);
    map.current?.setView([found.latitude, found.longitude], 18);
    setPaste("");
    setMessage({ text: "Location taken from your link.", tone: "ok" });
  };

  const googleSearch = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim() || initialQuery || "")}`;

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="relative">
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder={`Search your ${placeLabel}, street or landmark`}
            aria-label="Search a place"
            className="input h-10 flex-1"
          />
          <button
            type="button"
            onClick={runSearch}
            disabled={searching}
            className="btn-outline h-10 text-sm"
          >
            {searching ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <FaMagnifyingGlass />
            )}{" "}
            Search
          </button>
        </div>
        {places && places.length > 0 && (
          <ul className="absolute z-[1000] mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white text-sm shadow-lg">
            {places.map((p) => (
              <li key={`${p.latitude},${p.longitude}`}>
                <button
                  type="button"
                  onClick={() => choosePlace(p)}
                  className="w-full px-3 py-2 text-left hover:bg-blue-50"
                >
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        ref={el}
        className="h-80 w-full overflow-hidden rounded-lg border border-gray-200"
        role="application"
        aria-label="Map - click to place the pin"
      />
      <p className="text-xs text-gray-500">
        Click the map to drop the pin, then drag it onto the exact entrance.
        Latitude and longitude update automatically.
      </p>

      <div className="space-y-1">
        <span className="text-sm font-medium text-gray-700">
          Or paste a Google Maps link
        </span>
        <div className="flex gap-2">
          <input
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void applyPaste();
              }
            }}
            placeholder="https://maps.app.goo.gl/..."
            aria-label="Google Maps link"
            className="input h-10 flex-1"
          />
          <button
            type="button"
            onClick={applyPaste}
            disabled={resolving || !paste.trim()}
            className="btn-outline h-10 text-sm"
          >
            {resolving ? <Spinner className="h-4 w-4" /> : <FaPaste />} Use link
          </button>
        </div>
        <p className="text-xs text-gray-500">
          In Google Maps, find your {placeLabel}, tap <b>Share</b> →{" "}
          <b>Copy link</b> and paste it here.{" "}
          <a
            href={googleSearch}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
          >
            Open Google Maps <FaArrowUpRightFromSquare className="h-3 w-3" />
          </a>
        </p>
      </div>

      {message && (
        <p
          className={`text-sm ${message.tone === "ok" ? "text-green-700" : "text-amber-700"}`}
        >
          {message.text}
        </p>
      )}
      {value && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          Pinned at{" "}
          <span className="font-mono">
            {value.latitude}, {value.longitude}
          </span>
          <a
            href={googleMapsUrl(value)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-blue-600 hover:underline"
          >
            Check on Google Maps{" "}
            <FaArrowUpRightFromSquare className="h-3 w-3" />
          </a>
        </p>
      )}
    </div>
  );
}
