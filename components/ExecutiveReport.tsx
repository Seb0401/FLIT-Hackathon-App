"use client";

import type { AgentStepEvent } from "@/lib/agent/playbook";

export function ExecutiveReport({ events }: { events: AgentStepEvent[] }) {
  const policy = events.find((event) => event.step === "policy");
  if (policy?.step !== "policy") return null;
  return <section className="aa-inner p-4">
    <p className="text-xs font-bold uppercase text-primary">Acción de hoy</p>
    <h3 className="mt-1 font-bold">{policy.data.headline}</h3>
    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
      {policy.data.actionToday.map((action) => <li key={action}>{action}</li>)}
    </ul>
  </section>;
}

export function ExecutiveReportSkeleton() {
  return <p className="text-xs text-muted-foreground">El resumen aparecerá al terminar la evaluación.</p>;
}
