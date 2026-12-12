import { NextRequest, NextResponse } from "next/server";
import { listOrders } from "@/lib/store";
import { getSessionFromRequest } from "@/lib/session";
import { normalizeWhatsappNumber } from "@/lib/format";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const all = listOrders();

  // Admin receives all orders
  if (session?.role === "admin") {
    return NextResponse.json({ orders: all });
  }

  // Logged-in customer sees their own orders (by userId or matching WhatsApp)
  if (session) {
    const mine = all.filter(
      (o) =>
        o.user_id === session.id ||
        o.customer_whatsapp === normalizeWhatsappNumber(session.whatsapp)
    );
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
