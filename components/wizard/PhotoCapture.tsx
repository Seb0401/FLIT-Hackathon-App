import { Camera, ImagePlus } from "lucide-react";
import type { DetectedLesion } from "@/lib/agent/vision-v2";

export function PhotoCapture({
  preview,
  lesions,
  resultChip,
  placeholderTitle,
  placeholderHint,
  onCameraClick,
  onGalleryClick,
}: {
  preview: string | null;
  lesions?: DetectedLesion[];
  resultChip?: { label: string; confidencePct: number } | null;
  placeholderTitle: string;
  placeholderHint: string;
  onCameraClick: () => void;
  onGalleryClick: () => void;
}) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-primary/25 bg-primary/[.04] p-3">
      {preview ? (
        <div className="relative overflow-hidden rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Foto de la hoja de papa" className="block max-h-[300px] w-full object-cover" />
          {lesions?.map((lesion, index) => {
            const [top, left, bottom, right] = lesion.box;
            return (
              <div
                key={`${lesion.label}-${index}`}
                className="absolute border-2 border-amber-300/90 shadow-[0_0_14px_rgba(240,201,74,.35)]"
                style={{ top: `${top / 10}%`, left: `${left / 10}%`, width: `${(right - left) / 10}%`, height: `${(bottom - top) / 10}%` }}
              />
            );
          })}
          {resultChip && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 rounded-xl border border-white/10 bg-black/75 px-3 py-2 backdrop-blur">
              <p className="text-sm font-bold text-white">{resultChip.label}</p>
              <p className="text-xs text-primary">Confianza {resultChip.confidencePct}%</p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid min-h-[220px] place-items-center px-6 text-center">
          <div>
            <div className="mx-auto mb-3 grid size-14 place-items-center rounded-full border border-dashed border-primary/40 bg-primary/10 text-primary">
              <Camera className="size-6" />
            </div>
            <p className="text-[15px] font-bold">{placeholderTitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">{placeholderHint}</p>
          </div>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={onCameraClick} className="aa-btn-secondary flex min-h-[46px] items-center justify-center gap-2 text-sm">
          <Camera className="size-4" /> Tomar foto
        </button>
        <button onClick={onGalleryClick} className="aa-btn-secondary flex min-h-[46px] items-center justify-center gap-2 text-sm">
          <ImagePlus className="size-4" /> Galería
        </button>
      </div>
    </div>
  );
}
