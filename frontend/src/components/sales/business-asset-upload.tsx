/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2, AlertCircle } from "lucide-react";
import { uploadBusinessAsset } from "@/lib/sales-api";
import { cn } from "@/lib/utils";

const ACCEPTED_TYPES = "image/png,image/jpeg,image/jpg,image/webp,image/svg+xml";

interface BusinessAssetUploadProps {
  label: string;
  helperText: string;
  assetType: "logo" | "banner";
  value: string;
  onChange: (url: string) => void;
  className?: string;
}

export function BusinessAssetUpload({
  label,
  helperText,
  assetType,
  value,
  onChange,
  className,
}: BusinessAssetUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const allowed = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "image/svg+xml",
    ];
    if (file.type && !allowed.includes(file.type.toLowerCase())) {
      setError("Please upload a PNG, JPG, JPEG, WebP, or SVG image.");
      event.target.value = "";
      return;
    }

    setError(null);
    setIsUploading(true);
    try {
      const result = await uploadBusinessAsset(file, assetType);
      if (result.url) {
        onChange(result.url);
      } else {
        setError("Upload completed without returning an image URL.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to upload ${assetType}. Please try again.`
      );
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-[12.5px] font-semibold text-[#374151]">
          {label}
        </label>
        <span className="text-[11px] text-[#6B7280]">PNG, JPG, WebP, SVG</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {value ? (
        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#FAF9F7]">
          <div
            className={cn(
              "relative flex items-center justify-center bg-white",
              assetType === "banner" ? "h-36 w-full" : "h-36 w-full"
            )}
          >
            <img
              src={value}
              alt={`${label} preview`}
              className={cn(
                "h-full w-full",
                assetType === "banner" ? "object-cover" : "object-contain p-3"
              )}
            />
            {isUploading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
                <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
              </div>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#E5E7EB] px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-[#6B7280]">
              {value}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11.5px] font-semibold text-[#374151] hover:border-[#F97316] hover:text-[#EA580C] disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                Replace
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  onChange("");
                  setError(null);
                }}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 text-[11.5px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E5E0D8] bg-[#FAF9F7] px-4 text-center transition-colors hover:border-[#F97316] hover:bg-[#FFFBF7] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isUploading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
              <span className="text-[12.5px] font-semibold text-[#EA580C]">
                Uploading {assetType}...
              </span>
            </>
          ) : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#F97316]">
                <ImagePlus className="h-5 w-5" />
              </div>
              <span className="text-[12.5px] font-semibold text-[#111827]">
                Click to upload {assetType}
              </span>
              <span className="text-[11px] text-[#6B7280]">{helperText}</span>
            </>
          )}
        </button>
      )}

      {error ? (
        <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#DC2626]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
