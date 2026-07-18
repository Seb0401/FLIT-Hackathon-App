"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, ChevronRight, Cpu, Loader2, MapPin, Share2, WifiOff } from "lucide-react";
import { AgentMessage } from "@/components/wizard/AgentMessage";
import { OptionButton } from "@/components/wizard/OptionButton";
import { StatusCard, severityForStatus } from "@/components/wizard/StatusCard";
import { ProgressHeader } from "@/components/wizard/ProgressHeader";
import { WizardFooter } from "@/components/wizard/WizardFooter";
import { AnalyzingSteps } from "@/components/wizard/AnalyzingSteps";
import { PhotoCapture } from "@/components/wizard/PhotoCapture";
import { checkLocalModeSupport, runLocalPipeline, type LocalPipelineResult, type LocalStage } from "@/lib/local/local-pipeline";
import type { CaseStatus, FarmerContext, CaseDecision } from "@/lib/agent/case-policy";
import type { AgentStepEvent } from "@/lib/agent/playbook";
import type { VisionAssessment } from "@/lib/agent/vision-v2";

const LOCAL_STAGE_ORDER: LocalStage[] = ["vision", "policy", "llm", "done"];
const LOCAL_STAGE_LABELS: Record<LocalStage, string> = {
  vision: "Clasificando con el modelo local",
  policy: "Aplicando la política de seguridad",
  llm: "Redactando el plan con IA local",
  done: "Listo",
};

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

type Screen = "welcome" | "spots" | "spread" | "treatment" | "photo" | "analyzing" | "decision";
const QUESTION_SCREENS: Screen[] = ["welcome", "spots", "spread", "treatment", "photo"];

type Coordinates = { latitude: number; longitude: number };
type RunSummary = {
  at: string;
  followUp: boolean;
  local: boolean;
  assessment: VisionAssessment;
  decision: CaseDecision;
  secondaryOpinion: Extract<AgentStepEvent, { step: "secondary-opinion" }>["data"] | null;
};

const initialFarmer: FarmerContext = { spread: "no_sabe", affectedExtent: "no_sabe", priorAction: "no_sabe" };

