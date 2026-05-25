import { NextRequest, NextResponse } from "next/server";
import { ensureDefaultDaySettings, ensureAppConfig } from "@/lib/day-settings";
import { DAY_ORDER, MEAL_PRICES, type MealType } from "@/lib/menu";
import { prisma } from "@/lib/prisma";

function isMealType(value: unknown): value is MealType {
  return value === "Veg" || value === "NonVeg" || value === "None";
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  // protect status queries for admin only
  if (status) {
    const auth = request.cookies.get("admin_auth")?.value;
    if (auth !== "1") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const orders = await prisma.order.findMany({
    where: status ? { paymentStatus: status as never } : undefined,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      selections: true,
    },
  });

  return NextResponse.json({ orders });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | {
        employeeName?: unknown;
        employeeEmail?: unknown;
        selections?: Array<Record<string, unknown>>;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const employeeName = String(body.employeeName ?? "").trim();
  const employeeEmail = String(body.employeeEmail ?? "").trim();

  const config = await ensureAppConfig();
  if (!config.isBookingOpen) {
    return NextResponse.json({ error: "Bookings are currently closed." }, { status: 403 });
  }

  if (!employeeName || !employeeEmail) {
    return NextResponse.json(
      { error: "Employee name and email are required." },
      { status: 400 },
    );
  }

  const settings = await ensureDefaultDaySettings();
  const activeSettings = settings.filter((setting) => !setting.isHoliday);
  const selectionsMap = new Map<string, MealType>();

  for (const selection of body.selections ?? []) {
    const dayName = String(selection.dayName ?? "");
    const mealType = selection.mealType;

    if (!DAY_ORDER.includes(dayName as (typeof DAY_ORDER)[number])) {
      return NextResponse.json(
        { error: `Invalid day selection: ${dayName}` },
        { status: 400 },
      );
    }

    if (!isMealType(mealType)) {
      return NextResponse.json(
        { error: `Invalid meal type for ${dayName}.` },
        { status: 400 },
      );
    }

    selectionsMap.set(dayName, mealType);
  }

  const orderedSelections = activeSettings.map((setting) => ({
    dayName: setting.dayName,
    mealType: selectionsMap.get(setting.dayName) ?? "None",
  }));

  for (const setting of activeSettings) {
    const mealType = selectionsMap.get(setting.dayName) ?? "None";

    if (mealType === "NonVeg" && !setting.isNonVegAvailable) {
      return NextResponse.json(
        {
          error: `${setting.dayName} does not allow Non-Veg for this week.`,
        },
        { status: 400 },
      );
    }
  }

  const computedSelections = orderedSelections.map((selection) => ({
    ...selection,
    amount: MEAL_PRICES[selection.mealType],
  }));

  const totalAmount = computedSelections.reduce(
    (sum, selection) => sum + selection.amount,
    0,
  );

  const order = await prisma.order.create({
    data: {
      employeeName,
      employeeEmail,
      totalAmount,
      paymentStatus: "Pending",
      selections: {
        create: computedSelections,
      },
    },
    include: {
      selections: true,
    },
  });

  return NextResponse.json({ order });
}