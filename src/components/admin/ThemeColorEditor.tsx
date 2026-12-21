"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Palette, RotateCcw } from "lucide-react";
import type { ThemeColors } from "@/types/catalog";
import {
  DEFAULT_THEME_COLORS,
  THEME_PRESETS,
  getContrastRatio,
  isValidHexColor,
} from "@/lib/theme";

interface ThemeColorEditorProps {
  value: ThemeColors;
  onChange: (next: ThemeColors) => void;
  disabled?: boolean;
}

const COLOR_FIELDS: ReadonlyArray<{
  key: keyof ThemeColors;
  label: string;
  hint: string;
}> = [
  {
    key: "accent",
    label: "Aksen Utama",
    hint: "Tombol utama, tautan, tab aktif, dan penanda penting.",
  },
  {
    key: "accent_hover",
    label: "Aksen Hover",
    hint: "Warna tombol utama saat diarahkan kursor.",
  },
  {
    key: "canvas",
    label: "Latar Halaman",
    hint: "Warna dasar seluruh halaman web.",
  },
  {
    key: "surface",
    label: "Latar Sekunder / Panel",
    hint: "Header tabel, area filter, dan kartu lembut.",
  },
  {
    key: "border",
    label: "Garis Batas Halus",
    hint: "Garis tepi kartu, pemisah baris, dan bingkai panel.",
  },
  {
    key: "ink",
    label: "Teks Utama",
    hint: "Warna judul, harga, dan teks isi utama.",
  },
  {
    key: "ink_muted",
    label: "Teks Sekunder",
    hint: "Keterangan tambahan, label, dan tanggal.",
  },
];