function makeCaseId() {
  return `AA-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

async function prepareImage(file: File): Promise<{ imageBase64: string; mediaType: "image/jpeg" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Este navegador no pudo preparar la foto.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("No se pudo comprimir la foto."))), "image/jpeg", 0.82)
  );
  const imageBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return { imageBase64, mediaType: "image/jpeg" };
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}
function getOnlineSnapshot() {
  return navigator.onLine;
}
function getOnlineServerSnapshot() {
  return true;
}

function subscribeNever() {
  return () => {};
}
function getLocalSupportSnapshot() {
  return checkLocalModeSupport();
}
const SERVER_LOCAL_SUPPORT: ReturnType<typeof checkLocalModeSupport> = {
  vision: { supported: false, reason: null },
  llm: { supported: false, reason: null },
};
function getLocalSupportServerSnapshot() {
  return SERVER_LOCAL_SUPPORT;
}

function statusLabel(status: CaseStatus) {
  return {
    necesita_evidencia: "Necesita evidencia",
    accion_hoy: "Acción hoy",
    en_seguimiento: "En seguimiento",
    escalado: "Derivado a técnico",
    controlado: "Controlado",
  }[status];
}

export default function Home() {
  const stableId = useId();
  const [caseId, setCaseId] = useState(() => `AA-CASE-${stableId.replace(/[^a-z0-9]/gi, "").toUpperCase()}`);
  const [screen, setScreen] = useState<Screen>("welcome");
  const [farmer, setFarmer] = useState<FarmerContext>(initialFarmer);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [baselinePreview, setBaselinePreview] = useState<string | null>(null);
  const [baselineBase64, setBaselineBase64] = useState<string | null>(null);
  const [followUpMode, setFollowUpMode] = useState(false);
  const [events, setEvents] = useState<AgentStepEvent[]>([]);
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [localMode, setLocalMode] = useState(false);
  const [localResult, setLocalResult] = useState<LocalPipelineResult | null>(null);
  const [localStage, setLocalStage] = useState<LocalStage | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const isOnline = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);
  const localSupport = useSyncExternalStore(subscribeNever, getLocalSupportSnapshot, getLocalSupportServerSnapshot);
  // Sin conexión, el modo local se fuerza sin necesitar un efecto que sincronice estado:
  // se deriva directo en el render.
  const effectiveLocalMode = localMode || !isOnline;

  const assessmentEvent = events.find((event) => event.step === "visual-assessment");
  const policyEvent = events.find((event) => event.step === "policy");
  const weatherEvent = events.find((event) => event.step === "weather");
  const assessment = localResult?.assessment ?? (assessmentEvent?.step === "visual-assessment" ? assessmentEvent.data : null);
  const decision = localResult?.decision ?? (policyEvent?.step === "policy" ? policyEvent.data : null);

  const questionIndex = QUESTION_SCREENS.indexOf(screen);

  function chooseFile(next: File | null) {
    setError(null);
    if (!next) return;
    if (!ACCEPTED.includes(next.type)) return setError("Usa una foto JPEG, PNG o WebP.");
    if (next.size > MAX_FILE_BYTES) return setError("La foto supera 12 MB.");
    if (preview && preview !== baselinePreview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function locate() {
    if (!navigator.geolocation) return setError("Este navegador no permite obtener GPS.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: value }) => {
        setCoords({ latitude: value.latitude, longitude: value.longitude });
        setLocating(false);
      },
      () => {
        setError("No se pudo obtener GPS. Puedes continuar sin ubicación.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function runAnalysis() {
    if (!file) return;
    setScreen("analyzing");
    setError(null);
    setEvents([]);
    setLocalResult(null);
    setLocalStage(null);

    if (effectiveLocalMode) {
      try {
        const result = await runLocalPipeline({
          imageBlob: file,
          farmer,
          isFollowUp: followUpMode,
          onStage: setLocalStage,
        });
        setLocalResult(result);
        setHistory((previous) => [
          ...previous,
          { at: new Date().toISOString(), followUp: followUpMode, local: true, assessment: result.assessment, decision: result.decision, secondaryOpinion: null },
        ]);
        setScreen("decision");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "No se pudo analizar la foto con el modelo local.");
        setScreen("photo");
      }
      return;
    }

    try {
      const prepared = await prepareImage(file);
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          ...prepared,
          baselineImageBase64: followUpMode ? baselineBase64 ?? undefined : undefined,
          ...(coords ?? {}),
          farmer,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "No se pudo iniciar el análisis.");
      }
      if (!response.body) throw new Error("El servidor no inició el flujo.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const received: AgentStepEvent[] = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const event = JSON.parse(line.slice(5).trim()) as AgentStepEvent;
          received.push(event);
          setEvents((previous) => [...previous, event]);
        }
      }
      const errorEvent = received.find((event) => event.step === "error");
      if (errorEvent?.step === "error") {
        setError(errorEvent.message);
        setScreen("photo");
        return;
      }
      const visual = received.find((event) => event.step === "visual-assessment");
      const policy = received.find((event) => event.step === "policy");
      const secondary = received.find((event) => event.step === "secondary-opinion");
      if (visual?.step === "visual-assessment" && policy?.step === "policy") {
        setHistory((previous) => [
          ...previous,
          {
            at: new Date().toISOString(),
            followUp: followUpMode,
            local: false,
            assessment: visual.data,
            decision: policy.data,
            secondaryOpinion: secondary?.step === "secondary-opinion" ? secondary.data : null,
          },
        ]);
        if (!baselineBase64) {
          setBaselineBase64(prepared.imageBase64);
          setBaselinePreview(preview);
        }
      }
      setScreen("decision");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ocurrió un error inesperado.");
      setScreen("photo");
    }
  }

  function beginFollowUp() {
    setFollowUpMode(true);
    setFile(null);
    setPreview(null);
    setEvents([]);
    setLocalResult(null);
    setLocalStage(null);
    setError(null);
    setScreen("photo");
  }

  function resetAll() {
    if (preview) URL.revokeObjectURL(preview);
    if (baselinePreview && baselinePreview !== preview) URL.revokeObjectURL(baselinePreview);
    setCaseId(makeCaseId());
    setScreen("welcome");
    setFarmer(initialFarmer);
    setCoords(null);
    setFile(null);
    setPreview(null);
    setBaselinePreview(null);
    setBaselineBase64(null);
    setFollowUpMode(false);
    setEvents([]);
    setHistory([]);
    setError(null);
    setLocalResult(null);
    setLocalStage(null);
  }

  function goNext() {
    if (screen === "photo") return runAnalysis();
    const idx = QUESTION_SCREENS.indexOf(screen);
    if (idx >= 0 && idx < QUESTION_SCREENS.length - 1) setScreen(QUESTION_SCREENS[idx + 1]);
  }

  function goBack() {
    const idx = QUESTION_SCREENS.indexOf(screen);
    if (idx > 0) setScreen(QUESTION_SCREENS[idx - 1]);
  }

  async function shareOrDownloadReport() {
    if (!history.length) return;
    const lines = [
      "AGRÓNOMO AUTÓNOMO — RESUMEN PARA TÉCNICO",
      `Caso: ${caseId}`,
      `Generado: ${new Date().toLocaleString("es-PE")}`,
      "Cultivo: papa",
      "",
      ...history.flatMap((run, index) => [
        `EVALUACIÓN ${index + 1} — ${run.followUp ? "seguimiento" : "inicial"}`,
        `Fecha: ${new Date(run.at).toLocaleString("es-PE")}`,
        `Modo: ${run.local ? "local, sin conexión (modelo propio + LLM local)" : "en línea (Gemini)"}`,
        `Clasificación visual: ${run.assessment.label}`,
        `Confianza del modelo: ${Math.round(run.assessment.confidence * 100)}% (no equivale a precisión científica)`,
        `Calidad de imagen: ${Math.round(run.assessment.quality.score * 100)}%`,
        `Observado: ${run.assessment.observations.join("; ") || "sin detalle"}`,
        `Segunda opinión (modelo externo): ${run.secondaryOpinion?.available ? `${run.secondaryOpinion.label} (${run.secondaryOpinion.agreement ?? "sin comparar"})` : "no disponible"}`,
        `Estado: ${statusLabel(run.decision.status)}`,
        `Acción: ${run.decision.actionToday.join(" | ")}`,
        `Escalamiento: ${run.decision.escalationReasons.join("; ") || "no activado"}`,
        "",
      ]),
      "Contexto declarado por productor:",
      `Propagación: ${farmer.spread}; extensión: ${farmer.affectedExtent}; acción previa: ${farmer.priorAction}.`,
      coords ? `GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : "GPS: no compartido",
      "",
      "LIMITACIÓN: triaje visual preliminar. No confirma enfermedad ni prescribe productos o dosis.",
    ];
    const text = lines.join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Caso ${caseId}`, text });
        return;
      } catch {
        // el usuario canceló el share sheet, o no está soportado del todo: cae a descarga
      }
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseId}-resumen-tecnico.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const phaseLabel =
    screen === "analyzing" ? "Analizando" : screen === "decision" ? "Tu plan" : "Cuéntame de tu parcela";
  const stepLabel =
    screen === "analyzing" || screen === "decision" ? "Resultado" : `${questionIndex + 1} de ${QUESTION_SCREENS.length}`;
  const progressPct =
    screen === "decision" ? 100 : screen === "analyzing" ? 92 : ((questionIndex + 1) / QUESTION_SCREENS.length) * 100;

  const showFooter = screen !== "analyzing" && screen !== "decision";
  const nextLabel =
    screen === "welcome"
      ? "Comenzar"
      : screen === "photo"
        ? `${followUpMode ? "Comparar seguimiento" : "Analizar foto"}${effectiveLocalMode ? " (local)" : ""}`
        : "Continuar";

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col">
        <ProgressHeader phaseLabel={phaseLabel} stepLabel={stepLabel} progressPct={progressPct} onReset={resetAll} />

        <main className="flex-1 px-4 py-5">
          {error && (
            <div role="alert" className="mb-4 flex gap-2.5 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm">
              <AlertTriangle className="size-4.5 shrink-0 text-red-300" />
              {error}
            </div>
          )}

          {screen === "welcome" && (
            <>
              <AgentMessage
                eyebrow="El agente dice"
                title="Hola, cuéntame qué le pasa a tu papa"
                text="Te haré unas preguntas cortas y luego te pido una foto. Al final te doy un plan claro para hoy."
              />
              <div className="mt-5 rounded-2xl border border-[var(--line-soft)] bg-card p-4">
                <p className="text-sm font-bold">Ubicación (opcional)</p>
                <p className="mt-1 text-xs text-muted-foreground">Ayuda a revisar el clima de tu zona. Nunca decide sola.</p>
                <button onClick={locate} disabled={locating} className="aa-btn-secondary mt-3 flex w-full items-center justify-center gap-2 text-sm">
                  <MapPin className="size-4" /> {locating ? "Buscando…" : coords ? "Ubicación añadida" : "Compartir mi ubicación"}
                </button>
              </div>
            </>
          )}

          {screen === "spots" && (
            <>
              <AgentMessage title="¿Cuánto de tu cultivo está afectado?" text="Revisa rápidamente las plantas cercanas a la que vas a fotografiar." level={2} />
              <div className="mt-5 grid gap-2.5">
                <OptionButton icon="❓" label="No sé" description="Puedes continuar sin esta información" selected={farmer.affectedExtent === "no_sabe"} onClick={() => setFarmer({ ...farmer, affectedExtent: "no_sabe" })} />
                <OptionButton icon="🌿" label="Una planta" description="Un foco localizado" selected={farmer.affectedExtent === "una_planta"} onClick={() => setFarmer({ ...farmer, affectedExtent: "una_planta" })} />
                <OptionButton icon="⚠️" label="Varias plantas" description="Puede estar extendiéndose" selected={farmer.affectedExtent === "varias_plantas"} onClick={() => setFarmer({ ...farmer, affectedExtent: "varias_plantas" })} />
                <OptionButton icon="🚨" label="Gran parte de la parcela" description="Requiere atención prioritaria" selected={farmer.affectedExtent === "gran_parte"} onClick={() => setFarmer({ ...farmer, affectedExtent: "gran_parte" })} />
              </div>
            </>
          )}

          {screen === "spread" && (
            <>
              <AgentMessage title="¿Las manchas se están extendiendo?" text="Compáralas con lo que veías hace unos días." level={2} />
              <div className="mt-5 grid gap-2.5">
                <OptionButton icon="❓" label="No sé" description="El agente seguirá con cautela" selected={farmer.spread === "no_sabe"} onClick={() => setFarmer({ ...farmer, spread: "no_sabe" })} />
                <OptionButton icon="📍" label="Se ven igual" description="Sin cambios claros" selected={farmer.spread === "igual"} onClick={() => setFarmer({ ...farmer, spread: "igual" })} />
                <OptionButton icon="📈" label="Sí, están aumentando" description="Hay expansión reportada" selected={farmer.spread === "aumentando"} onClick={() => setFarmer({ ...farmer, spread: "aumentando" })} />
              </div>
            </>
          )}

          {screen === "treatment" && (
            <>
              <AgentMessage title="¿Ya hiciste alguna aplicación?" text="Así evito sugerirte que repitas algo sin sentido." level={2} />
              <div className="mt-5 grid gap-2.5">
                <OptionButton icon="❓" label="No sé" description="Prefiero decirlo luego" selected={farmer.priorAction === "no_sabe"} onClick={() => setFarmer({ ...farmer, priorAction: "no_sabe" })} />
                <OptionButton icon="🟢" label="Todavía no" description="Primera acción pendiente" selected={farmer.priorAction === "ninguna"} onClick={() => setFarmer({ ...farmer, priorAction: "ninguna" })} />
                <OptionButton icon="🕒" label="Sí, ya hice algo" description="Ya apliqué algún tratamiento" selected={farmer.priorAction === "ya_actuo"} onClick={() => setFarmer({ ...farmer, priorAction: "ya_actuo" })} />
              </div>
            </>
          )}

          {screen === "photo" && (
            <>
              <AgentMessage
                title={followUpMode ? "Fotografía la misma planta" : "Ahora necesito ver la hoja"}
                text="Acércate a la mancha, con buena luz y sin zoom digital."
                level={2}
              />
              <div className="mt-5">
                <PhotoCapture
                  preview={preview}
                  placeholderTitle={followUpMode ? "Foto de seguimiento" : "Foto de la hoja afectada"}
                  placeholderHint="Buena luz · sin zoom digital · JPEG, PNG o WebP"
                  onCameraClick={() => cameraInputRef.current?.click()}
                  onGalleryClick={() => galleryInputRef.current?.click()}
                />
              </div>
              {localSupport?.vision.supported && (
                <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[var(--line-soft)] bg-card p-4">
                  <Cpu className="mt-0.5 size-5 shrink-0 text-violet-300" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">Modo local (sin conexión)</p>
                      <button
                        role="switch"
                        aria-checked={effectiveLocalMode}
                        onClick={() => setLocalMode((value) => !value)}
                        disabled={!isOnline}
                        className={`h-6 w-11 shrink-0 rounded-full border transition disabled:opacity-60 ${effectiveLocalMode ? "border-primary bg-primary/40" : "border-[var(--line-soft)] bg-white/5"}`}
                      >
                        <span className={`block size-4.5 rounded-full bg-white transition-transform ${effectiveLocalMode ? "translate-x-5" : "translate-x-1"}`} />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {!isOnline
                        ? "Sin conexión detectada: se usará el modelo y el redactor local."
                        : localMode
                          ? "Usa el modelo de visión propio y el LLM local, sin enviar la foto a ningún servidor."
                          : "Usa Gemini en la nube (más preciso; requiere conexión)."}
                    </p>
                    {effectiveLocalMode && !localSupport?.llm.supported && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-amber-300">
                        <WifiOff className="mt-0.5 size-3.5 shrink-0" /> {localSupport?.llm.reason ?? "El redactor local (LLM) no está disponible en este navegador; verás el plan con el texto estándar."}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {screen === "analyzing" &&
            (effectiveLocalMode ? (
              <div className="flex flex-col items-center py-4">
                <div className="relative grid size-20 place-items-center rounded-full border border-violet-300/25 bg-violet-300/10 text-violet-300">
                  <Cpu className="size-9 animate-pulse" />
                  <span className="absolute inset-0 animate-ping rounded-full border border-violet-300/20" />
                </div>
                <p className="font-heading mt-4 text-xl font-bold">Analizando sin conexión</p>
                <p className="mt-1 text-center text-sm text-muted-foreground">Corriendo en tu teléfono. La primera vez puede tardar más mientras se descargan los modelos.</p>
                <div className="mt-6 w-full space-y-2.5">
                  {LOCAL_STAGE_ORDER.map((stage) => {
                    const stageIndex = LOCAL_STAGE_ORDER.indexOf(stage);
                    const currentIndex = localStage ? LOCAL_STAGE_ORDER.indexOf(localStage) : -1;
                    const isDone = currentIndex > stageIndex || (currentIndex === stageIndex && stage === "done");
                    const isActive = currentIndex === stageIndex && !isDone;
                    return (
                      <div key={stage} className={`flex items-center gap-3 rounded-xl border p-3 transition ${isDone ? "border-primary/20 bg-primary/6" : isActive ? "border-[var(--line-soft)] bg-card" : "border-[var(--line-soft)] opacity-45"}`}>
                        <span className={`grid size-7 shrink-0 place-items-center rounded-full ${isDone ? "bg-primary text-[#061008]" : "bg-white/6 text-muted-foreground"}`}>
                          {isDone ? <Check className="size-4" /> : isActive ? <Loader2 className="size-4 animate-spin" /> : null}
                        </span>
                        <p className="text-sm font-bold">{LOCAL_STAGE_LABELS[stage]}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <AnalyzingSteps events={events} />
            ))}

          {screen === "decision" && decision && assessment && (
            <>
              {localResult && (
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1 text-[11px] font-bold text-violet-300">
                  <Cpu className="size-3.5" /> Diagnosticado sin conexión (modelo local)
                </div>
              )}
              <AgentMessage
                eyebrow="Resultado"
                title="Esto es lo que encontré"
                text={localResult?.llmText ?? (localResult ? "Modo local: sin clima ni segunda opinión de red." : "Crucé la foto, el clima y lo que me contaste.")}
                level={2}
              />
              <div className="mt-4">
                <PhotoCapture
                  preview={preview}
                  lesions={assessment.lesions}
                  resultChip={{ label: assessment.label, confidencePct: Math.round(assessment.confidence * 100) }}
                  placeholderTitle=""
                  placeholderHint=""
                  onCameraClick={() => {}}
                  onGalleryClick={() => {}}
                />
              </div>
              {assessment.comparison && (
                <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
                  <p className="text-xs text-muted-foreground">Comparación con foto inicial</p>
                  <p className="font-bold capitalize">{assessment.comparison.change.replace("_", " ")}</p>
                </div>
              )}
              <div className="mt-4">
                <StatusCard severity={severityForStatus(decision.status)} eyebrow={statusLabel(decision.status)} headline={decision.headline} description={decision.safetyNote} />
              </div>
              <div className="mt-4 space-y-2.5">
                {decision.actionToday.map((action, index) => (
                  <div key={action} className="flex gap-3 rounded-xl border border-[var(--line-soft)] bg-card p-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{index + 1}</span>
                    <p className="text-sm leading-snug">{action}</p>
                  </div>
                ))}
              </div>
              {decision.escalationReasons.length > 0 && (
                <div className="mt-4 rounded-xl border border-red-400/25 bg-red-400/8 p-3">
                  <p className="text-xs font-bold uppercase text-red-300">Por qué se derivó</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                    {decision.escalationReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}
              <details className="mt-4 rounded-xl border border-[var(--line-soft)] p-3 text-xs text-muted-foreground">
                <summary className="cursor-pointer font-bold text-foreground">¿Cómo decidió esto?</summary>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {decision.rationale.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                {localResult ? (
                  <p className="mt-2">Modo local: sin clima ni segunda opinión de red; el modelo solo compara rancha, alternariosis y sana.</p>
                ) : (
                  weatherEvent?.step === "weather" && (
                    <p className="mt-2">{weatherEvent.data.available ? "Clima consultado como contexto auxiliar; no decide solo." : "Clima no disponible; no se inventó el dato."}</p>
                  )
                )}
              </details>
              {history.length > 1 && (
                <div className="mt-4 rounded-xl border border-[var(--line-soft)] bg-card p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">Historial del caso</p>
                  <div className="mt-2 space-y-1.5">
                    {history.map((run, index) => (
                      <div key={run.at} className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {index + 1}. {run.followUp ? "Seguimiento" : "Evaluación inicial"} {run.local && "· local"}
                        </span>
                        <span className="font-bold text-primary">{statusLabel(run.decision.status)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-5 space-y-2.5 pb-2">
                {decision.nextReviewHours && (
                  <button onClick={beginFollowUp} className="aa-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2">
                    Registrar seguimiento en {decision.nextReviewHours} h <ChevronRight className="size-4" />
                  </button>
                )}
                <button onClick={shareOrDownloadReport} className="aa-btn-secondary flex min-h-[52px] w-full items-center justify-center gap-2">
                  <Share2 className="size-4" /> Compartir / descargar resumen
                </button>
              </div>
            </>
          )}
        </main>

        {showFooter && (
          <WizardFooter
            onBack={goBack}
            onNext={goNext}
            backDisabled={questionIndex <= 0}
            nextDisabled={screen === "photo" ? !file : false}
            nextLabel={nextLabel}
          />
        )}

        <input
          ref={cameraInputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          capture="environment"
          className="hidden"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
        />
      </div>
    </div>
  );
}
