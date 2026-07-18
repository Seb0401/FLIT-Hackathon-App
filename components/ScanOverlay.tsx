"use client";

import { Badge } from "@/components/ui/badge";

interface ScanOverlayProps {
  imageUrl: string;
  scanning: boolean;
  diseaseName: string | null;
  confidence: number | null;
}

export function ScanOverlay({ imageUrl, scanning, diseaseName, confidence }: ScanOverlayProps) {
  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-border bg-black/5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt="Hoja de papa a diagnosticar" className="w-full object-contain" />

      {scanning && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-full w-full animate-pulse bg-linear-to-b from-transparent via-primary/20 to-transparent" />
        </div>
      )}

      {diseaseName && confidence !== null && (
        <div className="absolute bottom-3 left-3">
          <Badge variant={confidence >= 0.6 ? "default" : "secondary"} className="text-sm">
            {diseaseName} · {Math.round(confidence * 100)}%
          </Badge>
        </div>
      )}
    </div>
  );
}
