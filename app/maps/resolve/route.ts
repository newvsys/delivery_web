import { isShortMapsLink, parseCoordinates } from "@/lib/geo";

const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "www.google.com",
  "google.com",
  "maps.google.com",
  "consent.google.com",
]);

/**
 * Expands a Google Maps short share link (maps.app.goo.gl/...) by following its redirects and reads the coordinates
 * from the final Google Maps URL. Only Google hosts are followed.
 */
export async function GET(req: Request) {
  const input = new URL(req.url).searchParams.get("url") ?? "";
  if (!isShortMapsLink(input))
    return Response.json(
      { error: "Not a Google Maps share link" },
      { status: 400 },
    );

  let current = input;
  try {
    for (let hop = 0; hop < 6; hop++) {
      const found = parseCoordinates(current);
      if (found) return Response.json(found);
      const url = new URL(current);
      if (!ALLOWED_HOSTS.has(url.hostname)) break;
      // Consent interstitials carry the real target in ?continue=.
      const next =
        url.hostname === "consent.google.com"
          ? url.searchParams.get("continue")
          : null;
      if (next) {
        current = next;
        continue;
      }
      const res = await fetch(current, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (delivery-web location picker)" },
      });
      const location = res.headers.get("location");
      if (!location) {
        // Some links answer 200 with the target in the page; look for coordinates there.
        const body =
          res.status === 200 ? (await res.text()).slice(0, 200_000) : "";
        const inBody = parseCoordinates(
          body.match(/https:\/\/www\.google\.com\/maps\/[^"'\s]+/)?.[0] ?? "",
        );
        return inBody
          ? Response.json(inBody)
          : Response.json(
              { error: "No location found in this link" },
              { status: 404 },
            );
      }
      current = new URL(location, current).toString();
    }
  } catch {
    return Response.json({ error: "Couldn't open this link" }, { status: 502 });
  }
  return Response.json(
    { error: "No location found in this link" },
    { status: 404 },
  );
}
