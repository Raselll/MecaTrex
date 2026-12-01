import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const make = (p.get("make") || "").trim();
  const model = (p.get("model") || "").trim();
  const year = p.get("year") || "";
  const color = p.get("color") || "C0C0C0";
  const empty = () => NextResponse.json({ photo: null }, { headers: { "Cache-Control": "no-store" } });
  if (!make || !model || make.length > 50 || model.length > 60 || !/^\d{4}$/.test(year)) return empty();
  const key = process.env.HYKE_PUBLIC_KEY?.trim();
  if (!key?.startsWith("hyke_pub_")) return empty();
  const query = new URLSearchParams({
    key, make, model, year,
    color: /^[0-9a-f]{6}$/i.test(color) ? color : "silver",
    angle: "front-3q", background: "FFFFFF", width: "768", format: "webp",
  });
  return NextResponse.json({ photo: { url: "https://api.hykestudio.com/v1/vehicle?" + query.toString() } }, { headers: { "Cache-Control": "no-store" } });
}
