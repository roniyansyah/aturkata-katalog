import { NextRequest, NextResponse } from "next/server";
import { listPublicSupabaseVouchers } from "@/lib/supabase/sync";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, "voucher-public", {
    limit: 40,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const result = await listPublicSupabaseVouchers();
  if (result.error) {
    return NextResponse.json(
      { vouchers: [], error: result.error },
      { status: result.status || 500 }
    );
  }

  return NextResponse.json({ vouchers: result.vouchers });
}
