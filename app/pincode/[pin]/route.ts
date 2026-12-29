import { cacheLife } from "next/cache";

/** India Post public PIN code directory (no key needed). Proxied so the browser has no CORS / mixed-origin issues. */
async function lookup(pin: string) {
  "use cache";
  cacheLife("days");
  const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { headers: { Accept: "application/json" } });
  // Throwing keeps failures out of the cache.
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  const data = (await res.json()) as { Status?: string; PostOffice?: { Name?: string; District?: string; State?: string }[] | null }[];
  const offices = data?.[0]?.Status === "Success" ? (data[0].PostOffice ?? []) : [];
  const first = offices[0];
  if (!first) return null;
  return {
    pincode: pin,
    city: first.District || first.Name || "",
    state: first.State || "",
    areas: [...new Set(offices.map((o) => o.Name).filter((n): n is string => Boolean(n)))],
  };
}

export async function GET(_req: Request, ctx: RouteContext<"/pincode/[pin]">) {
  const { pin } = await ctx.params;
  if (!/^[1-9]\d{5}$/.test(pin)) return Response.json({ error: "Invalid PIN code" }, { status: 400 });
  try {
    const result = await lookup(pin);
    return result ? Response.json(result) : Response.json({ error: "PIN code not found" }, { status: 404 });
  } catch {
    return Response.json({ error: "PIN code lookup is unavailable" }, { status: 502 });
  }
}
