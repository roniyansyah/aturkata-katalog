import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { normalizeWhatsappNumber } from "@/lib/format";
import {
  findSupabaseOrderByInvoice,
  saveSupabasePaymentProof,
} from "@/lib/supabase/sync";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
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

  const body = (await req.json()) as {
    dataUrl?: string;
    mimeType?: string;
    sizeBytes?: number;
    accessToken?: string;
    wa4?: string;
    waLast4?: string;
  };

  const session = getSessionFromRequest(req);
  const token = body.accessToken || req.nextUrl.searchParams.get("t") || "";
  const waLast4 =
    body.wa4 || body.waLast4 || req.nextUrl.searchParams.get("wa4") || "";
  const normalizedWa = normalizeWhatsappNumber(session?.whatsapp || "");
  const normalizedEmail = (session?.email || "").trim().toLowerCase();

  const isAdmin = session?.role === "admin";
  const isAuthorized =
    isAdmin ||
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

  if (!isAuthorized) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengunggah bukti untuk invoice ini." },
      { status: 403 }
    );
  }

  const dataUrl = (body.dataUrl || "").trim();
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    return NextResponse.json(
      { error: "Format file bukti bayar tidak valid." },
      { status: 400 }
    );
  }

  const detectedMime = match[1].toLowerCase();
  const ext = ALLOWED_MIME_TYPES[detectedMime];
  if (!ext) {
    return NextResponse.json(
      { error: "Format file harus JPG, PNG, WebP, atau PDF." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file bukti bayar maksimal 5 MB." },
      { status: 400 }
    );
  }

  const result = await saveSupabasePaymentProof({
    order,
    fileBuffer: buffer,
    mimeType: detectedMime,
    extension: ext,
    uploadedBy: isAdmin ? "admin" : "customer",
    actor: isAdmin ? `admin:${session!.id}` : session ? `user:${session.id}` : "customer",
  });

  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error || "Gagal mengunggah bukti bayar." },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({ order: result.order });
}
