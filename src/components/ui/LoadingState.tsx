"use client";

import { Loader2 } from "lucide-react";

interface LoadingSpinnerProps {
  className?: string;
}

export function LoadingSpinner({ className = "h-4 w-4" }: LoadingSpinnerProps) {
  return (
    <Loader2
      className={`animate-spin shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}

interface LoadingCardProps {
  label?: string;
  sublabel?: string;
  className?: string;
}

export function LoadingCard({
  label = "Memuat data...",
  sublabel = "Mohon tunggu sebentar.",
  className = "",
}: LoadingCardProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center rounded-lg border border-[#e4e2dc] bg-white px-6 py-12 text-center ${className}`}
    >
      <Loader2
        className="h-7 w-7 animate-spin text-[#14532d]"
        aria-hidden="true"
      />
      <p className="mt-3 font-display text-sm font-semibold text-[#18181b]">
        {label}
      </p>
      {sublabel && (
        <p className="mt-1 text-xs text-[#52525b]">{sublabel}</p>
      )}
    </div>
  );
}
