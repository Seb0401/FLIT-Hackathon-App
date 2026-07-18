// Paso 4 del playbook (CLAUDE.md §4): precio de mercado como snapshot local con fecha visible.
// ADR-3: no se hace scraping en vivo — dependencia externa que podría romper el camino feliz.
// El guardarraíl clave es NUNCA mostrar un precio sin su fecha de snapshot (CLAUDE.md §4, paso 6).

import marketSnapshot from "@/lib/data/market-snapshot.json";

export interface MarketPriceResult {
  available: boolean;
  snapshotDate: string | null;
  source: string | null;
  variety: string | null;
  pricePerKg: number | null;
  trend: "subiendo" | "bajando" | "estable" | null;
}

export function getMarketPrice(params: { variety?: string } = {}): MarketPriceResult {
  const variety = params.variety ?? "Canchán";
  const match = marketSnapshot.prices.find((p) => p.variety === variety) ?? marketSnapshot.prices[0];

  if (!match) {
    return {
      available: false,
      snapshotDate: null,
      source: null,
      variety: null,
      pricePerKg: null,
      trend: null,
    };
  }

  return {
    available: true,
    snapshotDate: marketSnapshot.snapshotDate,
    source: marketSnapshot.source,
    variety: match.variety,
    pricePerKg: match.pricePerKg,
    trend: match.trend as "subiendo" | "bajando" | "estable",
  };
}
