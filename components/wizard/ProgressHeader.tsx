import { Leaf, RefreshCw } from "lucide-react";

export function ProgressHeader({
  phaseLabel,
  stepLabel,
  progressPct,
  onReset,
}: {
  phaseLabel: string;
  stepLabel: string;
  progressPct: number;
  onReset: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--line-soft)] bg-[rgba(7,16,11,.94)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Leaf className="size-4.5" />
          </div>
          <div>
            <p className="font-heading text-[15px] font-bold leading-tight">Agrónomo Autónomo</p>
            <p className="text-[11px] leading-tight text-muted-foreground">Papa · posible rancha</p>
          </div>
        </div>
        <button
          onClick={onReset}
          aria-label="Nuevo caso"
          className="grid size-9 place-items-center rounded-xl border border-[var(--line-soft)] text-muted-foreground active:scale-95"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>
      <div className="px-4 pb-2.5">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{phaseLabel}</span>
          <span className="font-bold text-primary">{stepLabel}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(4, progressPct))}%` }}
          />
        </div>
      </div>
    </header>
  );
}
