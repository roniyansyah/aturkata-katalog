import crypto from "crypto";
import type {
  CatalogItem,
  FulfillmentStatus,
  InvoiceStatus,
  Order,
  OrderItemSnapshot,
  PaymentLog,
  PaymentMethod,
  Voucher,
} from "@/types/catalog";
import {
  createSupabaseAdminClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { evaluateVoucher } from "@/lib/voucher-engine";
import { normalizeWhatsappNumber } from "@/lib/format";
import {
  isUuid,
  normalizeItemRow,
  normalizeOrderItemRow,
  normalizeOrderRow,
  normalizePaymentLogRow,
} from "@/lib/supabase/shared";
import { fetchSupabaseSettings } from "@/lib/supabase/settings";
import { findSupabaseVoucherByCode } from "@/lib/supabase/vouchers";

async function hydrateOrders(
  orderRows: Array<Record<string, unknown>>,
  includeLogs = false
): Promise<Order[]> {
  if (orderRows.length === 0) return [];
  const client = createSupabaseAdminClient();
  if (!client) return [];

  const orderIds = orderRows.map((o) => String(o.id));
  const [{ data: itemRows }, logsResp] = await Promise.all([
    client.from("order_items").select("*").in("order_id", orderIds),
    includeLogs
      ? client
          .from("payment_logs")
          .select("*")
          .in("order_id", orderIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  const itemsByOrder = new Map<string, OrderItemSnapshot[]>();
  for (const raw of itemRows || []) {
    const snap = normalizeOrderItemRow(raw as Record<string, unknown>);
    const list = itemsByOrder.get(snap.order_id) || [];
    list.push(snap);
    itemsByOrder.set(snap.order_id, list);
  }

  const logsByOrder = new Map<string, PaymentLog[]>();
  if (includeLogs && Array.isArray(logsResp.data)) {
    for (const raw of logsResp.data) {
      const log = normalizePaymentLogRow(raw as Record<string, unknown>);
      const list = logsByOrder.get(log.order_id) || [];
      list.push(log);
      logsByOrder.set(log.order_id, list);
    }
  }

  return orderRows.map((row) => {
    const id = String(row.id);
    return normalizeOrderRow(
      row,
      itemsByOrder.get(id) || [],
      includeLogs ? logsByOrder.get(id) || [] : undefined
    );
  });
}

async function resolveProofSignedUrl(order: Order): Promise<Order> {
  if (!order.payment_proof_path) return order;
  const client = createSupabaseAdminClient();
  if (!client) return order;

  const { data } = await client.storage
    .from("payment-proofs")
    .createSignedUrl(order.payment_proof_path, 3600);

  if (data?.signedUrl) {
    return { ...order, payment_proof_url: data.signedUrl };
  }
  return order;
}

export async function expireOverdueSupabaseOrders(): Promise<void> {
  const client = createSupabaseAdminClient();
  if (!client) return;

  const nowIso = new Date().toISOString();
  const { data: overdue } = await client
    .from("orders")
    .select("id")
    .eq("invoice_status", "unpaid")
    .lt("expires_at", nowIso);

  if (!overdue || overdue.length === 0) return;

  for (const row of overdue) {
    const orderId = String(row.id);
    const { data: oItems } = await client
      .from("order_items")
      .select("item_id, qty")
      .eq("order_id", orderId);

    for (const it of oItems || []) {
      if (it.item_id) {
        await client.rpc("restore_item_stock", {
          p_item_id: it.item_id,
          p_qty: Number(it.qty ?? 1),
        });
      }
    }

    await client
      .from("orders")
      .update({ invoice_status: "expired", updated_at: nowIso })
      .eq("id", orderId);

    await client.from("payment_logs").insert({
      order_id: orderId,
      event_type: "invoice_expired",
      actor: "system",
      note: "Invoice melewati batas waktu pembayaran dan stok dikembalikan.",
    });
  }
}

export async function listSupabaseOrders(): Promise<{
  orders: Order[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { orders: [], error: MISSING_SECRET_ERROR, status: 503 };

  await expireOverdueSupabaseOrders();

  const { data, error } = await client
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return { orders: [], error: error.message, status: 500 };
  const hydrated = await hydrateOrders(
    (data || []) as Array<Record<string, unknown>>,
    true
  );
  const withSigned = await Promise.all(hydrated.map(resolveProofSignedUrl));
  return { orders: withSigned };
}

export async function findSupabaseOrderByInvoice(
  invoiceNumber: string
): Promise<Order | null> {
  const client = createSupabaseAdminClient();
  if (!client) return null;

  await expireOverdueSupabaseOrders();

  const { data } = await client
    .from("orders")
    .select("*")
    .ilike("invoice_number", invoiceNumber.trim())
    .maybeSingle();

  if (!data) return null;
  const hydrated = await hydrateOrders([data as Record<string, unknown>], true);
  if (!hydrated[0]) return null;
  return resolveProofSignedUrl(hydrated[0]);
}

export async function createSupabaseOrder(params: {
  userId: string | null;
  customerName: string;
  customerWhatsapp: string;
  customerEmail: string;
  customerNotes: string | null;
  paymentMethod: PaymentMethod;
  voucherCode: string | null;
  cart: Array<{ itemId: string; qty: number }>;
}): Promise<{ order?: Order; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  if (!Array.isArray(params.cart) || params.cart.length === 0) {
    return { error: "Keranjang belanja kosong.", status: 400 };
  }

  const itemIds = params.cart.map((c) => c.itemId).filter(isUuid);
  if (itemIds.length === 0) {
    return { error: "Item keranjang tidak valid.", status: 400 };
  }

  const [{ data: rawItems }, settings] = await Promise.all([
    client.from("items").select("*").in("id", itemIds).eq("is_active", true),
    fetchSupabaseSettings(),
  ]);

  const activeItems = (rawItems || []).map((r) =>
    normalizeItemRow(r as Record<string, unknown>)
  );

  const lines: Array<{ item: CatalogItem; qty: number }> = [];
  for (const entry of params.cart) {
    const qty = Math.floor(Number(entry.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 999) {
      return { error: "Jumlah item tidak valid.", status: 400 };
    }
    const found = activeItems.find((i) => i.id === entry.itemId);
    if (!found) {
      return {
        error: "Ada item di keranjang yang sudah tidak tersedia.",
        status: 400,
      };
    }
    if (found.track_stock && (found.stock ?? 0) < qty) {
      return {
        error: `Stok "${found.name}" tidak mencukupi (tersisa ${found.stock ?? 0}).`,
        status: 400,
      };
    }
    lines.push({ item: found, qty });
  }

  let subtotalAmount = 0;
  let saleTotal = 0;
  for (const line of lines) {
    subtotalAmount += line.item.base_price * line.qty;
    saleTotal += line.item.sale_price * line.qty;
  }
  const itemDiscountAmount = Math.max(0, subtotalAmount - saleTotal);

  let appliedVoucher: Voucher | null = null;
  let voucherDiscountAmount = 0;
  if (params.voucherCode?.trim()) {
    const foundVoucher = await findSupabaseVoucherByCode(params.voucherCode);
    const evalRes = evaluateVoucher(
      foundVoucher ?? undefined,
      params.voucherCode,
      lines
    );
    if (!evalRes.valid) {
      return { error: evalRes.message, status: 400 };
    }
    appliedVoucher = foundVoucher;
    voucherDiscountAmount = evalRes.discountAmount;
  }

  const totalAmount = Math.max(0, saleTotal - voucherDiscountAmount);

  const decremented: Array<{ id: string; qty: number }> = [];
  for (const line of lines) {
    if (!line.item.track_stock) continue;
    const { data: ok, error: rpcErr } = await client.rpc("decrement_item_stock", {
      p_item_id: line.item.id,
      p_qty: line.qty,
    });
    if (rpcErr || !ok) {
      for (const prev of decremented) {
        await client.rpc("restore_item_stock", {
          p_item_id: prev.id,
          p_qty: prev.qty,
        });
      }
      return {
        error: `Stok "${line.item.name}" tidak mencukupi.`,
        status: 400,
      };
    }
    decremented.push({ id: line.item.id, qty: line.qty });
  }

  let voucherReserved = false;
  const rollbackStockAndVoucher = async () => {
    for (const prev of decremented) {
      await client.rpc("restore_item_stock", {
        p_item_id: prev.id,
        p_qty: prev.qty,
      });
    }
    if (voucherReserved && appliedVoucher) {
      const { error: decErr } = await client.rpc("decrement_voucher_usage", {
        p_voucher_id: appliedVoucher.id,
      });
      if (decErr) {
        const { data: currV } = await client
          .from("vouchers")
          .select("used_count")
          .eq("id", appliedVoucher.id)
          .maybeSingle();
        if (currV) {
          await client
            .from("vouchers")
            .update({ used_count: Math.max(0, Number(currV.used_count) - 1) })
            .eq("id", appliedVoucher.id);
        }
      }
      voucherReserved = false;
    }
  };

  if (appliedVoucher) {
    const { data: okVoucher, error: vRpcErr } = await client.rpc(
      "increment_voucher_usage",
      { p_voucher_id: appliedVoucher.id }
    );

    if (vRpcErr && vRpcErr.code === "PGRST202") {
      const updQuery = client
        .from("vouchers")
        .update({ used_count: appliedVoucher.used_count + 1 })
        .eq("id", appliedVoucher.id)
        .eq("used_count", appliedVoucher.used_count)
        .eq("is_active", true)
        .select("id");
      const { data: updatedRows, error: updErr } = await updQuery;
      if (updErr || !updatedRows || updatedRows.length === 0) {
        await rollbackStockAndVoucher();
        return {
          error: `Kuota voucher "${appliedVoucher.code}" telah habis atau berubah. Silakan coba lagi.`,
          status: 400,
        };
      }
      voucherReserved = true;
    } else if (vRpcErr || !okVoucher) {
      await rollbackStockAndVoucher();
      return {
        error: `Kuota voucher "${appliedVoucher.code}" sudah habis atau tidak berlaku.`,
        status: 400,
      };
    } else {
      voucherReserved = true;
    }
  }

  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const invoiceNumber = `INV-${datePart}-${suffix}`;
  const accessToken = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(
    now.getTime() + (settings.invoice_expiry_hours || 24) * 3600 * 1000
  ).toISOString();

  const { data: orderRow, error: ordErr } = await client
    .from("orders")
    .insert({
      invoice_number: invoiceNumber,
      access_token: accessToken,
      user_id: isUuid(params.userId) ? params.userId : null,
      customer_name: params.customerName.trim(),
      customer_whatsapp: normalizeWhatsappNumber(params.customerWhatsapp),
      customer_email: params.customerEmail.trim().toLowerCase(),
      customer_notes: params.customerNotes?.trim() || null,
      payment_method: params.paymentMethod,
      voucher_code: appliedVoucher?.code || null,
      subtotal_amount: subtotalAmount,
      item_discount_amount: itemDiscountAmount,
      voucher_discount_amount: voucherDiscountAmount,
      total_amount: totalAmount,
      invoice_status: "unpaid",
      fulfillment_status: "waiting_payment",
      expires_at: expiresAt,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .select("*")
    .single();

  if (ordErr || !orderRow) {
    await rollbackStockAndVoucher();
    return {
      error: ordErr?.message || "Gagal menyimpan pesanan ke Supabase.",
      status: 500,
    };
  }

  const orderId = String(orderRow.id);
  const orderItemsPayload = lines.map((line) => ({
    order_id: orderId,
    item_id: line.item.id,
    item_type: line.item.item_type,
    item_name: line.item.name,
    qty: line.qty,
    base_unit_price: line.item.base_price,
    unit_price: line.item.sale_price,
    line_total: line.item.sale_price * line.qty,
  }));

  const { error: orderItemsErr } = await client
    .from("order_items")
    .insert(orderItemsPayload);

  if (orderItemsErr) {
    await client.from("orders").delete().eq("id", orderId);
    await rollbackStockAndVoucher();
    return {
      error: `Gagal menyimpan rincian item pesanan: ${orderItemsErr.message}`,
      status: 500,
    };
  }

  const { error: logErr } = await client.from("payment_logs").insert({
    order_id: orderId,
    event_type: "order_created",
    actor: params.userId ? `user:${params.userId}` : "guest",
    note: `Pesanan dibuat via checkout (${params.paymentMethod}).`,
  });

  if (logErr) {
    await client.from("orders").delete().eq("id", orderId);
    await rollbackStockAndVoucher();
    return {
      error: `Gagal mencatat log pesanan: ${logErr.message}`,
      status: 500,
    };
  }

  const hydrated = await hydrateOrders(
    [orderRow as Record<string, unknown>],
    true
  );
  return { order: hydrated[0] };
}

export async function attachSupabaseGatewayInfo(
  invoiceNumber: string,
  paymentUrl: string,
  reference: string
): Promise<Order | null> {
  const client = createSupabaseAdminClient();
  if (!client) return null;

  await client
    .from("orders")
    .update({
      payment_gateway_url: paymentUrl,
      payment_gateway_ref: reference,
      updated_at: new Date().toISOString(),
    })
    .ilike("invoice_number", invoiceNumber.trim());

  return findSupabaseOrderByInvoice(invoiceNumber);
}

export async function updateSupabaseOrderStatuses(params: {
  invoiceNumber: string;
  invoiceStatus?: InvoiceStatus;
  fulfillmentStatus?: FulfillmentStatus;
  actor: string;
  note?: string;
  idempotencyKey?: string;
}): Promise<{
  order?: Order;
  duplicate?: boolean;
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  if (params.idempotencyKey) {
    const { data: dupLog } = await client
      .from("payment_logs")
      .select("id")
      .eq("idempotency_key", params.idempotencyKey)
      .maybeSingle();
    if (dupLog) {
      const existingOrder = await findSupabaseOrderByInvoice(
        params.invoiceNumber
      );
      return { order: existingOrder ?? undefined, duplicate: true };
    }
  }

  const existing = await findSupabaseOrderByInvoice(params.invoiceNumber);
  if (!existing) {
    return { error: "Pesanan tidak ditemukan.", status: 404 };
  }

  const nextInvoice = params.invoiceStatus ?? existing.invoice_status;
  let nextFulfillment = params.fulfillmentStatus ?? existing.fulfillment_status;
  if (
    params.invoiceStatus === "paid" &&
    !params.fulfillmentStatus &&
    existing.fulfillment_status === "waiting_payment"
  ) {
    nextFulfillment = "in_progress";
  }

  if (
    existing.invoice_status === "unpaid" &&
    (nextInvoice === "cancelled" || nextInvoice === "expired")
  ) {
    for (const it of existing.items) {
      if (it.item_id) {
        await client.rpc("restore_item_stock", {
          p_item_id: it.item_id,
          p_qty: it.qty,
        });
      }
    }
  }

  const nowIso = new Date().toISOString();
  const updateData: Record<string, unknown> = {
    invoice_status: nextInvoice,
    fulfillment_status: nextFulfillment,
    updated_at: nowIso,
  };
  if (nextInvoice === "paid" && !existing.paid_at) {
    updateData.paid_at = nowIso;
  }

  const { error } = await client
    .from("orders")
    .update(updateData)
    .eq("id", existing.id);

  if (error) return { error: error.message, status: 500 };

  await client.from("payment_logs").insert({
    order_id: existing.id,
    idempotency_key: params.idempotencyKey || null,
    event_type: "status_updated",
    actor: params.actor,
    note:
      params.note?.trim() ||
      `Invoice: ${nextInvoice}, Pengerjaan: ${nextFulfillment}.`,
  });

  const updated = await findSupabaseOrderByInvoice(params.invoiceNumber);
  return { order: updated ?? undefined };
}

export async function saveSupabasePaymentProof(params: {
  order: Order;
  fileBuffer: Buffer;
  mimeType: string;
  extension: string;
  uploadedBy: "customer" | "admin";
  actor: string;
}): Promise<{ order?: Order; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const storagePath = `${params.order.invoice_number}/${Date.now()}.${params.extension}`;
  const { error: uploadErr } = await client.storage
    .from("payment-proofs")
    .upload(storagePath, params.fileBuffer, {
      contentType: params.mimeType,
      upsert: true,
    });

  if (uploadErr) {
    return {
      error: `Gagal mengunggah bukti bayar ke Storage: ${uploadErr.message}`,
      status: 500,
    };
  }

  const { data: signedData } = await client.storage
    .from("payment-proofs")
    .createSignedUrl(storagePath, 3600);

  const nowIso = new Date().toISOString();
  const { error: updErr } = await client
    .from("orders")
    .update({
      payment_proof_path: storagePath,
      payment_proof_url: signedData?.signedUrl || null,
      payment_proof_uploaded_at: nowIso,
      payment_proof_uploaded_by: params.uploadedBy,
      updated_at: nowIso,
    })
    .eq("id", params.order.id);

  if (updErr) return { error: updErr.message, status: 500 };

  await client.from("payment_logs").insert({
    order_id: params.order.id,
    event_type: "proof_uploaded",
    actor: params.actor,
    note: `Bukti pembayaran diunggah oleh ${params.uploadedBy}.`,
  });

  const updated = await findSupabaseOrderByInvoice(params.order.invoice_number);
  return { order: updated ?? undefined };
}

export async function deleteSupabaseOrderByInvoice(
  invoiceNumber: string
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { ok: false, error: MISSING_SECRET_ERROR, status: 503 };

  const existing = await findSupabaseOrderByInvoice(invoiceNumber);
  if (!existing) {
    return { ok: false, error: "Invoice tidak ditemukan.", status: 404 };
  }

  if (existing.invoice_status === "paid") {
    return {
      ok: false,
      error:
        "Invoice berstatus PAID (lunas) tidak dapat dihapus untuk menjaga keutuhan laporan keuangan.",
      status: 400,
    };
  }

  // Restore item stock & voucher quota if order was still unpaid
  if (existing.invoice_status === "unpaid") {
    for (const it of existing.items) {
      if (it.item_id) {
        await client.rpc("restore_item_stock", {
          p_item_id: it.item_id,
          p_qty: it.qty,
        });
      }
    }

    if (existing.voucher_code) {
      const voucher = await findSupabaseVoucherByCode(existing.voucher_code);
      if (voucher) {
        const { error: decErr } = await client.rpc("decrement_voucher_usage", {
          p_voucher_id: voucher.id,
        });
        if (decErr) {
          await client
            .from("vouchers")
            .update({ used_count: Math.max(0, voucher.used_count - 1) })
            .eq("id", voucher.id);
        }
      }
    }
  }

  // Remove uploaded proof file from Storage if present
  if (existing.payment_proof_path) {
    await client.storage
      .from("payment-proofs")
      .remove([existing.payment_proof_path]);
  }

  // Explicitly remove child rows in case FK cascade is absent
  await client.from("order_items").delete().eq("order_id", existing.id);
  await client.from("payment_logs").delete().eq("order_id", existing.id);

  const { error: delErr } = await client
    .from("orders")
    .delete()
    .eq("id", existing.id);

  if (delErr) {
    return { ok: false, error: delErr.message, status: 500 };
  }

  return { ok: true };
}

