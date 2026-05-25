import { NextRequest, NextResponse } from "next/server";

export async function POST(_request: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set("admin_auth", "", {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });

  return res;
}
