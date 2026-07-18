"use client";

import { CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AgentStepEvent } from "@/lib/agent/playbook";

const STEP_LABELS: Record<AgentStepEvent["step"], string> = {
  scanning: "Escaneando imagen",
  diagnosing: "Diagnosticando enfermedad",
  weather: "Consultando clima (7 días)",
  "crop-stage": "Cruzando etapa del cultivo",
  "market-price": "Consultando precio de mercado",
  plan: "Generando plan de acción",
  error: "Error",
};

const STEP_ORDER: Array<Exclude<AgentStepEvent["step"], "error">> = [
  "scanning",
  "diagnosing",
  "weather",
  "crop-stage",
  "market-price",
  "plan",
];

type StepStatus = "pending" | "active" | "done" | "error";

function deriveStatuses(events: AgentStepEvent[]): Record<string, StepStatus> {
  const statuses: Record<string, StepStatus> = {};
  for (const step of STEP_ORDER) statuses[step] = "pending";

  let currentIndex = 0;
  statuses[STEP_ORDER[0]] = "active";

  for (const event of events) {
    if (event.step === "error") {
      statuses[STEP_ORDER[currentIndex]] = "error";
      break;
    }

    statuses[event.step] = event.status === "started" ? "active" : "done";

    const idx = STEP_ORDER.indexOf(event.step as (typeof STEP_ORDER)[number]);
    if (idx >= 0 && idx + 1 < STEP_ORDER.length && event.status !== "started") {
      currentIndex = idx + 1;
      statuses[STEP_ORDER[currentIndex]] = "active";
    }
  }

  return statuses;
}

export function MissionControl({ events }: { events: AgentStepEvent[] }) {
  const statuses = deriveStatuses(events);

  return (
    <ol className="flex flex-col gap-2">
      {STEP_ORDER.map((step) => {
        const status = statuses[step];
        return (
          <li
            key={step}
            className={cn(
              "flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors",
              status === "active" && "border-primary/50 bg-primary/5",
              status === "done" && "border-transparent",
              status === "error" && "border-destructive/50 bg-destructive/5"
            )}
          >
            {status === "pending" && <CircleDashed className="size-4 text-muted-foreground" />}
            {status === "active" && <Loader2 className="size-4 animate-spin text-primary" />}
            {status === "done" && <CheckCircle2 className="size-4 text-primary" />}
            {status === "error" && <XCircle className="size-4 text-destructive" />}
            <span className={cn(status === "pending" && "text-muted-foreground")}>
              {STEP_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
