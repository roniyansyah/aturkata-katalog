import type { ThemeColors } from "@/types/catalog";

export const DEFAULT_THEME_COLORS: ThemeColors = {
  accent: "#14532d",
  accent_hover: "#166534",
  canvas: "#fafaf8",
  surface: "#f3f2ee",
  border: "#e4e2dc",
  ink: "#18181b",
  ink_muted: "#52525b",
};

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  colors: ThemeColors;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "forest",
    name: "Hutan Studio",
    description: "Hijau botol editorial di atas kertas hangat (default).",
    colors: DEFAULT_THEME_COLORS,
  },
  {
    id: "navy",
    name: "Tinta Biru",
    description: "Biru tua klasik untuk kesan profesional & bersih.",
    colors: {
      accent: "#1e3a8a",
      accent_hover: "#1d4ed8",
      canvas: "#f8fafc",
      surface: "#eef2f6",
      border: "#dbe3ec",
      ink: "#0f172a",
      ink_muted: "#475569",
    },
  },
  {
    id: "terracotta",
    name: "Terakota Hangat",
    description: "Aksen bata hangat yang cocok untuk karya kreatif & kriya.",
    colors: {
      accent: "#9a3412",
      accent_hover: "#c2410c",
      canvas: "#fdfaf6",
      surface: "#f5eee6",
      border: "#e7dcd0",
      ink: "#1c1917",
      ink_muted: "#57534e",
    },
  },
  {
    id: "charcoal",
    name: "Arang Minimalis",
    description: "Monokrom tegas bergaya katalog galeri modern.",
    colors: {
      accent: "#18181b",
      accent_hover: "#3f3f46",
      canvas: "#fafafa",
      surface: "#f4f4f5",
      border: "#e4e4e7",
      ink: "#09090b",
      ink_muted: "#52525b",
    },
  },
  {
    id: "plum",
    name: "Plum Elegan",
    description: "Ungu tua tenang untuk merek editorial & butik digital.",
    colors: {
      accent: "#581c87",
      accent_hover: "#6b21a8",
      canvas: "#faf8fc",
      surface: "#f2edf7",
      border: "#e4daec",
      ink: "#1e1b24",
      ink_muted: "#5b5266",
    },
  },
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

export function normalizeThemeColors(raw: unknown): ThemeColors {
  const src =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const pick = (key: keyof ThemeColors) => {
    const candidate = src[key];
    if (isValidHexColor(candidate)) {
      return candidate.trim().toLowerCase();
    }
    return DEFAULT_THEME_COLORS[key];
  };

  return {
    accent: pick("accent"),
    accent_hover: pick("accent_hover"),
    canvas: pick("canvas"),
    surface: pick("surface"),
    border: pick("border"),
    ink: pick("ink"),
    ink_muted: pick("ink_muted"),
  };
}

export function buildThemeCssText(theme: ThemeColors): string {
  const safe = normalizeThemeColors(theme);
  return `:root{--accent:${safe.accent};--accent-hover:${safe.accent_hover};--canvas:${safe.canvas};--surface:${safe.surface};--border-hairline:${safe.border};--border-strong:color-mix(in srgb,${safe.border} 92%,${safe.ink} 8%);--ink:${safe.ink};--ink-muted:${safe.ink_muted};}`;
}

export function applyThemeToDocument(theme: ThemeColors): void {
  if (typeof document === "undefined") return;
  const css = buildThemeCssText(theme);
  let styleEl = document.getElementById("aturkata-theme") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "aturkata-theme";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
}

function relativeLuminance(hex: string): number {
  const clean = isValidHexColor(hex) ? hex.trim().slice(1) : "000000";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
