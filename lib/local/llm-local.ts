"use client";

// Redacta el plan ya decidido por case-policy.ts en un párrafo más cálido, usando un LLM
// chico corriendo en el navegador (WebGPU). Nunca decide nada ni agrega contenido nuevo:
// solo recibe los campos que decideCase() ya calculó y los resume en español simple.
// Si falla o no hay WebGPU, quien llame debe usar el texto de las plantillas existentes
// (decision.headline / decision.actionToday) — nunca bloquea el caso.
import type { CaseDecision } from "@/lib/agent/case-policy";

const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";

export interface LocalLlmAvailability {
  supported: boolean;
  reason: string | null;
}

export function checkLocalLlmSupport(): LocalLlmAvailability {
  if (typeof window === "undefined") return { supported: false, reason: "Solo disponible en el navegador." };
  if (!("gpu" in navigator)) {
    return {
      supported: false,
      reason: "Este navegador no tiene WebGPU disponible; el redactor local lo necesita (Chrome reciente en Android, o Safari en iOS 26+).",
    };
  }
  return { supported: true, reason: null };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let generatorPromise: Promise<any> | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getGenerator(): Promise<any> {
  if (!generatorPromise) {
    generatorPromise = import("@huggingface/transformers").then(({ pipeline }) =>
      pipeline("text-generation", MODEL_ID, { device: "webgpu", dtype: "q4" })
    );
  }
  return generatorPromise;
}

function buildPrompt(decision: CaseDecision): string {
  return [
    "Eres un asistente que redacta, en español simple y cálido, un resumen breve para un agricultor de papa.",
    "Usa ÚNICAMENTE la información entregada abajo. No agregues productos, dosis ni datos que no estén aquí.",
    "",
    `Titular: ${decision.headline}`,
    `Urgencia: ${decision.urgency}`,
    `Acciones de hoy: ${decision.actionToday.join("; ")}`,
    `Nota de seguridad: ${decision.safetyNote}`,
    decision.escalationReasons.length ? `Motivo de derivación: ${decision.escalationReasons.join("; ")}` : "",
    "",
    "Responde con 2 o 3 frases cortas, directas, en segunda persona. No inventes nada que no esté arriba.",
  ]
    .filter(Boolean)
    .join("\n");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractText(output: any): string {
  const first = Array.isArray(output) ? output[0] : output;
  const generated = first?.generated_text;
  if (typeof generated === "string") return generated.trim();
  if (Array.isArray(generated)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lastAssistant = [...generated].reverse().find((message: any) => message.role === "assistant");
    return typeof lastAssistant?.content === "string" ? lastAssistant.content.trim() : "";
  }
  return "";
}

export async function draftPlanText(decision: CaseDecision): Promise<string | null> {
  try {
    const generator = await getGenerator();
    const messages = [{ role: "user", content: buildPrompt(decision) }];
    const output = await generator(messages, { max_new_tokens: 200, do_sample: false });
    const text = extractText(output);
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}
