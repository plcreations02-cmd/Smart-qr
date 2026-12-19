/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

interface PlLogoProps {
  variant?: "login" | "sidebar";
  className?: string;
}

export function PlLogo({ variant = "login", className }: PlLogoProps) {
  if (variant === "sidebar") {
    return (
      <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
        <img
          src="/images/pl-logo-mark.png"
          alt="PL Creations"
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 object-contain"
        />
        <div className="flex flex-col leading-none">
          <span className="text-[14.5px] font-extrabold tracking-[0.02em] text-[#111827]">
            PL CREATIONS
          </span>
          <span className="mt-0.5 text-[10.5px] font-medium text-[#4B5563]">
            Smart QR Platform
          </span>
          <svg
            viewBox="0 0 110 10"
            fill="none"
            className="mt-0.5 h-[6px] w-[96px]"
            aria-hidden="true"
          >
            <path
              d="M2 3.5C28 9.2 74 1.5 108 6.2"
              stroke="url(#pl-swoosh-sidebar)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="pl-swoosh-sidebar" x1="2" y1="5" x2="108" y2="5" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F97316" />
                <stop offset="0.6" stopColor="#EA580C" />
                <stop offset="1" stopColor="#FB923C" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center justify-center gap-3.5 select-none", className)}>
      <img
        src="/images/pl-logo-mark.png"
        alt="PL Creations"
        width={44}
        height={44}
        className="h-11 w-11 shrink-0 object-contain"
      />
      <div className="h-10 w-px bg-[#E5E7EB]" aria-hidden="true" />
      <div className="flex flex-col items-start leading-none">
        <span className="text-[20px] font-extrabold tracking-[0.03em] text-[#111827]">
          PL CREATIONS
        </span>
        <svg
          viewBox="0 0 144 12"
          fill="none"
          className="mt-1 h-[9px] w-[132px]"
          aria-hidden="true"
        >
          <path
            d="M4 3.5C36 10.5 96 1.5 140 7.5"
            stroke="url(#pl-swoosh-login)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="pl-swoosh-login" x1="4" y1="6" x2="140" y2="6" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F97316" />
              <stop offset="0.55" stopColor="#EA580C" />
              <stop offset="1" stopColor="#FB923C" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}
