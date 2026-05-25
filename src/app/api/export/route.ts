import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function escapeCsv(value: unknown) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes("\n") || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const where = status ? { paymentStatus: status as any } : undefined;

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { selections: true },
  });

  const headers = [
    "id",
    "employeeName",
    "employeeEmail",
    "totalAmount",
    "paymentStatus",
    "utrNumber",
    "paymentScreenshot",
    ...DAYS.flatMap((d) => [d, `${d}Amount`]),
    "createdAt",
    "updatedAt",
  ];

  const rows = [headers.join(",")];

  for (const o of orders) {
    const map: Record<string, { meal?: string; amount?: number }> = {};
    for (const s of o.selections) {
      map[s.dayName] = { meal: s.mealType as string, amount: s.amount };
    }

    const row = [
      o.id,
      o.employeeName,
      o.employeeEmail,
      o.totalAmount,
      o.paymentStatus,
      o.utrNumber ?? "",
      o.paymentScreenshot ?? "",
      ...DAYS.flatMap((d) => [map[d]?.meal ?? "", map[d]?.amount ?? 0]),
      o.createdAt.toISOString(),
      o.updatedAt.toISOString(),
    ];

    rows.push(row.map(escapeCsv).join(","));
  }

  const csv = rows.join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders${status ? `-${status}` : ""}.csv"`,
    },
  });
}
