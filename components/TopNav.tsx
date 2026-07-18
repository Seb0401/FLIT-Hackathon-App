"use client";

import { CloudSun, Download, Leaf, MapPin, Radar, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";

interface TopNavProps {
  gpsConnected: boolean;
  visionActive: boolean;
  weatherOk: boolean;
  marketUpdated: boolean;
  analysisSeconds: number | null;
  onDownloadReport: () => void;
  canDownload: boolean;
}

const STATUS_ITEMS = [
  { key: "gps", label: "GPS", activeLabel: "Conectado", pendingLabel: "Pendiente", icon: MapPin },
  { key: "vision", label: "Visión", activeLabel: "Activa", pendingLabel: "Pendiente", icon: Radar },
  { key: "weather", label: "Clima", activeLabel: "OK", pendingLabel: "Pendiente", icon: CloudSun },
  { key: "market", label: "Mercado", activeLabel: "Actualizado", pendingLabel: "Pendiente", icon: ShoppingBag },
] as const;

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TopNav({
  gpsConnected,
  visionActive,
  weatherOk,
  marketUpdated,
  analysisSeconds,
  onDownloadReport,
  canDownload,
}: TopNavProps) {
  const statusMap = {
    gps: gpsConnected,
    vision: visionActive,
    weather: weatherOk,
    market: marketUpdated,
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line-soft)] bg-[rgba(7,16,11,0.86)] backdrop-blur-[16px]">
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-center gap-4 px-5 py-3.5 lg:grid-cols-[minmax(0,390px)_1fr_auto_auto] lg:gap-5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="grid size-11 shrink-0 place-items-center rounded-[14px] border border-[rgba(82,213,111,0.25)] bg-[linear-gradient(140deg,rgba(82,213,111,0.18),rgba(82,213,111,0.04))] text-[var(--leaf)]">
            <Leaf className="size-6" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading m-0 truncate text-[1.35rem] leading-none tracking-[-0.04em] lg:text-[1.625rem]">
              Agrónomo Autónomo
            </h1>
            <p className="mt-1 text-[13px] font-semibold text-[var(--leaf)]">Tu ingeniero de bolsillo</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:max-w-[620px]">
          {STATUS_ITEMS.map(({ key, label, activeLabel, pendingLabel, icon: Icon }) => {
            const active = statusMap[key];
            return (
              <div
                key={key}
                className={cn(
                  "flex min-h-12 items-center gap-2.5 rounded-xl border px-3 py-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.015)]",
                  active
                    ? "border-[var(--line-soft)] bg-[rgba(14,32,22,0.7)]"
                    : "border-[var(--line-soft)] bg-[rgba(14,32,22,0.45)] opacity-70"
                )}
              >
                <Icon className="size-5 shrink-0 text-[var(--leaf)]" />
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight">{label}</div>
                  <div className={cn("mt-0.5 text-xs", active ? "text-[var(--leaf)]" : "text-[var(--gold)]")}>
                    {active ? activeLabel : pendingLabel}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="min-w-[150px] rounded-[13px] border border-[var(--line-soft)] bg-[rgba(11,24,16,0.82)] px-4 py-2.5 text-center">
          <div className="font-mono-aa text-[10px] text-muted-foreground">Tiempo de análisis</div>
          <div className="font-mono-aa text-[19px] font-bold tracking-[0.02em]">
            {analysisSeconds !== null ? formatTime(analysisSeconds) : "00:00"}
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onDownloadReport}
            disabled={!canDownload}
            className="aa-btn-primary inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="size-4" />
            <span className="hidden sm:inline">Descargar reporte</span>
          </button>
        </div>
      </div>
    </header>
  );
}
