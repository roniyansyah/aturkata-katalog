import { NextRequest, NextResponse } from "next/server";
import { listSupabaseOrders } from "@/lib/supabase/sync";
import { getSessionFromRequest } from "@/lib/session";
import { normalizeWhatsappNumber } from "@/lib/format";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const { orders: all, error, status } = await listSupabaseOrders();

  if (error) {
    return NextResponse.json(
      { orders: [], error },
      { status: status || 500 }
    );
  }

  // Admin receives all orders
  if (session?.role === "admin") {
    return NextResponse.json({ orders: all });
  }

  // Logged-in customer sees their own orders (by userId, non-empty WhatsApp, or matching email)
  if (session) {
    const normalizedWa = normalizeWhatsappNumber(session.whatsapp || "");
    const normalizedEmail = (session.email || "").trim().toLowerCase();

    const mine = all.filter((o) => {
      if (o.user_id && o.user_id === session.id) return true;
      if (normalizedWa && o.customer_whatsapp === normalizedWa) return true;
      if (
        normalizedEmail &&
        o.customer_email &&
        o.customer_email.trim().toLowerCase() === normalizedEmail
      ) {
        return true;
      }
      return false;
    });
    return NextResponse.json({ orders: mine });
  }

  // Guest lookup by exact invoice + last 4 digits of WhatsApp
  const invoice = req.nextUrl.searchParams.get("invoice")?.trim();
  const waLast4 = req.nextUrl.searchParams.get("wa4")?.trim();

  if (invoice && waLast4 && waLast4.length === 4) {
    const matched = all.filter(
      (o) =>
        o.invoice_number.toUpperCase() === invoice.toUpperCase() &&
        o.customer_whatsapp.endsWith(waLast4)
    );
    return NextResponse.json({ orders: matched });
  }

  return NextResponse.json({ orders: [] });
}
