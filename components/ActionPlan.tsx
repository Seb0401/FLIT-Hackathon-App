"use client";

import type { CaseDecision } from "@/lib/agent/case-policy";

export function ActionPlan({ plan }: { plan: CaseDecision }) {
  return <section className="aa-inner p-4">
    <h3 className="font-bold">{plan.headline}</h3>
    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
      {plan.actionToday.map((action) => <li key={action}>{action}</li>)}
    </ol>
  </section>;
}
