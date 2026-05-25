import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function isPaymentStatus(value: unknown) {
  return value === "Pending" || value === "AwaitingVerification" || value === "Verified";
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const orderId = Number(id);

  if (!Number.isInteger(orderId)) {
    return NextResponse.json({ error: "Invalid order id." }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { selections: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const orderId = Number(id);

  if (!Number.isInteger(orderId)) {
    return NextResponse.json({ error: "Invalid order id." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as
    | {
        utrNumber?: unknown;
        paymentStatus?: unknown;
        paymentScreenshot?: unknown;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updateData: {
    utrNumber?: string | null;
    paymentStatus?: "Pending" | "AwaitingVerification" | "Verified";
    paymentScreenshot?: string | null;
  } = {};

  if (body.utrNumber !== undefined) {
    const utrNumber = String(body.utrNumber ?? "").trim();

    if (!/^\d{12}$/.test(utrNumber)) {
      return NextResponse.json(
        { error: "UTR number must be exactly 12 digits." },
        { status: 400 },
      );
    }

    updateData.utrNumber = utrNumber;
  }

  if (body.paymentScreenshot !== undefined) {
    const screenshot = body.paymentScreenshot === null ? null : String(body.paymentScreenshot || "");
    updateData.paymentScreenshot = screenshot;
  }

  if (body.paymentStatus !== undefined) {
    if (!isPaymentStatus(body.paymentStatus)) {
      return NextResponse.json(
        { error: "Invalid payment status." },
        { status: 400 },
      );
    }

    // only allow setting Verified via admin cookie
    if (body.paymentStatus === "Verified") {
      const auth = request.cookies.get("admin_auth")?.value;
      if (auth !== "1") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    updateData.paymentStatus = body.paymentStatus;
  }

  const order = await prisma.order.update({
    where: { id: orderId },
    data: updateData,
    include: { selections: true },
  });

  return NextResponse.json({ order });
}