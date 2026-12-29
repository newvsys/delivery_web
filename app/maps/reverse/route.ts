import { cacheLife } from "next/cache";

interface NominatimReverse {
  name?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

const UA = { "User-Agent": "delivery-web/1.0 (location label)", Accept: "application/json" };

/** Name of the building / complex that contains the point (e.g. "Mantri Commercio"), the way Google labels it. */
async function containingPlace(lat: string, lng: string): Promise<string> {
  "use cache";
  cacheLife("days");
  const query = `[out:json][timeout:8];is_in(${lat},${lng})->.a;(way(pivot.a)["building"]["name"];relation(pivot.a)["building"]["name"];way(pivot.a)["landuse"]["name"];);out tags 5;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { ...UA, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(8000),
  });
  // Throwing keeps failures out of the cache.
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  const { elements } = (await res.json()) as { elements: { tags?: Record<string, string> }[] };
  const named = elements.filter((e) => e.tags?.name);
  return (named.find((e) => e.tags?.building) ?? named[0])?.tags?.name ?? "";
}

/** OpenStreetMap Nominatim reverse geocoding: nearest place plus the area / city. */
async function nearest(lat: string, lng: string): Promise<NominatimReverse> {
  "use cache";
  cacheLife("days");
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({ lat, lon: lng, format: "jsonv2", zoom: "18", addressdetails: "1" }).toString();
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  return (await res.json()) as NominatimReverse;
}

/** Short "Landmark, Area, City" label from OpenStreetMap. */
async function osmLabel(lat: string, lng: string): Promise<string> {
  const [d, landmark] = await Promise.all([nearest(lat, lng), containingPlace(lat, lng).catch(() => "")]);
  const a = d.address ?? {};
  const parts = [
    landmark || d.name || a.road,
    a.suburb || a.neighbourhood || a.quarter || a.residential,
    a.city || a.town || a.village || a.city_district || a.state_district,
  ].filter((p): p is string => !!p);
  const label = Array.from(new Set(parts)).join(", ");
  return label || d.display_name?.split(",").slice(0, 3).join(",").trim() || "";
}

interface GoogleGeocode {
  status: string;
  error_message?: string;
  results: { types: string[]; formatted_address: string; address_components: { long_name: string; types: string[] }[] }[];
}

/** Google Geocoding (server-side, key from GOOGLE_MAPS_API_KEY): "Landmark, Area, City" like Zomato / Google Maps. */
async function googleLabel(lat: string, lng: string): Promise<string> {
  "use cache";
  cacheLife("days");
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.search = new URLSearchParams({ latlng: `${lat},${lng}`, language: "en", key: process.env.GOOGLE_MAPS_API_KEY ?? "" }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  // Throwing keeps failures out of the cache.
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const data = (await res.json()) as GoogleGeocode;
  if (data.status === "ZERO_RESULTS") return "";
  if (data.status !== "OK") throw new Error(`Google ${data.status}: ${data.error_message ?? ""}`);

  const words = (s?: string) => (s && /[A-Za-z]/.test(s) ? s : undefined);
  const comps = data.results.flatMap((r) => r.address_components);
  const find = (...types: string[]) => comps.find((c) => words(c.long_name) && types.some((t) => c.types.includes(t)))?.long_name;
  // Most specific result first: a named premise / point of interest, else the street.
  const named = data.results.find((r) => r.types.some((t) => ["premise", "point_of_interest", "establishment"].includes(t)));
  const landmark = find("premise", "point_of_interest", "establishment") ?? words(named?.formatted_address.split(",")[0]) ?? find("route");
  const parts = [landmark, find("sublocality_level_1", "sublocality", "neighborhood"), find("locality")].filter((p): p is string => !!p);
  return Array.from(new Set(parts)).join(", ");
}

/** Place label for coordinates: Google when a key is configured, otherwise (or on any failure) OpenStreetMap. */
async function reverse(lat: string, lng: string): Promise<string> {
  if (process.env.GOOGLE_MAPS_API_KEY) {
    try {
      const label = await googleLabel(lat, lng);
      if (label) return label;
    } catch (e) {
      console.warn("[maps/reverse] Google lookup failed, using OpenStreetMap:", (e as Error).message);
    }
  }
  return osmLabel(lat, lng);
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const latitude = Number(sp.get("lat"));
  const longitude = Number(sp.get("lng"));
  if (
    sp.get("lat") === null ||
    sp.get("lng") === null ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    return Response.json({ error: "Invalid coordinates" }, { status: 400 });
  try {
    // ~11 m precision keeps the cache effective and avoids sending exact positions upstream.
    const name = await reverse(latitude.toFixed(4), longitude.toFixed(4));
    return Response.json({ name });
  } catch {
    return Response.json({ error: "Place lookup is unavailable right now" }, { status: 502 });
  }
}
