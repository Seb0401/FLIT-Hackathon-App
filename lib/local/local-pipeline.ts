"use client";

// Camino alterno 100% on-device: visión local (vision-local.ts) + decideCase() real
// (case-policy.ts, sin cambios) + LLM local opcional para redactar el plan (llm-local.ts).
// No hay clima (Open-Meteo necesita red) ni segunda opinión de Hugging Face (también red);
// se declara así en vez de inventar esos datos, igual que el resto de la app.
import { assessPotatoImageLocally, checkLocalVisionSupport, type LocalVisionAvailability } from "@/lib/local/vision-local";
import { draftPlanText, checkLocalLlmSupport, type LocalLlmAvailability } from "@/lib/local/llm-local";
import { decideCase, type FarmerContext, type CaseDecision } from "@/lib/agent/case-policy";
import type { VisionAssessment } from "@/lib/agent/vision-v2";
import type { WeatherForecast } from "@/lib/agent/weather";

const unavailableWeather: WeatherForecast = { available: false, days: [], blightRiskNote: null };

export type LocalStage = "vision" | "policy" | "llm" | "done";

export interface LocalPipelineResult {
  assessment: VisionAssessment;
  decision: CaseDecision;
  llmText: string | null;
}

export function checkLocalModeSupport(): { vision: LocalVisionAvailability; llm: LocalLlmAvailability } {
  return { vision: checkLocalVisionSupport(), llm: checkLocalLlmSupport() };
}

export async function runLocalPipeline(params: {
  imageBlob: Blob;
  farmer: FarmerContext;
  isFollowUp: boolean;
  onStage?: (stage: LocalStage) => void;
}): Promise<LocalPipelineResult> {
  params.onStage?.("vision");
  const assessment = await assessPotatoImageLocally(params.imageBlob);

  params.onStage?.("policy");
  const decision = decideCase({ assessment, farmer: params.farmer, weather: unavailableWeather, isFollowUp: params.isFollowUp });

  params.onStage?.("llm");
  const llmText = checkLocalLlmSupport().supported ? await draftPlanText(decision) : null;

  params.onStage?.("done");
  return { assessment, decision, llmText };
}
