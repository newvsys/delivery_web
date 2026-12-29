import { cacheLife } from "next/cache";

export interface PlaceResult {
  name: string;
  latitude: number;
  longitude: number;
}

/** OpenStreetMap Nominatim place search (free, no key). Proxied to send an identifying User-Agent and to cache results. */
async function search(q: string): Promise<PlaceResult[]> {
  "use cache";
  cacheLife("days");
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q,
    format: "jsonv2",
    countrycodes: "in",
    limit: "6",
    addressdetails: "0",
  }).toString();
  const res = await fetch(url, {
    headers: {
      "User-Agent": "delivery-web/1.0 (merchant location picker)",
      Accept: "application/json",
    },
  });
  // Throwing keeps failures out of the cache.
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  const data = (await res.json()) as {
    display_name: string;
    lat: string;
    lon: string;
  }[];
  return data.map((d) => ({
    name: d.display_name,
    latitude: Number(d.lat),
    longitude: Number(d.lon),
  }));
}

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 200);
  if (q.length < 3)
    return Response.json(
      { error: "Type at least 3 characters" },
      { status: 400 },
    );
  try {
    return Response.json(await search(q.toLowerCase()));
  } catch {
    return Response.json(
      { error: "Place search is unavailable right now" },
      { status: 502 },
    );
  }
}