export function ThemeColorEditor({
  value,
  onChange,
  disabled = false,
}: ThemeColorEditorProps) {
  const [hexDrafts, setHexDrafts] = useState<ThemeColors>(value);

  useEffect(() => {
    setHexDrafts(value);
  }, [value]);

  function handleHexInput(key: keyof ThemeColors, raw: string) {
    const cleaned = raw.startsWith("#") ? raw : `#${raw}`;
    setHexDrafts((prev) => ({ ...prev, [key]: cleaned }));
    if (isValidHexColor(cleaned)) {
      onChange({ ...value, [key]: cleaned.toLowerCase() });
    }
  }

  function handlePickerInput(key: keyof ThemeColors, hex: string) {
    const normalized = hex.toLowerCase();
    setHexDrafts((prev) => ({ ...prev, [key]: normalized }));
    onChange({ ...value, [key]: normalized });
  }

  const activePresetId = THEME_PRESETS.find((preset) =>
    COLOR_FIELDS.every(
      (f) => preset.colors[f.key].toLowerCase() === value[f.key].toLowerCase()
    )
  )?.id;

  const isDefault = activePresetId === "forest";
  const accentOnWhiteContrast = getContrastRatio(value.accent, "#ffffff");
  const inkOnCanvasContrast = getContrastRatio(value.ink, value.canvas);
  const lowContrastWarning =
    accentOnWhiteContrast < 3.5 || inkOnCanvasContrast < 4.5;

  return (
    <div className="rounded-lg border border-hairline bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
            <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Tema Warna Tampilan</span>
          </h2>
          <p className="mt-0.5 text-ink-muted">
            Pilih preset siap pakai atau sesuaikan warna sendiri. Perubahan
            disimpan ke database dan berlaku di seluruh halaman.
          </p>
        </div>

        <button
          type="button"
          disabled={disabled || isDefault}
          onClick={() => onChange({ ...DEFAULT_THEME_COLORS })}
          className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-canvas px-3 py-1.5 text-[11px] font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Default</span>
        </button>
      </div>

      {/* Presets */}
      <div className="space-y-2">
        <p className="font-medium text-ink">Preset Cepat</p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {THEME_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...preset.colors })}
                className={`rounded-md border p-2.5 text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  isActive
                    ? "border-accent bg-accent/5"
                    : "border-hairline bg-canvas hover:bg-surface"
                }`}
              >
                <div className="flex h-4 w-full overflow-hidden rounded border border-black/10">
                  <span
                    className="h-full flex-1"
                    style={{ backgroundColor: preset.colors.canvas }}
                  />
                  <span
                    className="h-full flex-1"
                    style={{ backgroundColor: preset.colors.surface }}
                  />
                  <span
                    className="h-full flex-1"
                    style={{ backgroundColor: preset.colors.accent }}
                  />
                  <span
                    className="h-full flex-1"
                    style={{ backgroundColor: preset.colors.ink }}
                  />
                </div>
                <p className="mt-2 font-semibold text-ink">{preset.name}</p>
                <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-ink-muted">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Pickers */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {COLOR_FIELDS.map((field) => {
          const valid = isValidHexColor(hexDrafts[field.key]);
          return (
            <div
              key={field.key}
              className="rounded-md border border-hairline bg-canvas p-3 space-y-2"
            >
              <div>
                <label className="block font-semibold text-ink">
                  {field.label}
                </label>
                <p className="mt-0.5 text-[10px] leading-snug text-ink-muted">
                  {field.hint}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  disabled={disabled}
                  value={
                    isValidHexColor(value[field.key])
                      ? value[field.key]
                      : DEFAULT_THEME_COLORS[field.key]
                  }
                  onChange={(e) => handlePickerInput(field.key, e.target.value)}
                  aria-label={`Pilih warna ${field.label}`}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded border border-stroke bg-white p-0.5 disabled:cursor-not-allowed"
                />
                <input
                  type="text"
                  disabled={disabled}
                  maxLength={7}
                  value={hexDrafts[field.key]}
                  onChange={(e) => handleHexInput(field.key, e.target.value)}
                  aria-label={`Kode hex ${field.label}`}
                  className={`min-w-0 flex-1 rounded-md border bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:outline-none ${
                    valid
                      ? "border-stroke focus:border-accent"
                      : "border-red-400 focus:border-red-500"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Contrast Warning */}
      {lowContrastWarning && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
          <p className="leading-relaxed">
            <strong>Peringatan kontras rendah:</strong>{" "}
            {accentOnWhiteContrast < 3.5 &&
              `Teks putih di atas Aksen Utama (${accentOnWhiteContrast.toFixed(1)}:1) mungkin sulit dibaca. `}
            {inkOnCanvasContrast < 4.5 &&
              `Teks Utama di atas Latar Halaman (${inkOnCanvasContrast.toFixed(1)}:1) disarankan lebih kontras.`}
          </p>
        </div>
      )}

      {/* Live Preview */}
      <div className="space-y-2">
        <p className="font-medium text-ink">Pratinjau Langsung</p>
        <div
          className="rounded-lg border p-4 sm:p-5 space-y-3"
          style={{
            backgroundColor: value.canvas,
            borderColor: value.border,
            color: value.ink,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p
                className="font-display text-sm font-bold"
                style={{ color: value.ink }}
              >
                Contoh Kartu Katalog
              </p>
              <p className="mt-0.5 text-[11px]" style={{ color: value.ink_muted }}>
                Tampilan teks sekunder, panel permukaan, dan tombol utama.
              </p>
            </div>
            <span
              className="rounded px-2.5 py-1 font-mono text-[11px] font-semibold"
              style={{
                backgroundColor: value.surface,
                color: value.ink,
                border: `1px solid ${value.border}`,
              }}
            >
              Rp 149.000
            </span>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5"
            style={{
              backgroundColor: value.surface,
              borderColor: value.border,
            }}
          >
            <span className="text-[11px]" style={{ color: value.ink_muted }}>
              Contoh panel sekunder & garis batas
            </span>
            <div className="flex items-center gap-2">
              <span
                className="rounded-md px-3 py-1.5 text-[11px] font-semibold text-white"
                style={{ backgroundColor: value.accent }}
              >
                Tombol Utama
              </span>
              <span
                className="rounded-md px-3 py-1.5 text-[11px] font-semibold text-white"
                style={{ backgroundColor: value.accent_hover }}
              >
                Hover
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
