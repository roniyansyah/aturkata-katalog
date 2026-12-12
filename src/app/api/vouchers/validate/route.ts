import { NextRequest, NextResponse } from "next/server";
import { findVoucherByCode, listItems } from "@/lib/store";
import { evaluateVoucher } from "@/lib/voucher-engine";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    code?: string;
    cart?: Array<{ itemId: string; qty: number }>;
  };

  const allItems = listItems(false);
  const lines = (body.cart || [])
    .map((entry) => {
      const item = allItems.find((i) => i.id === entry.itemId);
      if (!item) return null;
      return { item, qty: Math.max(1, Math.floor(Number(entry.qty || 1))) };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (lines.length === 0) {
    return NextResponse.json(
      { valid: false, message: "Keranjang masih kosong." },
      { status: 400 }
    );
  }

  const code = body.code || "";
  const voucher = findVoucherByCode(code);
  const result = evaluateVoucher(voucher, code, lines);

  return NextResponse.json(result, { status: result.valid ? 200 : 400 });
}
