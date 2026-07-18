"use client";

import { AlertTriangle, Leaf, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { ActionPlan as ActionPlanData } from "@/lib/agent/playbook";
import type { MarketPriceResult } from "@/lib/agent/market-price";

interface ActionPlanProps {
  plan: ActionPlanData;
  marketPrice: MarketPriceResult;
}

export function ActionPlan({ plan, marketPrice }: ActionPlanProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Leaf className="size-5" />
          Plan de acción
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {plan.lowConfidenceWarning && (
          <div className="flex items-start gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <span>{plan.lowConfidenceWarning}</span>
          </div>
        )}

        <div>
          <h4 className="mb-2 text-sm font-medium text-muted-foreground">Agronómico</h4>
          <ul className="flex flex-col gap-1.5 text-sm">
            {plan.agronomicSteps.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        <Separator />

        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            Decisión económica
            {marketPrice.trend === "subiendo" && <TrendingUp className="size-4 text-emerald-600" />}
            {marketPrice.trend === "bajando" && <TrendingDown className="size-4 text-red-600" />}
          </h4>
          <p className="text-sm font-semibold capitalize">{plan.sellDecision}</p>
          <p className="text-sm text-muted-foreground">{plan.sellDecisionReason}</p>
          {marketPrice.available && (
            <p className="mt-1 text-xs text-muted-foreground">
              Fuente: {marketPrice.source} · snapshot {marketPrice.snapshotDate}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
