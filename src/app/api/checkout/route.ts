import { NextRequest, NextResponse } from "next/server";
import {
  attachSupabaseGatewayInfo,
  createSupabaseOrder,
} from "@/lib/supabase/sync";
import {
  isValidWhatsappNumber,
  normalizeWhatsappNumber,
} from "@/lib/format";
import { createDuitkuTransaction } from "@/lib/payments/duitku";
import {
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { PaymentMethod, UserSession } from "@/types/catalog";

function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") || "";
  if (proto.split(",")[0].trim() === "https") return true;
  return req.nextUrl.protocol === "https:";
}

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
    saveWhatsappToProfile?: boolean;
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

  let updatedUser: UserSession | undefined;
  if (session && body.saveWhatsappToProfile && !session.whatsapp) {
    const cleanPhone = normalizeWhatsappNumber(body.customerWhatsapp);
    const admin = createSupabaseAdminClient();
    if (admin && cleanPhone) {
      try {
        const { error: profErr } = await admin.from("profiles").upsert({
          id: session.id,
          full_name: session.full_name,
          phone: cleanPhone,
          role: session.role,
          updated_at: new Date().toISOString(),
        });
        if (!profErr) {
          updatedUser = { ...session, whatsapp: cleanPhone };
          try {
            const { data: existingAuth } = await admin.auth.admin.getUserById(
              session.id
            );
            await admin.auth.admin.updateUserById(session.id, {
              user_metadata: {
                ...(existingAuth.user?.user_metadata || {}),
                phone: cleanPhone,
              },
            });
          } catch {
            // Non-fatal
          }
        }
      } catch {
        // Never fail a created order just because profile WA sync failed
      }
    }
  }

  const res = NextResponse.json({
    order: finalOrder,
    invoiceUrl: `/invoice/${finalOrder.invoice_number}?t=${finalOrder.access_token}`,
    ...(updatedUser ? { updatedUser } : {}),
  });

  if (updatedUser) {
    const token = signSessionToken(updatedUser);
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(req),
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return res;
}
