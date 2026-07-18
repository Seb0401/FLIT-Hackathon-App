// Contexto anclado anti-alucinación para el diagnóstico por visión (ADR-1, CLAUDE.md §5).
// Fuente: guía técnica FAO/CIP sobre plagas y enfermedades de la papa en la zona andina.

export interface DiseaseReference {
  id: string;
  name: string;
  type: "oomiceto" | "hongo" | "hongo-bacteria" | "virus";
  visualSymptom: string;
  isAnchorCase: boolean;
}

export const ANDEAN_POTATO_DISEASES: DiseaseReference[] = [
  {
    id: "rancha",
    name: "Rancha / tizón tardío",
    type: "oomiceto",
    visualSymptom:
      "Lesiones húmedas pardo-oscuras con halo, se expanden rápido con humedad alta (Phytophthora infestans).",
    isAnchorCase: true,
  },
  {
    id: "alternariosis",
    name: "Alternariosis",
    type: "hongo",
    visualSymptom:
      'Manchas concéntricas ("ojo de buey"), tejido necrótico.',
    isAnchorCase: false,
  },
  {
    id: "rhizoctoniasis",
    name: "Rhizoctoniasis",
    type: "hongo",
    visualSymptom: "Lesiones en tallo/base, cancros oscuros.",
    isAnchorCase: false,
  },
  {
    id: "verruga",
    name: "Verruga / roña",
    type: "hongo-bacteria",
    visualSymptom: "Protuberancias o costras superficiales en tubérculo.",
    isAnchorCase: false,
  },
  {
    id: "virosis",
    name: "Virosis",
    type: "virus",
    visualSymptom: "Mosaico, moteado, deformación de hoja.",
    isAnchorCase: false,
  },
];

// Se inyecta como contexto textual en el prompt de vision.ts para anclar el diagnóstico
// del modelo multimodal a enfermedades andinas reales, en vez de depender de que
// el modelo "ya lo sepa" de memoria (ADR-1).
export function buildDiseaseContextPrompt(): string {
  const rows = ANDEAN_POTATO_DISEASES.map(
    (d) => `- ${d.name} (${d.type}): ${d.visualSymptom}`
  ).join("\n");

  return `Enfermedades y plagas comunes de la papa andina (referencia FAO/CIP):\n${rows}`;
}
