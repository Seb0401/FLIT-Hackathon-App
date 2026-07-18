// Tabla estática de etapas fenológicas de la papa (ADR-4, CLAUDE.md §4 paso 3).
// No depende de ninguna API externa — cero riesgo de falla en vivo.
// Referencia: variedad Canchán, ciclo típico ~5 meses (siembra a cosecha) en sierra sur del Perú.

export interface CropStage {
  id: string;
  name: string;
  minWeeksFromPlanting: number;
  maxWeeksFromPlanting: number;
  description: string;
  diseaseRiskNote: string;
}

export const POTATO_CANCHAN_CALENDAR: CropStage[] = [
  {
    id: "siembra",
    name: "Siembra",
    minWeeksFromPlanting: 0,
    maxWeeksFromPlanting: 2,
    description: "Tubérculo-semilla recién plantado, sin emergencia visible.",
    diseaseRiskNote: "Riesgo bajo de rancha foliar (sin follaje aún).",
  },
  {
    id: "emergencia",
    name: "Emergencia",
    minWeeksFromPlanting: 2,
    maxWeeksFromPlanting: 5,
    description: "Brote emerge del suelo, primeras hojas verdaderas.",
    diseaseRiskNote: "Riesgo bajo-medio; follaje joven es susceptible si hay humedad alta.",
  },
  {
    id: "desarrollo-vegetativo",
    name: "Desarrollo vegetativo",
    minWeeksFromPlanting: 5,
    maxWeeksFromPlanting: 9,
    description: "Crecimiento activo de tallos y follaje.",
    diseaseRiskNote: "Riesgo medio-alto; follaje denso favorece propagación de rancha.",
  },
  {
    id: "tuberizacion",
    name: "Tuberización",
    minWeeksFromPlanting: 9,
    maxWeeksFromPlanting: 14,
    description: "Formación y engorde de tubérculos bajo tierra.",
    diseaseRiskNote:
      "Etapa crítica: la rancha en esta fase puede migrar al tubérculo y comprometer el rendimiento final.",
  },
  {
    id: "maduracion",
    name: "Maduración",
    minWeeksFromPlanting: 14,
    maxWeeksFromPlanting: 18,
    description: "Senescencia de follaje, tubérculos definiendo su tamaño final.",
    diseaseRiskNote: "Riesgo decreciente en follaje, pero vigilar pudrición de tubérculo.",
  },
  {
    id: "cosecha",
    name: "Cosecha",
    minWeeksFromPlanting: 18,
    maxWeeksFromPlanting: 22,
    description: "Punto de cosecha; decisión de venta o almacenamiento.",
    diseaseRiskNote: "Riesgo relevante de pudrición poscosecha si hubo infección previa.",
  },
];

export function getCropStageFromPlantingDate(plantingDate: Date, today: Date = new Date()): CropStage {
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeksSincePlanting = Math.max(0, (today.getTime() - plantingDate.getTime()) / msPerWeek);

  const stage = POTATO_CANCHAN_CALENDAR.find(
    (s) => weeksSincePlanting >= s.minWeeksFromPlanting && weeksSincePlanting < s.maxWeeksFromPlanting
  );

  return stage ?? POTATO_CANCHAN_CALENDAR[POTATO_CANCHAN_CALENDAR.length - 1];
}
