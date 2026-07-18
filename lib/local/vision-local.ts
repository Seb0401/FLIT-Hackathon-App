"use client";

// Diagnóstico local (offline), sin Gemini ni red: corre un MobileNetV3-Small fine-tuneado
// (ver ml/README.md) directo en el navegador vía ONNX Runtime Web. Solo distingue las 3
// clases entrenadas — no localiza lesiones ni detecta "otro problema"/"incierto" como
// vision-v2.ts. El resultado se devuelve con la misma forma de VisionAssessment para que
// decideCase() (case-policy.ts) se reutilice sin ningún cambio.
import type { VisionAssessment, VisualClassification } from "@/lib/agent/vision-v2";

const MODEL_URL = "/models/potato-vision-v1.onnx";
const LABELS_URL = "/models/potato-vision-v1.labels.json";
const IMAGE_SIZE = 224;
// Deben coincidir exactamente con ml/train.py / ml/export_onnx.py.
const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];

const CLASS_LABELS: Record<VisualClassification, string> = {
  rancha_compatible: "Compatible con posible rancha (modelo local)",
  alternariosis_compatible: "Compatible con alternariosis (modelo local)",
  sana: "Sin lesión compatible visible (modelo local)",
  otro_problema: "Posible problema diferente",
  incierto: "Evidencia incierta",
};

export interface LocalVisionAvailability {
  supported: boolean;
  reason: string | null;
}

export function checkLocalVisionSupport(): LocalVisionAvailability {
  if (typeof window === "undefined") return { supported: false, reason: "Solo disponible en el navegador." };
  if (typeof createImageBitmap === "undefined") return { supported: false, reason: "Este navegador no puede procesar imágenes localmente." };
  return { supported: true, reason: null };
}

type OrtModule = typeof import("onnxruntime-web");
let ortPromise: Promise<OrtModule> | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sessionPromise: Promise<any> | null = null;
let classOrderPromise: Promise<VisualClassification[]> | null = null;

async function loadOrt(): Promise<OrtModule> {
  if (!ortPromise) {
    ortPromise = import("onnxruntime-web").then((ort) => {
      // WASM auto-alojado (sin CDN) para que funcione realmente offline tras la primera carga.
      ort.env.wasm.wasmPaths = "/onnx-wasm/";
      // Un solo hilo: evita necesitar cabeceras COOP/COEP para SharedArrayBuffer.
      ort.env.wasm.numThreads = 1;
      return ort;
    });
  }
  return ortPromise;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getSession(): Promise<any> {
  if (!sessionPromise) {
    sessionPromise = loadOrt().then((ort) =>
      ort.InferenceSession.create(MODEL_URL, { executionProviders: ["webgpu", "wasm"] })
    );
  }
  return sessionPromise;
}

function getClassOrder(): Promise<VisualClassification[]> {
  if (!classOrderPromise) {
    classOrderPromise = fetch(LABELS_URL)
      .then((response) => response.json())
      .then((data: { classOrder: VisualClassification[] }) => data.classOrder);
  }
  return classOrderPromise;
}

function softmax(logits: Float32Array): number[] {
  const max = Math.max(...logits);
  const exps = Array.from(logits, (value) => Math.exp(value - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((value) => value / sum);
}

// Resize + center-crop cuadrado a 224x224, igual que Resize(256)+CenterCrop(224) en Python.
async function imageToTensor(imageBitmap: ImageBitmap, ort: OrtModule) {
  const canvas = document.createElement("canvas");
  canvas.width = IMAGE_SIZE;
  canvas.height = IMAGE_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador no pudo preparar la foto para el modelo local.");
  const side = Math.min(imageBitmap.width, imageBitmap.height);
  const sx = (imageBitmap.width - side) / 2;
  const sy = (imageBitmap.height - side) / 2;
  ctx.drawImage(imageBitmap, sx, sy, side, side, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const { data } = ctx.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE);

  const plane = IMAGE_SIZE * IMAGE_SIZE;
  const chw = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    chw[i] = (data[i * 4] / 255 - IMAGENET_MEAN[0]) / IMAGENET_STD[0];
    chw[plane + i] = (data[i * 4 + 1] / 255 - IMAGENET_MEAN[1]) / IMAGENET_STD[1];
    chw[plane * 2 + i] = (data[i * 4 + 2] / 255 - IMAGENET_MEAN[2]) / IMAGENET_STD[2];
  }
  return new ort.Tensor("float32", chw, [1, 3, IMAGE_SIZE, IMAGE_SIZE]);
}

export async function assessPotatoImageLocally(imageBlob: Blob): Promise<VisionAssessment> {
  const ort = await loadOrt();
  const [session, classOrder] = await Promise.all([getSession(), getClassOrder()]);
  const bitmap = await createImageBitmap(imageBlob);
  const tensor = await imageToTensor(bitmap, ort);
  bitmap.close();

  const output = await session.run({ pixel_values: tensor });
  const logits = output.logits.data as Float32Array;
  const probabilities = softmax(logits);

  let bestIdx = 0;
  for (let i = 1; i < probabilities.length; i++) {
    if (probabilities[i] > probabilities[bestIdx]) bestIdx = i;
  }
  const classification = classOrder[bestIdx];
  const confidence = probabilities[bestIdx];

  return {
    diagnosable: true,
    quality: {
      score: 0.75,
      issues: [],
      guidance: ["El modo local no evalúa calidad de imagen; si la foto está borrosa u oscura, el resultado puede no ser confiable."],
    },
    lesions: [],
    classification,
    label: CLASS_LABELS[classification],
    confidence,
    observations: [`Modelo local (sin conexión): ${Math.round(confidence * 100)}% de confianza.`],
    limitations: ["El modelo local no localiza lesiones ni distingue 'otro problema' — solo compara entre rancha, alternariosis y sana."],
    comparison: null,
  };
}
