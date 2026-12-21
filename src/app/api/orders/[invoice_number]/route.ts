import { NextRequest, NextResponse } from "next/server";
import {
  deleteSupabaseOrderByInvoice,
  fetchSupabaseSettings,
  findSupabaseOrderByInvoice,
  updateSupabaseOrderStatuses,
} from "@/lib/supabase/sync";
import { getSessionFromRequest } from "@/lib/session";
import { normalizeWhatsappNumber } from "@/lib/format";
import type { FulfillmentStatus, InvoiceStatus } from "@/types/catalog";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ invoice_number: string }> }
) {
  const { invoice_number } = await context.params;
  const order = await findSupabaseOrderByInvoice(invoice_number);

  if (!order) {
    return NextResponse.json(
      { error: "Invoice tidak ditemukan." },
      { status: 404 }
    );
  }

  const session = getSessionFromRequest(req);
  const token = req.nextUrl.searchParams.get("t");
  const waLast4 = req.nextUrl.searchParams.get("wa4");
  const normalizedWa = normalizeWhatsappNumber(session?.whatsapp || "");
  const normalizedEmail = (session?.email || "").trim().toLowerCase();

  const isOwnerOrAdmin =
    session?.role === "admin" ||
    Boolean(session && order.user_id === session.id) ||
    Boolean(session && normalizedWa && order.customer_whatsapp === normalizedWa) ||
    Boolean(
      session &&
        normalizedEmail &&
        order.customer_email?.trim().toLowerCase() === normalizedEmail
    ) ||
    Boolean(token && token === order.access_token) ||
    Boolean(
      waLast4 &&
        waLast4.length === 4 &&
        order.customer_whatsapp.endsWith(waLast4)
    );

  const settings = await fetchSupabaseSettings();

  return NextResponse.json({
    order: isOwnerOrAdmin
      ? order
      : {
          ...order,
          access_token: "",
          customer_name: "Pembeli (Terverifikasi)",
          customer_whatsapp: "••••",
          customer_email: null,
          customer_notes: null,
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

  const result = await updateSupabaseOrderStatuses({
    invoiceNumber: invoice_number,
    invoiceStatus: body.invoice_status,
    fulfillmentStatus: body.fulfillment_status,
    actor: `admin:${session.id}`,
    note: body.note,
  });

  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error || "Gagal memperbarui pesanan." },
      { status: result.status || 404 }
    );
  }

  return NextResponse.json({ order: result.order });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ invoice_number: string }> }
) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  }

  const { invoice_number } = await context.params;
  const result = await deleteSupabaseOrderByInvoice(invoice_number);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || "Gagal menghapus invoice." },
      { status: result.status || 400 }
    );
  }

  return NextResponse.json({ ok: true });
}

