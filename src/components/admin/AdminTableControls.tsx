"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export type SortDirection = "asc" | "desc";

export interface SortOption<K extends string> {
  key: K;
  label: string;
}

export const ADMIN_PAGE_SIZE_OPTIONS = [5, 7, 10, 20, 50, 100] as const;
export const DEFAULT_ADMIN_PAGE_SIZE = 7;

export function compareValues(
  a: string | number | boolean | null | undefined,
  b: string | number | boolean | null | undefined,
  direction: SortDirection
): number {
  const dir = direction === "asc" ? 1 : -1;
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";

  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (typeof a === "number" && typeof b === "number") {
    return (a - b) * dir;
  }
  if (typeof a === "boolean" && typeof b === "boolean") {
    return (Number(a) - Number(b)) * dir;
  }
  return (
    String(a).localeCompare(String(b), "id", {
      numeric: true,
      sensitivity: "base",
    }) * dir
  );
}

export function useTablePagination<T>(
  items: T[],
  resetKey: string,
  initialPageSize = DEFAULT_ADMIN_PAGE_SIZE
) {
  const [pageSize, setPageSizeState] = useState<number>(initialPageSize);
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: resetKey,
    page: 1,
  });

  const currentPageRaw = pageState.key === resetKey ? pageState.page : 1;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, currentPageRaw), totalPages);

  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(totalItems, currentPage * pageSize);

  function setPage(next: number) {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setPageState({ key: resetKey, page: clamped });
  }

  function setPageSize(nextSize: number) {
    const safe = Number.isFinite(nextSize) && nextSize > 0 ? nextSize : DEFAULT_ADMIN_PAGE_SIZE;
    setPageSizeState(safe);
    setPageState({ key: resetKey, page: 1 });
  }

  return {
    pageSize,
    setPageSize,
    currentPage,
    setPage,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    pagedItems,
  };
}

interface SortableHeaderProps<K extends string> {
  label: string;
  sortKey: K;
  activeKey: K;
  direction: SortDirection;
  onSort: (key: K) => void;
  align?: "left" | "right";
  className?: string;
}

export function SortableHeader<K extends string>({
  label,
  sortKey,
  activeKey,
  direction,
  onSort,
  align = "left",
  className = "",
}: SortableHeaderProps<K>) {
  const isActive = activeKey === sortKey;
  const Icon = !isActive
    ? ArrowUpDown
    : direction === "asc"
    ? ArrowUp
    : ArrowDown;

  return (
    <th
      aria-sort={
        isActive ? (direction === "asc" ? "ascending" : "descending") : "none"
      }
      className={`px-4 py-3 font-medium ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-[#18181b] transition-colors cursor-pointer ${
          align === "right" ? "flex-row-reverse" : ""
        } ${isActive ? "font-semibold text-[#14532d]" : "text-[#52525b]"}`}
      >
        <span>{label}</span>
        <Icon
          className={`h-3 w-3 shrink-0 ${
            isActive ? "text-[#14532d]" : "text-[#a1a1aa]"
          }`}
        />
      </button>
    </th>
  );
}

interface AdminSortToolbarProps<K extends string> {
  options: readonly SortOption<K>[];
  sortKey: K;
  direction: SortDirection;
  onSortKeyChange: (key: K) => void;
  onToggleDirection: () => void;
  totalItems: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  labelPrefix?: string;
}

export function AdminSortToolbar<K extends string>({
  options,
  sortKey,
  direction,
  onSortKeyChange,
  onToggleDirection,
  totalItems,
  pageSize,
  onPageSizeChange,
  labelPrefix = "data",
}: AdminSortToolbarProps<K>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#e4e2dc] bg-white px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[#52525b] font-medium">Urutkan:</span>
        <select
          value={sortKey}
          onChange={(e) => onSortKeyChange(e.target.value as K)}
          aria-label="Pilih kolom pengurutan"
          className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 text-xs font-medium text-[#18181b] focus:border-[#14532d] focus:outline-none cursor-pointer"
        >
          {options.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onToggleDirection}
          aria-label={
            direction === "asc" ? "Urutan menaik (A-Z)" : "Urutan menurun (Z-A)"
          }
          className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
        >
          {direction === "asc" ? (
            <>
              <ArrowUp className="h-3.5 w-3.5 text-[#14532d]" />
              <span>Naik</span>
            </>
          ) : (
            <>
              <ArrowDown className="h-3.5 w-3.5 text-[#14532d]" />
              <span>Turun</span>
            </>
          )}
        </button>
      </div>

      <div className="flex items-center gap-2 text-[#52525b]">
        <span className="hidden sm:inline tabular-nums">
          Total <strong className="text-[#18181b]">{totalItems}</strong>{" "}
          {labelPrefix}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <span>Tampil:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Jumlah baris per halaman"
            className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2 py-1 text-xs font-mono font-semibold text-[#18181b] focus:border-[#14532d] focus:outline-none cursor-pointer"
          >
            {ADMIN_PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

interface AdminPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
}

export function AdminPagination({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "data",
}: AdminPaginationProps) {
  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  if (totalItems === 0) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-[#e4e2dc] bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
        <p className="text-[#52525b] tabular-nums">
          Menampilkan{" "}
          <strong className="font-mono text-[#18181b]">
            {startIndex}–{endIndex}
          </strong>{" "}
          dari{" "}
          <strong className="font-mono text-[#18181b]">{totalItems}</strong>{" "}
          {itemLabel}
        </p>

        <label className="inline-flex items-center gap-1.5 text-[#52525b]">
          <span>Per halaman:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Ubah jumlah item per halaman"
            className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2 py-1 font-mono text-xs font-semibold text-[#18181b] focus:border-[#14532d] focus:outline-none cursor-pointer"
          >
            {ADMIN_PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-1.5 sm:justify-end">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Halaman sebelumnya"
          className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 font-semibold text-[#18181b] hover:bg-[#f3f2ee] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </button>

        <div className="hidden sm:inline-flex items-center gap-1">
          {pageNumbers.map((p, idx) =>
            p === "..." ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-1.5 text-[#71717a] select-none"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === currentPage ? "page" : undefined}
                className={`min-w-[30px] rounded-md border px-2 py-1.5 font-mono text-xs font-semibold tabular-nums cursor-pointer ${
                  p === currentPage
                    ? "border-[#14532d] bg-[#14532d] text-white"
                    : "border-[#d4d2cb] bg-white text-[#18181b] hover:bg-[#f3f2ee]"
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>

        <span className="font-mono text-xs font-semibold text-[#18181b] tabular-nums sm:hidden">
          Hal {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Halaman berikutnya"
          className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 font-semibold text-[#18181b] hover:bg-[#f3f2ee] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
