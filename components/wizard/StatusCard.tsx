import type { ReactNode } from "react";
import type { CaseStatus } from "@/lib/agent/case-policy";

export type StatusSeverity = "low" | "medium" | "high";

export function severityForStatus(status: CaseStatus): StatusSeverity {
  if (status === "escalado") return "high";
  if (status === "accion_hoy" || status === "necesita_evidencia") return "medium";
  return "low";
}

const TONE: Record<StatusSeverity, { border: string; bg: string; title: string }> = {
  low: { border: "border-primary/25", bg: "bg-primary/8", title: "text-primary" },
  medium: { border: "border-amber-400/30", bg: "bg-amber-400/10", title: "text-amber-300" },
  high: { border: "border-red-400/35", bg: "bg-red-400/10", title: "text-red-300" },
};

export function StatusCard({
  severity,
  eyebrow,
  headline,
  description,
  children,
}: {
  severity: StatusSeverity;
  eyebrow: string;
  headline: string;
  description: string;
  children?: ReactNode;
}) {
  const tone = TONE[severity];
  return (
    <div className={`rounded-2xl border p-4 ${tone.border} ${tone.bg}`}>
      <p className={`text-[11px] font-bold uppercase tracking-[.14em] ${tone.title}`}>{eyebrow}</p>
      <p className="font-heading mt-1.5 text-[22px] font-bold leading-[1.1] tracking-tight">{headline}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
      {children}
    </div>
  );
}
