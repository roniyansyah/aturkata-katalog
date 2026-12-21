import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { CatalogItem, Voucher } from "../src/types/catalog";
import { evaluateVoucher } from "../src/lib/voucher-engine";
import { getDiscountPercent } from "../src/lib/format";

const GOODS_ITEM: CatalogItem = {
  id: "item-goods-1",
  slug: "ui-kit-pro",
  name: "UI Kit Pro",
  category: "Template Digital",
  item_type: "goods",
  base_price: 200000,
  sale_price: 150000,
  stock: 10,
  track_stock: true,
  is_active: true,
  summary: "Template UI Kit",
  description: "Template lengkap",
  estimated_duration: null,
  image_url: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const SERVICE_ITEM: CatalogItem = {
  id: "item-service-1",
  slug: "jasa-landing-page",
  name: "Jasa Landing Page",
  category: "Pengembangan Web",
  item_type: "service",
  base_price: 1500000,
  sale_price: 1000000,
  stock: null,
  track_stock: false,
  is_active: true,
  summary: "Pembuatan landing page",
  description: "Landing page responsif",
  estimated_duration: "5 hari kerja",
  image_url: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

function makeVoucher(overrides: Partial<Voucher> = {}): Voucher {
  return {
    id: "v-1",
    code: "HEMAT10",
    discount_type: "percentage",
    discount_value: 10,
    voucher_scope: "all",
    applicable_item_ids: [],
    min_order_amount: 0,
    usage_limit: 10,
    used_count: 0,
    expires_at: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("voucher-engine evaluateVoucher", () => {
  it("rejects empty or missing voucher codes", () => {
    const empty = evaluateVoucher(undefined, "   ", [
      { item: GOODS_ITEM, qty: 1 },
    ]);
    assert.equal(empty.valid, false);
    assert.equal(empty.discountAmount, 0);

    const missing = evaluateVoucher(undefined, "tidakada", [
      { item: GOODS_ITEM, qty: 1 },
    ]);
    assert.equal(missing.valid, false);
    assert.equal(missing.code, "TIDAKADA");
  });

  it("rejects inactive, expired, and exhausted vouchers", () => {
    const cart = [{ item: GOODS_ITEM, qty: 1 }];

    assert.equal(
      evaluateVoucher(makeVoucher({ is_active: false }), "HEMAT10", cart).valid,
      false
    );
    assert.equal(
      evaluateVoucher(
        makeVoucher({ expires_at: "2020-01-01T00:00:00.000Z" }),
        "HEMAT10",
        cart
      ).valid,
      false
    );
    assert.equal(
      evaluateVoucher(
        makeVoucher({ usage_limit: 5, used_count: 5 }),
        "HEMAT10",
        cart
      ).valid,
      false
    );
  });

  it("calculates percentage discount across all items", () => {
    const res = evaluateVoucher(makeVoucher({ discount_value: 10 }), "hemat10", [
      { item: GOODS_ITEM, qty: 2 }, // 300.000
      { item: SERVICE_ITEM, qty: 1 }, // 1.000.000
    ]);
    assert.equal(res.valid, true);
    assert.equal(res.code, "HEMAT10");
    assert.equal(res.eligibleSubtotal, 1300000);
    assert.equal(res.discountAmount, 130000);
  });

  it("restricts goods-only and service-only vouchers strictly", () => {
    const goodsOnly = makeVoucher({
      code: "BARANG15",
      voucher_scope: "goods",
      discount_value: 15,
    });

    const serviceCartRes = evaluateVoucher(goodsOnly, "BARANG15", [
      { item: SERVICE_ITEM, qty: 1 },
    ]);
    assert.equal(serviceCartRes.valid, false);

    const mixedRes = evaluateVoucher(goodsOnly, "BARANG15", [
      { item: GOODS_ITEM, qty: 2 }, // 300.000
      { item: SERVICE_ITEM, qty: 1 }, // ignored
    ]);
    assert.equal(mixedRes.valid, true);
    assert.equal(mixedRes.eligibleSubtotal, 300000);
    assert.equal(mixedRes.discountAmount, 45000);

    const serviceOnly = makeVoucher({
      code: "JASA250",
      voucher_scope: "service",
      discount_type: "fixed",
      discount_value: 250000,
    });
    const serviceMixed = evaluateVoucher(serviceOnly, "JASA250", [
      { item: GOODS_ITEM, qty: 1 },
      { item: SERVICE_ITEM, qty: 1 },
    ]);
    assert.equal(serviceMixed.valid, true);
    assert.equal(serviceMixed.eligibleSubtotal, 1000000);
    assert.equal(serviceMixed.discountAmount, 250000);
  });

  it("handles specific_items scope and checks min_order_amount on eligible subtotal only", () => {
    const v = makeVoucher({
      code: "KHUSUS",
      voucher_scope: "specific_items",
      applicable_item_ids: [GOODS_ITEM.id],
      min_order_amount: 200000,
      discount_type: "fixed",
      discount_value: 50000,
    });

    // Total cart is 1.150.000, but eligible item subtotal is only 150.000 < 200.000
    const belowMin = evaluateVoucher(v, "KHUSUS", [
      { item: GOODS_ITEM, qty: 1 },
      { item: SERVICE_ITEM, qty: 1 },
    ]);
    assert.equal(belowMin.valid, false);
    assert.equal(belowMin.eligibleSubtotal, 150000);

    const meetsMin = evaluateVoucher(v, "KHUSUS", [
      { item: GOODS_ITEM, qty: 2 }, // 300.000 >= 200.000
      { item: SERVICE_ITEM, qty: 1 },
    ]);
    assert.equal(meetsMin.valid, true);
    assert.equal(meetsMin.discountAmount, 50000);
  });

  it("caps fixed discount at eligibleSubtotal so total never goes negative", () => {
    const huge = makeVoucher({
      code: "BIG",
      discount_type: "fixed",
      discount_value: 9999999,
    });
    const res = evaluateVoucher(huge, "BIG", [{ item: GOODS_ITEM, qty: 1 }]);
    assert.equal(res.valid, true);
    assert.equal(res.discountAmount, 150000);
  });

  it("computes catalog percentage discount accurately", () => {
    assert.equal(getDiscountPercent(200000, 150000), 25);
    assert.equal(getDiscountPercent(100000, 100000), 0);
    assert.equal(getDiscountPercent(0, 50000), 0);
    assert.equal(getDiscountPercent(100000, 120000), 0);
  });
});
