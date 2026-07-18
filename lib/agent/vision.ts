// Paso 1 del playbook (CLAUDE.md §4): diagnóstico por visión multimodal anclada.
// ADR-1: nunca se entrena un modelo propio. Se usa Claude (visión) anclado con
// lib/data/disease-context.ts para no depender de que el modelo "ya lo sepa" de memoria.

import Anthropic from "@anthropic-ai/sdk";
import { buildDiseaseContextPrompt } from "@/lib/data/disease-context";

const anthropic = new Anthropic();

const VISION_MODEL = process.env.ANTHROPIC_VISION_MODEL ?? "claude-sonnet-5";

export interface DiagnosisResult {
  diagnosable: boolean;
  diseaseId: string | null;
  diseaseName: string | null;
  confidence: number; // 0-1
  observedSymptoms: string[];
  reasonIfNotDiagnosable: string | null;
}

const SYSTEM_PROMPT = `Eres un asistente de diagnóstico fitosanitario para papa andina.
${buildDiseaseContextPrompt()}

Reglas (guardarraíles, no negociables):
- Nunca afirmes el diagnóstico como 100% cierto; siempre reporta un nivel de confianza.
- Si la foto está borrosa, oscura, no muestra una hoja/tubérculo de papa, o no permite diagnosticar,
  responde diagnosable=false y explica por qué, en vez de adivinar.
- Basa el diagnóstico únicamente en los síntomas visuales listados arriba u otros claramente observables.
- Responde EXCLUSIVAMENTE con un objeto JSON válido, sin texto adicional, con esta forma exacta:
{
  "diagnosable": boolean,
  "diseaseId": string | null,
  "diseaseName": string | null,
  "confidence": number,
  "observedSymptoms": string[],
  "reasonIfNotDiagnosable": string | null
}`;

export async function diagnoseLeafImage(params: {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
}): Promise<DiagnosisResult> {
  const message = await anthropic.messages.create({
    model: VISION_MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: params.mediaType,
              data: params.imageBase64,
            },
          },
          {
            type: "text",
            text: "Diagnostica esta foto de hoja/tubérculo de papa según las reglas del system prompt.",
          },
        ],
      },
    ],
  });

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("El modelo no devolvió una respuesta de texto.");
  }

  return JSON.parse(textBlock.text) as DiagnosisResult;
}
