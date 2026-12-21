"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { Order } from "@/types/catalog";
import { formatDateId, formatRupiah } from "@/lib/format";
import {
  AdminPagination,
  AdminSortToolbar,
  SortableHeader,
  compareValues,
  useTablePagination,
  type SortDirection,
  type SortOption,
} from "./AdminTableControls";

type FinanceSortKey =
  | "paid_at"
  | "invoice_number"
  | "customer_name"
  | "voucher_code"
  | "discount"
  | "total_amount";

const FINANCE_SORT_OPTIONS: readonly SortOption<FinanceSortKey>[] = [
  { key: "paid_at", label: "Tanggal Lunas" },
  { key: "invoice_number", label: "Nomor Invoice" },
  { key: "customer_name", label: "Nama Pembeli" },
  { key: "voucher_code", label: "Kode Voucher" },
  { key: "discount", label: "Total Diskon" },
  { key: "total_amount", label: "Pendapatan Bersih" },
];

interface FinanceTabProps {
  orders: Order[];
}

export function FinanceTab({ orders }: FinanceTabProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortKey, setSortKey] = useState<FinanceSortKey>("paid_at");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  const paidOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.invoice_status !== "paid") return false;
      const paidDate = new Date(o.paid_at || o.created_at).getTime();
      if (startDate) {
        const min = new Date(`${startDate}T00:00:00`).getTime();
        if (paidDate < min) return false;
      }
      if (endDate) {
        const max = new Date(`${endDate}T23:59:59`).getTime();
        if (paidDate > max) return false;
      }
      return true;
    });
  }, [orders, startDate, endDate]);

  const sortedPaidOrders = useMemo(() => {
    return [...paidOrders].sort((a, b) => {
      switch (sortKey) {
        case "paid_at":
          return compareValues(
            new Date(a.paid_at || a.created_at).getTime(),
            new Date(b.paid_at || b.created_at).getTime(),
            sortDir
          );
        case "invoice_number":
          return compareValues(a.invoice_number, b.invoice_number, sortDir);
        case "customer_name":
          return compareValues(a.customer_name, b.customer_name, sortDir);
        case "voucher_code":
          return compareValues(a.voucher_code, b.voucher_code, sortDir);
        case "discount":
          return compareValues(
            a.item_discount_amount + a.voucher_discount_amount,
            b.item_discount_amount + b.voucher_discount_amount,
            sortDir
          );
        case "total_amount":
          return compareValues(a.total_amount, b.total_amount, sortDir);
      }
    });
  }, [paidOrders, sortKey, sortDir]);

  const pagination = useTablePagination(
    sortedPaidOrders,
    `${startDate}|${endDate}|${sortKey}|${sortDir}`
  );

  function handleSort(key: FinanceSortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "paid_at" || key === "discount" || key === "total_amount"
          ? "desc"
          : "asc"
      );
    }
  }

  const metrics = useMemo(() => {
    let gross = 0;
    let totalDiscount = 0;
    let net = 0;
    let goodsRevenue = 0;
    let serviceRevenue = 0;

    for (const o of paidOrders) {
      gross += o.subtotal_amount;
      totalDiscount += o.item_discount_amount + o.voucher_discount_amount;
      net += o.total_amount;

      for (const line of o.items) {
        if (line.item_type === "goods") {
          goodsRevenue += line.line_total;
        } else {
          serviceRevenue += line.line_total;
        }
      }
    }

    return { gross, totalDiscount, net, goodsRevenue, serviceRevenue };
  }, [paidOrders]);

  function handleExportCsv() {
    const header = [
      "Invoice",
      "Tanggal Lunas",
      "Pembeli",
      "WhatsApp",
      "Metode",
      "Voucher",
      "Omzet Kotor",
      "Total Diskon",
      "Pendapatan Bersih",
    ];

    const safeCsv = (value: string | number) => {
      const str = String(value);
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replaceAll('"', '""')}"`;
    };

    const rows = paidOrders.map((o) => [
      safeCsv(o.invoice_number),
      safeCsv(o.paid_at || o.created_at),
      safeCsv(o.customer_name),
      safeCsv(o.customer_whatsapp),
      safeCsv(o.payment_method),
      safeCsv(o.voucher_code || "-"),
      Math.round(o.subtotal_amount),
      Math.round(o.item_discount_amount + o.voucher_discount_amount),
      Math.round(o.total_amount),
    ]);

    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-keuangan-aturkata-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Period filter + Export */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-[#e4e2dc] bg-white p-4">
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div>
            <label className="block font-medium text-[#52525b]">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-[#52525b]">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
              className="rounded-md border border-[#d4d2cb] bg-white px-3 py-1.5 font-semibold text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Laporan ke CSV</span>
        </button>
      </div>

      {/* Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
          <p className="text-xs text-[#52525b]">Omzet Kotor (Paid)</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#18181b] tabular-nums">
            {formatRupiah(metrics.gross)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
          <p className="text-xs text-[#52525b]">Total Diskon & Voucher</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#18181b] tabular-nums">
            {formatRupiah(metrics.totalDiscount)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
          <p className="text-xs text-[#52525b]">Pendapatan Bersih</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#14532d] tabular-nums">
            {formatRupiah(metrics.net)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
          <p className="text-xs text-[#52525b]">Penjualan Barang</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#18181b] tabular-nums">
            {formatRupiah(metrics.goodsRevenue)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
          <p className="text-xs text-[#52525b]">Penjualan Jasa</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#18181b] tabular-nums">
            {formatRupiah(metrics.serviceRevenue)}
          </p>
        </div>
      </div>

      <AdminSortToolbar
        options={FINANCE_SORT_OPTIONS}
        sortKey={sortKey}
        direction={sortDir}
        onSortKeyChange={(key) => {
          setSortKey(key);
          setSortDir(
            key === "paid_at" || key === "discount" || key === "total_amount"
              ? "desc"
              : "asc"
          );
        }}
        onToggleDirection={() =>
          setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
        }
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageSizeChange={pagination.setPageSize}
        labelPrefix="transaksi"
      />

      {/* Paid Transactions Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {pagination.pagedItems.length === 0 ? (
          <div className="rounded-lg border border-[#e4e2dc] bg-white px-4 py-10 text-center text-xs text-[#52525b]">
            Belum ada transaksi lunas pada periode terpilih.
          </div>
        ) : (
          pagination.pagedItems.map((o) => (
            <article
              key={o.id}
              className="rounded-lg border border-[#e4e2dc] bg-white p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-bold text-[#18181b] tabular-nums">
                    {o.invoice_number}
                  </p>
                  <p className="text-[11px] text-[#52525b] tabular-nums">
                    {formatDateId(o.paid_at || o.created_at)}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-[#14532d] tabular-nums">
                  {formatRupiah(o.total_amount)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-md border border-[#f3f2ee] bg-[#fafaf8] p-2.5 text-[11px]">
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Pembeli
                  </span>
                  <span className="font-medium text-[#18181b]">
                    {o.customer_name}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Diskon / Voucher
                  </span>
                  <span className="font-mono text-[#18181b] tabular-nums">
                    {formatRupiah(
                      o.item_discount_amount + o.voucher_discount_amount
                    )}{" "}
                    {o.voucher_code ? `(${o.voucher_code})` : ""}
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Paid Transactions Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]">
              <SortableHeader
                label="Invoice"
                sortKey="invoice_number"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Tanggal Lunas"
                sortKey="paid_at"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Pembeli"
                sortKey="customer_name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Voucher"
                sortKey="voucher_code"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Diskon"
                sortKey="discount"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableHeader
                label="Bersih"
                sortKey="total_amount"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f2ee]">
            {pagination.pagedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-[#52525b]"
                >
                  Belum ada transaksi lunas pada periode terpilih.
                </td>
              </tr>
            ) : (
              pagination.pagedItems.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#18181b]">
                    {o.invoice_number}
                  </td>
                  <td className="px-4 py-3 text-[#52525b] tabular-nums">
                    {formatDateId(o.paid_at || o.created_at)}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#18181b]">
                    {o.customer_name}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {o.voucher_code || "-"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[#52525b] tabular-nums">
                    {formatRupiah(
                      o.item_discount_amount + o.voucher_discount_amount
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#14532d] tabular-nums">
                    {formatRupiah(o.total_amount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="transaksi"
      />
    </div>
  );
}
