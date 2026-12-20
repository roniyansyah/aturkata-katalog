import { NextRequest, NextResponse } from "next/server";
import { verifyDuitkuCallbackSignature } from "@/lib/payments/duitku";
import { updateSupabaseOrderStatuses } from "@/lib/supabase/sync";

export async function POST(req: NextRequest) {
  let payload: Record<string, string> = {};
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    payload = await req.json();
  } else {
    const formData = await req.formData();
    formData.forEach((value, key) => {
      payload[key] = String(value);
    });
  }

  const merchantCode = payload.merchantCode || "";
  const amount = payload.amount || "";
  const merchantOrderId = payload.merchantOrderId || "";
  const signature = payload.signature || "";
  const resultCode = payload.resultCode || "";
  const reference = payload.reference || merchantOrderId;

  if (
    !verifyDuitkuCallbackSignature({
      merchantCode,
      amount,
      merchantOrderId,
      signature,
    })
  ) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const isSuccess = resultCode === "00";
  const result = await updateSupabaseOrderStatuses({
    invoiceNumber: merchantOrderId,
    invoiceStatus: isSuccess ? "paid" : "cancelled",
    actor: "webhook_duitku",
    idempotencyKey: `duitku-${reference}-${resultCode}`,
    note: `Callback Duitku diterima (resultCode=${resultCode}, ref=${reference}).`,
  });

  if (result.error) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status || 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    duplicate: Boolean(result.duplicate),
  });
}
