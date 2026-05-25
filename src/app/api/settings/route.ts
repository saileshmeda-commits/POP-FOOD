import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultDaySettings, saveDaySettings, ensureAppConfig, updateBookingOpen } from "@/lib/day-settings";
import { DAY_ORDER } from "@/lib/menu";

export async function GET() {
  const settings = await ensureDefaultDaySettings();
  const config = await ensureAppConfig();

  return NextResponse.json({ settings, config });
}

export async function PUT(request: NextRequest) {
  const auth = request.cookies.get("admin_auth")?.value;
  if (auth !== "1") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as
    | { settings?: Array<Record<string, unknown>>; isBookingOpen?: boolean; weeklyMenuImage?: unknown }
    | Array<Record<string, unknown>>
    | null;

  let configChanged = false;
  if (body && !Array.isArray(body) && typeof body.isBookingOpen === "boolean") {
    await updateBookingOpen(body.isBookingOpen);
    configChanged = true;
  }

  if (body && !Array.isArray(body) && "weeklyMenuImage" in body) {
    const imageValue = body.weeklyMenuImage;
    const weeklyMenuImage = imageValue === null ? null : String(imageValue || "");
    const config = await ensureAppConfig();
    await prisma.appConfig.update({
      where: { id: config.id },
      data: { weeklyMenuImage },
    });
    configChanged = true;
  }

  const payload = Array.isArray(body) ? body : body?.settings;

  if (payload) {
    if (!Array.isArray(payload)) {
      return NextResponse.json(
        { error: "Request body must include a settings array." },
        { status: 400 },
      );
    }

    const normalized = payload.map((item) => ({
      dayName: String(item.dayName ?? ""),
      isHoliday: Boolean(item.isHoliday),
      isNonVegAvailable: Boolean(item.isNonVegAvailable),
    }));

    const invalidDay = normalized.find(
      (item) => !DAY_ORDER.includes(item.dayName as (typeof DAY_ORDER)[number]),
    );

    if (invalidDay) {
      return NextResponse.json(
        { error: `Invalid day name: ${invalidDay.dayName}` },
        { status: 400 },
      );
    }

    const settings = await saveDaySettings(normalized);
    const config = await ensureAppConfig();
    return NextResponse.json({ settings, config });
  } else if (configChanged) {
    const settings = await ensureDefaultDaySettings();
    const config = await ensureAppConfig();
    return NextResponse.json({ settings, config });
  }

  return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
}