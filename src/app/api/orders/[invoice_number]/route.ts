import { NextRequest, NextResponse } from "next/server";
import {
  findOrderByInvoice,
  getStoreSettings,
  updateOrderStatuses,
} from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";
import type { FulfillmentStatus, InvoiceStatus } from "@/types/catalog";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ invoice_number: string }> }
) {
  const { invoice_number } = await context.params;
  const order = findOrderByInvoice(invoice_number);

  if (!order) {
    return NextResponse.json(
      { error: "Invoice tidak ditemukan." },
      { status: 404 }
    );
  }

  const session = getSessionFromRequest(req);
  const token = req.nextUrl.searchParams.get("t");
  const waLast4 = req.nextUrl.searchParams.get("wa4");

  const isOwnerOrAdmin =
    session?.role === "admin" ||
    (session && order.user_id === session.id) ||
    (token && token === order.access_token) ||
    (waLast4 &&
      waLast4.length === 4 &&
      order.customer_whatsapp.endsWith(waLast4));

  const settings = getStoreSettings();

  return NextResponse.json({
    order: isOwnerOrAdmin
      ? order
      : {
          ...order,
          access_token: "",
          payment_proof_url: order.payment_proof_url ? "verified-hidden" : null,
          logs: undefined,
        },
    canUploadProof: Boolean(isOwnerOrAdmin),
    settings,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ invoice_number: string }> }
) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const { invoice_number } = await context.params;
  const body = (await req.json()) as {
    invoice_status?: InvoiceStatus;
    fulfillment_status?: FulfillmentStatus;
    note?: string;
  };

  const result = updateOrderStatuses({
    invoiceNumber: invoice_number,
    invoiceStatus: body.invoice_status,
    fulfillmentStatus: body.fulfillment_status,
    actor: `admin:${session.id}`,
    note: body.note,
  });

  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error || "Gagal memperbarui pesanan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ order: result.order });
}
