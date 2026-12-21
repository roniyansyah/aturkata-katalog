import { NextRequest, NextResponse } from "next/server";
import {
  fetchSupabaseCatalog,
  findSupabaseVoucherByCode,
} from "@/lib/supabase/sync";
import { evaluateVoucher } from "@/lib/voucher-engine";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, "voucher-validate", {
    limit: 25,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const body = (await req.json()) as {
    code?: string;
    cart?: Array<{ itemId: string; qty: number }>;
  };

  const { items: allItems } = await fetchSupabaseCatalog(false);
  const lines = (body.cart || [])
    .map((entry) => {
      const item = allItems.find((i) => i.id === entry.itemId);
      if (!item) return null;
      const qty = Math.floor(Number(entry.qty));
      if (!Number.isFinite(qty) || qty < 1) return null;
      return { item, qty: Math.min(999, qty) };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (lines.length === 0) {
    return NextResponse.json(
      { valid: false, message: "Keranjang masih kosong." },
      { status: 400 }
    );
  }

  const code = (body.code || "").trim();
  const voucher = await findSupabaseVoucherByCode(code);
  const result = evaluateVoucher(voucher ?? undefined, code, lines);

  return NextResponse.json(result, { status: result.valid ? 200 : 400 });
}
