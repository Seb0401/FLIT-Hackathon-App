// Orquestación de los 6 pasos del agente (CLAUDE.md §4 y §6, ADR-7).
// Expone un async generator que emite un evento por paso — la ruta /api/agent lo
// convierte en streaming SSE para que la UI (mission control) lo pinte en vivo.

import { diagnoseLeafImage, type DiagnosisResult } from "@/lib/agent/vision";
import { getWeatherForecast, type WeatherForecast } from "@/lib/agent/weather";
import { resolveCropStage, type CropStageResult } from "@/lib/agent/crop-stage";
import { getMarketPrice, type MarketPriceResult } from "@/lib/agent/market-price";

export interface ActionPlanInput {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  latitude: number;
  longitude: number;
  plantingDate: string;
  potatoVariety?: string;
}

export interface ActionPlan {
  agronomicSteps: string[];
  climateAggravatesRisk: boolean;
  sellDecision: "vender ahora" | "esperar" | "sin datos suficientes";
  sellDecisionReason: string;
  lowConfidenceWarning: string | null;
}

export type AgentStepEvent =
  | { step: "scanning"; status: "started" }
  | { step: "diagnosing"; status: "done"; data: DiagnosisResult }
  | { step: "diagnosing"; status: "not-diagnosable"; data: DiagnosisResult }
  | { step: "weather"; status: "done"; data: WeatherForecast }
  | { step: "crop-stage"; status: "done"; data: CropStageResult }
  | { step: "market-price"; status: "done"; data: MarketPriceResult }
  | { step: "plan"; status: "done"; data: ActionPlan }
  | { step: "error"; message: string };

const LOW_CONFIDENCE_THRESHOLD = 0.6;

function synthesizePlan(params: {
  diagnosis: DiagnosisResult;
  weather: WeatherForecast;
  cropStage: CropStageResult;
  marketPrice: MarketPriceResult;
}): ActionPlan {
  const { diagnosis, weather, cropStage, marketPrice } = params;

  const climateAggravatesRisk =
    weather.available &&
    weather.days.some((d) => d.meanRelativeHumidityPct >= 80 && d.maxTempC >= 15 && d.maxTempC <= 25);

  const agronomicSteps: string[] = [];

  if (diagnosis.diseaseId === "rancha") {
    agronomicSteps.push(
      "Aplicar fungicida a base de cobre o mancozeb, priorizando follaje nuevo y zonas bajas del campo."
    );
    agronomicSteps.push(
      climateAggravatesRisk
        ? "Adelantar la aplicación: la humedad y temperatura previstas para los próximos días favorecen la propagación."
        : "Monitorear cada 3-4 días; las condiciones climáticas previstas no son especialmente favorables para la rancha."
    );
  } else if (diagnosis.diseaseId) {
    agronomicSteps.push(
      `Validar en campo el diagnóstico de ${diagnosis.diseaseName} y aplicar el manejo recomendado para esa enfermedad.`
    );
  }

  agronomicSteps.push(
    `Etapa actual del cultivo: ${cropStage.stage.name}. ${cropStage.stage.diseaseRiskNote}`
  );

  let sellDecision: ActionPlan["sellDecision"] = "sin datos suficientes";
  let sellDecisionReason = "No hay precio de mercado disponible para tomar la decisión.";

  if (marketPrice.available) {
    if (cropStage.stage.id === "cosecha" || cropStage.stage.id === "maduracion") {
      if (marketPrice.trend === "bajando") {
        sellDecision = "vender ahora";
        sellDecisionReason = `El precio de ${marketPrice.variety} está bajando (S/ ${marketPrice.pricePerKg}/kg, snapshot ${marketPrice.snapshotDate}); esperar podría significar menor ingreso.`;
      } else if (marketPrice.trend === "subiendo") {
        sellDecision = "esperar";
        sellDecisionReason = `El precio de ${marketPrice.variety} está subiendo (S/ ${marketPrice.pricePerKg}/kg, snapshot ${marketPrice.snapshotDate}); esperar unos días podría mejorar el ingreso.`;
      } else {
        sellDecision = "vender ahora";
        sellDecisionReason = `El precio de ${marketPrice.variety} está estable (S/ ${marketPrice.pricePerKg}/kg, snapshot ${marketPrice.snapshotDate}); no hay ventaja clara en esperar.`;
      }
    } else {
      sellDecision = "esperar";
      sellDecisionReason = `El cultivo aún no está en etapa de cosecha (${cropStage.stage.name}); la decisión de venta se evaluará más adelante.`;
    }
  }

  const lowConfidenceWarning =
    diagnosis.confidence < LOW_CONFIDENCE_THRESHOLD
      ? "Confianza del diagnóstico baja: se recomienda tomar otra foto o validar en campo antes de invertir en tratamiento."
      : null;

  return {
    agronomicSteps,
    climateAggravatesRisk,
    sellDecision,
    sellDecisionReason,
    lowConfidenceWarning,
  };
}

export async function* runAgentPipeline(
  input: ActionPlanInput
): AsyncGenerator<AgentStepEvent> {
  yield { step: "scanning", status: "started" };

  let diagnosis: DiagnosisResult;
  try {
    diagnosis = await diagnoseLeafImage({
      imageBase64: input.imageBase64,
      mediaType: input.mediaType,
    });
  } catch (error) {
    yield { step: "error", message: error instanceof Error ? error.message : "Error al diagnosticar la imagen." };
    return;
  }

  if (!diagnosis.diagnosable) {
    yield { step: "diagnosing", status: "not-diagnosable", data: diagnosis };
    return;
  }

  yield { step: "diagnosing", status: "done", data: diagnosis };

  const weather = await getWeatherForecast({ latitude: input.latitude, longitude: input.longitude });
  yield { step: "weather", status: "done", data: weather };

  const cropStage = resolveCropStage({ plantingDate: input.plantingDate });
  yield { step: "crop-stage", status: "done", data: cropStage };

  const marketPrice = getMarketPrice({ variety: input.potatoVariety });
  yield { step: "market-price", status: "done", data: marketPrice };

  const plan = synthesizePlan({ diagnosis, weather, cropStage, marketPrice });
  yield { step: "plan", status: "done", data: plan };
}
