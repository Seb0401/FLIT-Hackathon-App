"use client";

import { cn } from "@/lib/utils";
import { Leaf } from "lucide-react";

interface ScanOverlayProps {
  imageUrl: string;
  scanning: boolean;
  diseaseName: string | null;
  confidence: number | null;
}

const DEMO_BOXES = [
  { top: "20%", left: "24%", width: "9%", height: "8%", main: false, label: "lesión" },
  { top: "15%", left: "68%", width: "9%", height: "8%", main: false, label: "lesión" },
  { top: "33%", left: "36%", width: "25%", height: "32%", main: true, label: "foco principal" },
  { top: "43%", left: "74%", width: "12%", height: "10%", main: false, label: "lesión" },
  { top: "66%", left: "79%", width: "11%", height: "10%", main: false, label: "lesión" },
];

export function ScanOverlay({ imageUrl, scanning, diseaseName, confidence }: ScanOverlayProps) {
  const showBoxes = !scanning && diseaseName && confidence !== null;
  const showDiagnosis = !scanning && diseaseName && confidence !== null;

  return (
    <div
      className={cn(
        "relative min-h-[280px] overflow-hidden rounded-[13px] border border-[rgba(195,239,201,0.12)] bg-[#0a130d] lg:max-h-[45vh]",
        scanning && "scanning"
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt="Hoja de papa a diagnosticar"
        className="block aspect-[1/1.13] size-full object-cover saturate-[1.06] contrast-[1.04]"
      />

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.03),rgba(0,0,0,0.18))]" />

      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[2] transition-opacity duration-300",
          scanning ? "opacity-100" : "opacity-0"
        )}
        style={{
          backgroundImage:
            "linear-gradient(rgba(82,213,111,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(82,213,111,0.08) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />

      {scanning && (
        <div className="scan-beam pointer-events-none absolute left-0 right-0 top-0 z-[3] h-[3px] bg-[linear-gradient(90deg,transparent,var(--leaf),transparent)] shadow-[0_0_22px_6px_rgba(82,213,111,0.55)]" />
      )}

      {showBoxes &&
        DEMO_BOXES.map((box, i) => (
          <div
            key={i}
            className={cn(
              "pointer-events-none absolute z-[4] scale-100 rounded-[2px] border-2 opacity-100 transition-all duration-500",
              box.main
                ? "border-[var(--danger)] shadow-[0_0_0_1px_rgba(0,0,0,0.15),inset_0_0_18px_rgba(240,79,76,0.15)]"
                : "border-[var(--gold)] shadow-[0_0_0_1px_rgba(0,0,0,0.15),inset_0_0_18px_rgba(240,201,74,0.15)]"
            )}
            style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
          >
            <span
              className={cn(
                "absolute -left-0.5 -top-[23px] rounded-md px-1.5 py-0.5 font-mono-aa text-[10px] font-bold",
                box.main ? "text-[var(--danger)]" : "text-[var(--gold)]"
              )}
            >
              {box.label}
            </span>
          </div>
        ))}

      <div
        className={cn(
          "absolute bottom-4 left-[18px] z-[5] flex w-[min(245px,78%)] items-center gap-3 rounded-xl border border-[rgba(195,239,201,0.13)] bg-[rgba(7,16,11,0.74)] p-3.5 shadow-[0_18px_28px_rgba(0,0,0,0.28)] backdrop-blur-[12px] transition-all duration-500",
          showDiagnosis ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        )}
      >
        <div className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-[rgba(82,213,111,0.14)] text-[var(--leaf)]">
          <Leaf className="size-5" />
        </div>
        <div className="min-w-0">
          <b className="block truncate text-sm">{diseaseName ?? "—"} detectada</b>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Confianza {confidence !== null ? `${Math.round(confidence * 100)}%` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
