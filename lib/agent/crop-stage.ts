// Paso 3 del playbook (CLAUDE.md §4): cruzar etapa del cultivo a partir de la fecha de siembra.
// ADR-4: tabla estática, sin dependencia de API externa — cero riesgo de falla.

import { getCropStageFromPlantingDate, type CropStage } from "@/lib/data/crop-calendar";

export interface CropStageResult {
  stage: CropStage;
  weeksSincePlanting: number;
}

export function resolveCropStage(params: { plantingDate: string }): CropStageResult {
  const plantingDate = new Date(params.plantingDate);
  const today = new Date();

  const stage = getCropStageFromPlantingDate(plantingDate, today);
  const weeksSincePlanting = Math.max(
    0,
    Math.round((today.getTime() - plantingDate.getTime()) / (7 * 24 * 60 * 60 * 1000))
  );

  return { stage, weeksSincePlanting };
}
