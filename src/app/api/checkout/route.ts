import { NextRequest, NextResponse } from "next/server";
import {
  attachSupabaseGatewayInfo,
  createSupabaseOrder,
} from "@/lib/supabase/sync";
import { isValidWhatsappNumber } from "@/lib/format";
import { createDuitkuTransaction } from "@/lib/payments/duitku";
import { getSessionFromRequest } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { PaymentMethod } from "@/types/catalog";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, "checkout", {
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const body = (await req.json()) as {
    customerName?: string;
    customerWhatsapp?: string;
    customerEmail?: string;
    customerNotes?: string;
    paymentMethod?: PaymentMethod;
    voucherCode?: string;
    cart?: Array<{ itemId: string; qty: number }>;
  };

  if (!body.customerName || body.customerName.trim().length < 2) {
    return NextResponse.json(
      { error: "Nama lengkap wajib diisi." },
      { status: 400 }
    );
  }

  if (!body.customerWhatsapp || !isValidWhatsappNumber(body.customerWhatsapp)) {
    return NextResponse.json(
      { error: "Nomor WhatsApp tidak valid. Gunakan format 08... atau 628..." },
      { status: 400 }
    );
  }

  const cleanEmail = (body.customerEmail || "").trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return NextResponse.json(
      { error: "Alamat email wajib diisi dengan format yang valid." },
      { status: 400 }
    );
  }

  const session = getSessionFromRequest(req);
  const result = await createSupabaseOrder({
    userId: session?.id || null,
    customerName: body.customerName,
    customerWhatsapp: body.customerWhatsapp,
    customerEmail: cleanEmail,
    customerNotes: body.customerNotes || null,
    paymentMethod: body.paymentMethod === "duitku" ? "duitku" : "manual",
    voucherCode: body.voucherCode || null,
    cart: Array.isArray(body.cart) ? body.cart : [],
  });

  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error || "Gagal membuat pesanan." },
      { status: result.status || 400 }
    );
  }

  let finalOrder = result.order;

  if (finalOrder.payment_method === "duitku") {
    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;
    const gateway = await createDuitkuTransaction(finalOrder, baseUrl);
    finalOrder =
      (await attachSupabaseGatewayInfo(
        finalOrder.invoice_number,
        gateway.paymentUrl,
        gateway.reference
      )) || finalOrder;
  }

  return NextResponse.json({
    order: finalOrder,
    invoiceUrl: `/invoice/${finalOrder.invoice_number}?t=${finalOrder.access_token}`,
  });
}
