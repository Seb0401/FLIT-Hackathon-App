// Segunda opinión opcional (ADR-6 histórico): un modelo de terceros ya entrenado en PlantVillage
// (Hugging Face) contrasta la clasificación de vision-v2.ts. Nunca reemplaza el diagnóstico
// principal ni cambia la política de decisión — es solo una señal auxiliar que se muestra.
import type { VisualClassification } from "@/lib/agent/vision-v2";

const HF_MODEL_ID = process.env.HUGGINGFACE_MODEL_ID ?? "linkanjarad/mobilenet_v2_1.0_224-plant-disease-identification";
// HF retiró api-inference.huggingface.co en favor del router de Inference Providers.
const HF_INFERENCE_URL = `https://router.huggingface.co/hf-inference/models/${HF_MODEL_ID}`;

export type SecondaryAgreement = "coincide" | "difiere" | "sin_comparar";

export interface SecondaryClassScore {
  classification: VisualClassification;
  label: string;
  score: number;
}

export interface SecondaryOpinion {
  available: boolean;
  modelId: string;
  label: string | null;
  score: number | null;
  mappedClassification: VisualClassification | null;
  inScope: boolean;
  agreement: SecondaryAgreement | null;
  // Las 3 probabilidades de papa tal como las devuelve el modelo, sin reescalar entre ellas
  // (siguen sumando menos de 100% porque compiten contra las otras 35 clases del modelo).
  distribution: SecondaryClassScore[];
  note: string;
}

// Etiquetas exactas del id2label del modelo (config.json), solo las clases de papa.
const POTATO_CLASSES: Array<{ apiLabel: string; classification: VisualClassification; label: string }> = [
  { apiLabel: "potato with late blight", classification: "rancha_compatible", label: "Rancha (tizón tardío)" },
  { apiLabel: "potato with early blight", classification: "alternariosis_compatible", label: "Alternariosis (tizón temprano)" },
  { apiLabel: "healthy potato plant", classification: "sana", label: "Sana" },
];

const unavailable = (note: string): SecondaryOpinion => ({
  available: false, modelId: HF_MODEL_ID, label: null, score: null,
  mappedClassification: null, inScope: false, agreement: null, distribution: [], note,
});

export async function getSecondaryOpinion(params: { imageBase64: string }): Promise<SecondaryOpinion> {
  const apiKey = process.env.HUGGINGFACE_API_KEY;
  if (!apiKey) return unavailable("Segunda opinión no configurada (falta HUGGINGFACE_API_KEY).");

  try {
    const response = await fetch(HF_INFERENCE_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      // top_k alto para garantizar que las 3 clases de papa aparezcan aunque no sean el top-1
      // global (el modelo tiene 38 clases de varios cultivos).
      body: JSON.stringify({ inputs: params.imageBase64, parameters: { top_k: 38 } }),
      // Degradación amable si el modelo externo falla o tarda (mismo patrón que weather.ts):
      // nunca debe bloquear ni alargar el camino feliz.
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      return unavailable(`Segunda opinión no disponible (modelo externo respondió ${response.status}).`);
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) {
      return unavailable("Segunda opinión no disponible (respuesta vacía del modelo externo).");
    }

    const predictions = payload.filter(
      (item): item is { label: string; score: number } =>
        !!item && typeof item === "object" && typeof (item as { label?: unknown }).label === "string" &&
        typeof (item as { score?: unknown }).score === "number"
    );
    if (predictions.length === 0) return unavailable("Segunda opinión no disponible (formato inesperado del modelo externo).");

    // Esta app solo evalúa papa, así que compara siempre contra las 3 clases de papa del
    // modelo (aunque no sean su top-1 global, que puede caer en otro cultivo).
    const byLabel = new Map(predictions.map((item) => [item.label.trim().toLowerCase(), item.score]));
    let anyPotatoLabelPresent = false;
    const distribution: SecondaryClassScore[] = POTATO_CLASSES.map(({ apiLabel, classification, label }) => {
      const score = byLabel.get(apiLabel);
      if (score !== undefined) anyPotatoLabelPresent = true;
      return { classification, label, score: score ?? 0 };
    });

    if (!anyPotatoLabelPresent) {
      const top = predictions.slice().sort((a, b) => b.score - a.score)[0];
      return {
        available: true, modelId: HF_MODEL_ID, label: top.label, score: top.score,
        mappedClassification: null, inScope: false, agreement: null, distribution: [],
        note: "El modelo de contraste no reconoció una clase de papa en esta foto; se ignora como señal.",
      };
    }

    const best = distribution.slice().sort((a, b) => b.score - a.score)[0];
    return {
      available: true, modelId: HF_MODEL_ID, label: best.label, score: best.score,
      mappedClassification: best.classification, inScope: true, agreement: null, distribution,
      note: "Modelo de contraste (PlantVillage) evaluado; compáralo con el diagnóstico principal.",
    };
  } catch {
    return unavailable("Segunda opinión no disponible (tiempo de espera agotado o error de red).");
  }
}

// Se calcula aparte del fetch porque la clasificación principal (vision-v2.ts) puede resolverse
// en paralelo con esta llamada; playbook.ts las combina una vez que ambas terminan.
export function resolveAgreement(opinion: SecondaryOpinion, primaryClassification: VisualClassification): SecondaryOpinion {
  if (!opinion.available || !opinion.inScope || !opinion.mappedClassification) {
    return { ...opinion, agreement: opinion.available && !opinion.inScope ? "sin_comparar" : opinion.agreement };
  }
  return { ...opinion, agreement: opinion.mappedClassification === primaryClassification ? "coincide" : "difiere" };
}
