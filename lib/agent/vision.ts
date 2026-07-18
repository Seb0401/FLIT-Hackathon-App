// Diagnóstico multimodal anclado: Gemini analiza la imagen con contexto fitosanitario local.
import { GoogleGenAI, Type } from '@google/genai';
import { buildDiseaseContextPrompt } from '@/lib/data/disease-context';

const VISION_MODEL = process.env.GEMINI_VISION_MODEL ?? 'gemini-3.5-flash';

export interface DiagnosisResult {
  diagnosable: boolean;
  diseaseId: string | null;
  diseaseName: string | null;
  confidence: number;
  observedSymptoms: string[];
  reasonIfNotDiagnosable: string | null;
}

const SYSTEM_PROMPT = `Eres un asistente de diagnóstico fitosanitario para papa andina.
${buildDiseaseContextPrompt()}

Reglas no negociables:
- Nunca afirmes el diagnóstico como totalmente cierto; reporta una confianza entre 0 y 0.99.
- Si la foto está borrosa, oscura, no muestra una hoja o tubérculo de papa, o no permite diagnosticar,
  responde diagnosable=false y explica por qué, en vez de adivinar.
- Basa el diagnóstico únicamente en síntomas visuales observables y en el contexto proporcionado.
- Devuelve todos los campos solicitados por el esquema JSON.`;

const DIAGNOSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    diagnosable: { type: Type.BOOLEAN },
    diseaseId: { type: Type.STRING, nullable: true },
    diseaseName: { type: Type.STRING, nullable: true },
    confidence: { type: Type.NUMBER, minimum: 0, maximum: 0.99 },
    observedSymptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
    reasonIfNotDiagnosable: { type: Type.STRING, nullable: true },
  },
  required: [
    'diagnosable',
    'diseaseId',
    'diseaseName',
    'confidence',
    'observedSymptoms',
    'reasonIfNotDiagnosable',
  ],
};

function parseDiagnosis(rawText: string): DiagnosisResult {
  let value: unknown;
  try {
    value = JSON.parse(rawText);
  } catch {
    throw new Error('El diagnóstico no llegó en el formato esperado. Intenta nuevamente.');
  }

  if (!value || typeof value !== 'object') {
    throw new Error('La respuesta del diagnóstico está incompleta. Intenta nuevamente.');
  }

  const result = value as Partial<DiagnosisResult>;
  const observedSymptoms = Array.isArray(result.observedSymptoms)
    ? result.observedSymptoms.filter((item): item is string => typeof item === 'string')
    : [];
  const confidence =
    typeof result.confidence === 'number' && Number.isFinite(result.confidence)
      ? Math.min(0.99, Math.max(0, result.confidence))
      : 0;

  if (result.diagnosable === false) {
    return {
      diagnosable: false,
      diseaseId: null,
      diseaseName: null,
      confidence,
      observedSymptoms,
      reasonIfNotDiagnosable:
        typeof result.reasonIfNotDiagnosable === 'string'
          ? result.reasonIfNotDiagnosable
          : 'La imagen no permite observar síntomas con suficiente claridad.',
    };
  }

  if (
    result.diagnosable !== true ||
    typeof result.diseaseId !== 'string' ||
    typeof result.diseaseName !== 'string'
  ) {
    throw new Error('La respuesta del diagnóstico está incompleta. Intenta nuevamente.');
  }

  return {
    diagnosable: true,
    diseaseId: result.diseaseId,
    diseaseName: result.diseaseName,
    confidence,
    observedSymptoms,
    reasonIfNotDiagnosable: null,
  };
}

export async function diagnoseLeafImage(params: {
  imageBase64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
}): Promise<DiagnosisResult> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Falta configurar GEMINI_API_KEY en .env.local.');
  }

  const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await gemini.models.generateContent({
    model: VISION_MODEL,
    contents: [
      { inlineData: { mimeType: params.mediaType, data: params.imageBase64 } },
      { text: 'Diagnostica esta foto de hoja o tubérculo de papa según las reglas indicadas.' },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: 'application/json',
      responseSchema: DIAGNOSIS_SCHEMA,
      maxOutputTokens: 1024,
    },
  });

  if (!response.text) {
    throw new Error('El modelo no devolvió una respuesta de texto.');
  }

  return parseDiagnosis(response.text);
}
