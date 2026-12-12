import crypto from "crypto";
import type { Order } from "@/types/catalog";

export interface DuitkuConfigStatus {
  configured: boolean;
  env: "sandbox" | "production";
  merchantCodeSet: boolean;
  apiKeySet: boolean;
}

export function getDuitkuConfigStatus(): DuitkuConfigStatus {
  const merchantCode = process.env.DUITKU_MERCHANT_CODE?.trim() || "";
  const apiKey = process.env.DUITKU_API_KEY?.trim() || "";
  const env =
    process.env.DUITKU_ENV === "production" ? "production" : "sandbox";

  return {
    configured: Boolean(merchantCode && apiKey),
    env,
    merchantCodeSet: Boolean(merchantCode),
    apiKeySet: Boolean(apiKey),
  };
}

export function verifyDuitkuCallbackSignature(params: {
  merchantCode: string;
  amount: string;
  merchantOrderId: string;
  signature: string;
}): boolean {
  const expectedMerchant = process.env.DUITKU_MERCHANT_CODE?.trim() || "";
  const apiKey = process.env.DUITKU_API_KEY?.trim() || "";

  if (!expectedMerchant || !apiKey) return false;
  if (params.merchantCode !== expectedMerchant) return false;

  const expectedSignature = crypto
    .createHash("md5")
    .update(
      `${expectedMerchant}${params.amount}${params.merchantOrderId}${apiKey}`
    )
    .digest("hex");

  return expectedSignature.toLowerCase() === params.signature.toLowerCase();
}

export async function createDuitkuTransaction(order: Order, baseUrl: string): Promise<{
  paymentUrl: string;
  reference: string;
}> {
  const status = getDuitkuConfigStatus();
  const merchantCode = process.env.DUITKU_MERCHANT_CODE?.trim() || "";
  const apiKey = process.env.DUITKU_API_KEY?.trim() || "";

  if (!status.configured) {
    // Graceful fallback URL pointing to invoice simulation state when gateway keys are absent
    return {
      paymentUrl: `${baseUrl}/invoice/${order.invoice_number}?t=${order.access_token}&gateway=manual-fallback`,
      reference: `FALLBACK-${order.invoice_number}`,
    };
  }

  const endpoint =
    status.env === "production"
      ? "https://passport.duitku.com/webapi/api/merchant/v2/inquiry"
      : "https://sandbox.duitku.com/webapi/api/merchant/v2/inquiry";

  const paymentAmount = Math.round(order.total_amount);
  const signature = crypto
    .createHash("md5")
    .update(`${merchantCode}${order.invoice_number}${paymentAmount}${apiKey}`)
    .digest("hex");

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchantCode,
        paymentAmount,
        merchantOrderId: order.invoice_number,
        productDetails: order.items.map((i) => `${i.item_name} x${i.qty}`).join(", "),
        email: order.customer_email || "customer@aturkata.my.id",
        phoneNumber: order.customer_whatsapp,
        customerVaName: order.customer_name,
        callbackUrl: `${baseUrl}/api/webhook/duitku`,
        returnUrl: `${baseUrl}/invoice/${order.invoice_number}?t=${order.access_token}`,
        signature,
        expiryPeriod: 1440,
      }),
    });

    const data = (await res.json()) as {
      paymentUrl?: string;
      reference?: string;
      statusMessage?: string;
    };

    if (res.ok && data.paymentUrl) {
      return {
        paymentUrl: data.paymentUrl,
        reference: data.reference || order.invoice_number,
      };
    }
  } catch (err) {
    console.warn("[Duitku] Failed to reach gateway, using fallback invoice link:", err);
  }

  return {
    paymentUrl: `${baseUrl}/invoice/${order.invoice_number}?t=${order.access_token}`,
    reference: `DUITKU-${order.invoice_number}`,
  };
}
