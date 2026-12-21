"use client";

import { CheckCircle2 } from "lucide-react";
import { QR_THEME_OPTIONS, type QrThemeKey } from "@/components/qr/qr-theme-landing";
import { cn } from "@/lib/utils";

interface QrThemeSelectorProps {
  value: QrThemeKey;
  onChange: (theme: QrThemeKey) => void;
}

export function QrThemeSelector({ value, onChange }: QrThemeSelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {QR_THEME_OPTIONS.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            aria-pressed={selected}
            className={cn(
              "relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all",
              selected
                ? "border-[#F97316] bg-[#FFF7ED] ring-2 ring-[#F97316]/20"
                : "border-[#E5E7EB] bg-white hover:border-[#FDBA74] hover:bg-[#FFFBF7]"
            )}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {option.swatches.map((hex, idx) => (
                  <span
                    key={`${option.key}-${idx}`}
                    className="h-5 w-5 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {selected ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F97316]" />
              ) : null}
            </div>
            <div className="mt-2.5 text-[13.5px] font-bold text-[#111827]">
              {option.label}
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#6B7280]">
              {option.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}
