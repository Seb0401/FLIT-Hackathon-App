import { Check, FlaskConical, Leaf, Loader2 } from "lucide-react";
import type { AgentStepEvent } from "@/lib/agent/playbook";

type StepName = Exclude<AgentStepEvent["step"], "error">;

const ROWS: Array<{ id: string; label: string; satisfiedBy: StepName[] }> = [
  { id: "quality", label: "Revisando la foto", satisfiedBy: ["image-quality", "lesion-detection"] },
  { id: "diagnosis", label: "Comparando con enfermedades conocidas", satisfiedBy: ["visual-assessment"] },
  { id: "secondary", label: "Consultando un modelo externo", satisfiedBy: ["secondary-opinion"] },
  { id: "weather", label: "Revisando el clima de tu zona", satisfiedBy: ["weather"] },
  { id: "plan", label: "Preparando tu plan de acción", satisfiedBy: ["policy"] },
];

const toneForClassification = (classification: string) =>
  classification === "rancha_compatible" ? "bg-red-400" : classification === "alternariosis_compatible" ? "bg-amber-400" : "bg-primary";

export function AnalyzingSteps({ events }: { events: AgentStepEvent[] }) {
  const done = new Set(events.filter((event) => event.step !== "error").map((event) => event.step));
  const visual = events.find((event) => event.step === "visual-assessment");
  const secondary = events.find((event) => event.step === "secondary-opinion");
  const activeRowIndex = ROWS.findIndex((row) => !row.satisfiedBy.every((step) => done.has(step)));

  return (
    <div className="flex flex-col items-center py-4">
      <div className="relative grid size-20 place-items-center rounded-full border border-primary/25 bg-primary/10 text-primary">
        <Leaf className="size-9 animate-pulse" />
        <span className="absolute inset-0 animate-ping rounded-full border border-primary/20" />
      </div>
      <p className="font-heading mt-4 text-xl font-bold">El agente está analizando</p>
      <p className="mt-1 text-center text-sm text-muted-foreground">Esto toma unos segundos. No cierres la aplicación.</p>

      <div className="mt-6 w-full space-y-2.5">
        {ROWS.map((row, index) => {
          const isDone = row.satisfiedBy.every((step) => done.has(step));
          const isActive = !isDone && index === activeRowIndex;
          return (
            <div
              key={row.id}
              className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                isDone ? "border-primary/20 bg-primary/6" : isActive ? "border-[var(--line-soft)] bg-card" : "border-[var(--line-soft)] opacity-45"
              }`}
            >
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${isDone ? "bg-primary text-[#061008]" : "bg-white/6 text-muted-foreground"}`}>
                {isDone ? <Check className="size-4" /> : isActive ? <Loader2 className="size-4 animate-spin" /> : null}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{row.label}</p>
                {row.id === "diagnosis" && visual?.step === "visual-assessment" && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {visual.data.label} · {Math.round(visual.data.confidence * 100)}% de confianza
                  </p>
                )}
                {row.id === "secondary" && secondary?.step === "secondary-opinion" && (
                  <div className="mt-1.5 space-y-1.5">
                    {secondary.data.available ? (
                      secondary.data.distribution.map((item) => (
                        <div key={item.classification} className="flex items-center gap-2">
                          <span className="w-24 shrink-0 truncate text-[11px] text-muted-foreground">{item.label}</span>
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
                            <div className={`h-full rounded-full ${toneForClassification(item.classification)}`} style={{ width: `${Math.round(item.score * 100)}%` }} />
                          </div>
                          <span className="w-8 shrink-0 text-right text-[11px] font-bold">{Math.round(item.score * 100)}%</span>
                        </div>
                      ))
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <FlaskConical className="size-3" /> {secondary.data.note}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
