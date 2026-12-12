import { NextRequest, NextResponse } from "next/server";
import { attachPaymentProof, findOrderByInvoice } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(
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

  const body = (await req.json()) as {
    accessToken?: string;
    waLast4?: string;
    dataUrl?: string;
    mimeType?: string;
    sizeBytes?: number;
  };

  const session = getSessionFromRequest(req);
  const isAdmin = session?.role === "admin";
  const isOwnerUser = Boolean(session && order.user_id === session.id);
  const hasValidToken = Boolean(
    body.accessToken && body.accessToken === order.access_token
  );
  const hasValidWa4 = Boolean(
    body.waLast4 &&
      body.waLast4.trim().length === 4 &&
      order.customer_whatsapp.endsWith(body.waLast4.trim())
  );

  if (!isAdmin && !isOwnerUser && !hasValidToken && !hasValidWa4) {
    return NextResponse.json(
      {
        error:
          "Verifikasi kepemilikan gagal. Gunakan tautan invoice asli atau masukkan 4 digit terakhir nomor WhatsApp pembeli.",
      },
      { status: 403 }
    );
  }

  if (!body.dataUrl || !body.mimeType) {
    return NextResponse.json(
      { error: "Berkas bukti pembayaran tidak ditemukan." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
    return NextResponse.json(
      {
        error:
          "Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.",
      },
      { status: 400 }
    );
  }

  const estimatedBytes =
    body.sizeBytes ?? Math.round((body.dataUrl.length * 3) / 4);
  if (estimatedBytes > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file melebihi batas maksimal 5 MB." },
      { status: 400 }
    );
  }

  const updated = attachPaymentProof({
    invoiceNumber: order.invoice_number,
    proofUrl: body.dataUrl,
    proofPath: `proofs/${order.invoice_number}-${Date.now()}`,
    uploadedBy: isAdmin ? "admin" : "customer",
  });

  return NextResponse.json({ order: updated });
}
