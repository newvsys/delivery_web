export interface LatLng {
  latitude: number;
  longitude: number;
}

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  Math.abs(lat) <= 90 &&
  Math.abs(lng) <= 180;

/** 6 decimals (~10 cm) is plenty for a store or outlet location. */
export const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

/**
 * Reads coordinates from plain "lat, lng" text or a Google Maps URL, e.g.
 *  - 13.0418, 80.2341
 *  - https://www.google.com/maps/place/.../@13.0418,80.2341,17z/data=!3d13.0419!4d80.2342  (the !3d/!4d pin wins over the @ view)
 *  - https://maps.google.com/?q=13.0418,80.2341   (also ll=, query=, destination=, center=)
 */
export function parseCoordinates(input: string): LatLng | null {
  const text = decodeURIComponent(input.trim().replace(/\+/g, " "));
  const patterns = [
    new RegExp(String.raw`!3d${NUM}!4d${NUM}`),
    new RegExp(
      String.raw`[?&](?:q|ll|query|destination|center|sll)=(?:loc:)?\s*${NUM}\s*,\s*${NUM}`,
    ),
    new RegExp(String.raw`@${NUM},${NUM}`),
    new RegExp(String.raw`^${NUM}\s*[, ]\s*${NUM}$`),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && valid(Number(m[1]), Number(m[2])))
      return {
        latitude: round6(Number(m[1])),
        longitude: round6(Number(m[2])),
      };
  }
  return null;
}

/** Short share links (maps.app.goo.gl/..., goo.gl/maps/...) must be expanded server-side to read their coordinates. */
export function isShortMapsLink(input: string): boolean {
  try {
    const u = new URL(input.trim());
    return (
      u.hostname === "maps.app.goo.gl" ||
      (u.hostname === "goo.gl" && u.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}

export const googleMapsUrl = (p: LatLng) =>
  `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`;

/** True for links copied from Google Maps (full or short share links). */
export function isGoogleMapsLink(input: string): boolean {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (isShortMapsLink(input)) return true;
    const host = u.hostname.replace(/^www\./, "");
    return (
      host === "maps.google.com" ||
      ((host === "google.com" || /^google\.[a-z.]+$/.test(host)) &&
        u.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}
