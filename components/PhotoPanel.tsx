"use client";

import { useRef } from "react";
import { Calendar, Camera, MapPin, Mountain, Upload } from "lucide-react";
import { AaBadge, PanelCard, PanelHeader } from "@/components/ui/panel-card";
import { ScanOverlay } from "@/components/ScanOverlay";

interface PhotoPanelProps {
  imageUrl: string | null;
  scanning: boolean;
  diseaseName: string | null;
  confidence: number | null;
  coords: { latitude: number; longitude: number } | null;
  altitude: number | null;
  captureTime: Date | null;
  onFileSelect: (file: File | null) => void;
  onRunAnalysis: () => void;
  running: boolean;
  canRun: boolean;
}

function formatCaptureTime(date: Date): string {
  return date.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function inferRegion(lat: number, lon: number): string | null {
  if (lat >= -14 && lat <= -13 && lon >= -72 && lon <= -71) return "Cusco, Paucartambo";
  if (lat >= -14 && lat <= -12 && lon >= -72 && lon <= -71) return "Región Cusco";
  return null;
}

const INFO_ITEMS = [
  { icon: MapPin, label: "Ubicación" },
  { icon: Mountain, label: "Altitud" },
  { icon: Calendar, label: "Fecha y hora" },
  { icon: Camera, label: "Dispositivo" },
] as const;

export function PhotoPanel({
  imageUrl,
  scanning,
  diseaseName,
  confidence,
  coords,
  altitude,
  captureTime,
  onFileSelect,
  onRunAnalysis,
  running,
  canRun,
}: PhotoPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deviceLabel = "Navegador web";

  const region = coords ? inferRegion(coords.latitude, coords.longitude) : null;

  return (
    <PanelCard flex className="min-h-0 flex-1">
      <PanelHeader
        title={
          <>
            <span className="font-mono-aa mr-1.5 text-[13px] text-[var(--leaf)]">1.</span>
            Foto del cultivo
          </>
        }
        badge={
          imageUrl ? (
            <AaBadge>Foto recibida</AaBadge>
          ) : (
            <AaBadge variant="gold">Esperando foto</AaBadge>
          )
        }
      />

      <div className="px-3.5 pb-3.5">
        {imageUrl ? (
          <ScanOverlay
            imageUrl={imageUrl}
            scanning={scanning}
            diseaseName={diseaseName}
            confidence={confidence}
          />
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[280px] w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[rgba(82,213,111,0.35)] bg-[rgba(82,213,111,0.045)] text-center font-extrabold text-[var(--leaf)] transition-colors hover:bg-[rgba(82,213,111,0.08)]"
          >
            <Upload className="size-7" />
            <span>Subir foto de la hoja</span>
            <small className="block font-medium text-muted-foreground">JPEG, PNG o WebP · máx. 12 MB</small>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => onFileSelect(e.target.files?.[0] ?? null)}
      />

      <div className="aa-inner relative z-[1] mx-3.5 mb-3.5 p-4">
        <h3 className="mb-3 text-sm font-bold">Información de la toma</h3>
        <div className="grid gap-2.5">
          {INFO_ITEMS.map(({ icon: Icon, label }) => (
            <div key={label} className="grid grid-cols-[24px_1fr] gap-2 text-[13px] leading-snug text-muted-foreground">
              <Icon className="size-5 text-[var(--leaf)]" />
              <span>
                <b className="font-bold text-foreground">{label}</b>
                <br />
                {label === "Ubicación" &&
                  (coords
                    ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}${region ? ` · ${region}` : ""}`
                    : "Captura el GPS para ubicar la toma")}
                {label === "Altitud" && (altitude !== null ? `${Math.round(altitude)} msnm` : "-")}
                {label === "Fecha y hora" && (captureTime ? formatCaptureTime(captureTime) : "-")}
                {label === "Dispositivo" && deviceLabel}
              </span>
            </div>
          ))}
        </div>
      </div>

      {imageUrl && coords && (
        <div className="relative z-[1] mx-[18px] mb-[18px]">
          <button
            type="button"
            onClick={onRunAnalysis}
            disabled={!canRun}
            className="aa-btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running ? "Analizando…" : "Iniciar diagnóstico"}
          </button>
        </div>
      )}
    </PanelCard>
  );
}
