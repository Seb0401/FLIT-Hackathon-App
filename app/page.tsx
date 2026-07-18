"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, Camera, Check, ChevronRight, ClipboardList, CloudSun, Download,
  FileSearch, Leaf, MapPin, RefreshCw, ShieldAlert, Sprout, Upload, UserRoundSearch,
} from "lucide-react";
import type { FarmerContext, CaseStatus } from "@/lib/agent/case-policy";
import type { AgentStepEvent } from "@/lib/agent/playbook";
import type { VisionAssessment } from "@/lib/agent/vision-v2";

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const STEP_ORDER = ["analysis-plan", "case-opened", "image-quality", "lesion-detection", "visual-assessment", "weather", "policy"] as const;
const STEP_LABELS = {
  "analysis-plan": ["Plan de análisis", "Objetivo, herramientas, datos faltantes y condiciones de parada."],
  "case-opened": ["Caso abierto", "Se crea un expediente para acompañar el seguimiento."],
  "image-quality": ["Calidad de evidencia", "Enfoque, luz, encuadre y utilidad para continuar."],
  "lesion-detection": ["Detección de manchas", "Computer vision localiza lesiones y devuelve cajas reales."],
  "visual-assessment": ["Diagnóstico diferencial", "Rancha, alternariosis, sana, diferente o incierta."],
  weather: ["Contexto local", "El clima se consulta si compartiste GPS; nunca decide solo."],
  policy: ["Decisión segura", "Umbrales, acción de hoy, próxima revisión o escalamiento."],
} as const;

type Coordinates = { latitude: number; longitude: number };
type RunSummary = {
  at: string;
  followUp: boolean;
  assessment: VisionAssessment;
  decision: Extract<AgentStepEvent, { step: "policy" }>["data"];
};

const initialFarmer: FarmerContext = {
  spread: "no_sabe",
  affectedExtent: "no_sabe",
  priorAction: "no_sabe",
};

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
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("No se pudo comprimir la foto.")), "image/jpeg", 0.82)
  );
  const imageBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return { imageBase64, mediaType: "image/jpeg" };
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

function statusTone(status: CaseStatus) {
  if (status === "escalado") return "border-red-400/35 bg-red-400/10 text-red-300";
  if (status === "necesita_evidencia") return "border-amber-400/35 bg-amber-400/10 text-amber-300";
  return "border-primary/30 bg-primary/10 text-primary";
}

function SelectField({ label, value, onChange, children }: {
  label: string; value: string; onChange: (value: string) => void; children: React.ReactNode;
}) {
  return <label className="grid gap-1.5 text-xs text-muted-foreground">
    {label}
    <select value={value} onChange={(event) => onChange(event.target.value)}
      className="min-h-11 rounded-xl border border-[var(--line-soft)] bg-[#09160f] px-3 text-sm text-foreground outline-none focus:border-primary/50">
      {children}
    </select>
  </label>;
}

export default function Home() {
  const stableId = useId();
  const [caseId, setCaseId] = useState(() => `AA-CASE-${stableId.replace(/[^a-z0-9]/gi, "").toUpperCase()}`);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [baselinePreview, setBaselinePreview] = useState<string | null>(null);
  const [baselineBase64, setBaselineBase64] = useState<string | null>(null);
  const [farmer, setFarmer] = useState<FarmerContext>(initialFarmer);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [events, setEvents] = useState<AgentStepEvent[]>([]);
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [followUpMode, setFollowUpMode] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const planEvent = events.find((event) => event.step === "analysis-plan");
  const assessmentEvent = events.find((event) => event.step === "visual-assessment");
  const policyEvent = events.find((event) => event.step === "policy");
  const weatherEvent = events.find((event) => event.step === "weather");
  const eventError = events.find((event) => event.step === "error");
  const analysisPlan = planEvent?.step === "analysis-plan" ? planEvent.data : null;
  const assessment = assessmentEvent?.step === "visual-assessment" ? assessmentEvent.data : null;
  const decision = policyEvent?.step === "policy" ? policyEvent.data : null;

  const completedSteps = useMemo(() => new Set(events.filter((event) => event.step !== "error").map((event) => event.step)), [events]);
  const activeStep = STEP_ORDER.find((step) => !completedSteps.has(step));

  function chooseFile(next: File | null) {
    setError(null);
    setEvents([]);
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
      ({ coords: value }) => { setCoords({ latitude: value.latitude, longitude: value.longitude }); setLocating(false); },
      () => { setError("No se pudo obtener GPS. Puedes continuar sin ubicación."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function analyze() {
    if (!file || !caseId) return;
    setRunning(true);
    setError(null);
    setEvents([]);
    try {
      const prepared = await prepareImage(file);
      const response = await fetch("/api/agent", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId, ...prepared, baselineImageBase64: followUpMode ? baselineBase64 ?? undefined : undefined,
          ...(coords ?? {}), farmer,
        }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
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
      const visual = received.find((event) => event.step === "visual-assessment");
      const policy = received.find((event) => event.step === "policy");
      if (visual?.step === "visual-assessment" && policy?.step === "policy") {
        setHistory((previous) => [...previous, { at: new Date().toISOString(), followUp: followUpMode, assessment: visual.data, decision: policy.data }]);
        if (!baselineBase64) {
          setBaselineBase64(prepared.imageBase64);
          setBaselinePreview(preview);
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ocurrió un error inesperado.");
    } finally {
      setRunning(false);
    }
  }

  function beginFollowUp() {
    setFollowUpMode(true);
    setFile(null);
    setPreview(null);
    setEvents([]);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function newCase() {
    if (preview) URL.revokeObjectURL(preview);
    if (baselinePreview && baselinePreview !== preview) URL.revokeObjectURL(baselinePreview);
    setCaseId(makeCaseId()); setFile(null); setPreview(null); setBaselinePreview(null); setBaselineBase64(null);
    setFarmer(initialFarmer); setCoords(null); setEvents([]); setHistory([]); setFollowUpMode(false); setError(null);
  }

  function downloadReport() {
    if (!history.length) return;
    const lines = [
      "AGRÓNOMO AUTÓNOMO — RESUMEN PARA TÉCNICO", `Caso: ${caseId}`,
      `Generado: ${new Date().toLocaleString("es-PE")}`, "Cultivo: papa", "",
      ...history.flatMap((run, index) => [
        `EVALUACIÓN ${index + 1} — ${run.followUp ? "seguimiento" : "inicial"}`,
        `Fecha: ${new Date(run.at).toLocaleString("es-PE")}`,
        `Clasificación visual: ${run.assessment.label}`,
        `Confianza del modelo: ${Math.round(run.assessment.confidence * 100)}% (no equivale a precisión científica)`,
        `Calidad de imagen: ${Math.round(run.assessment.quality.score * 100)}%`,
        `Observado: ${run.assessment.observations.join("; ") || "sin detalle"}`,
        `Estado: ${statusLabel(run.decision.status)}`,
        `Acción: ${run.decision.actionToday.join(" | ")}`,
        `Escalamiento: ${run.decision.escalationReasons.join("; ") || "no activado"}`, "",
      ]),
      "Contexto declarado por productor:",
      `Propagación: ${farmer.spread}; extensión: ${farmer.affectedExtent}; acción previa: ${farmer.priorAction}.`,
      coords ? `GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : "GPS: no compartido",
      "", "LIMITACIÓN: triaje visual preliminar. No confirma enfermedad ni prescribe productos o dosis.",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `${caseId}-resumen-tecnico.txt`; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-50 border-b border-[var(--line-soft)] bg-[rgba(7,16,11,.9)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1450px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl border border-primary/25 bg-primary/10 text-primary"><Leaf /></div>
          <div><h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">Agrónomo Autónomo</h1>
            <p className="text-xs text-primary">Papa · posible rancha · seguimiento hasta resolver</p></div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border border-[var(--line-soft)] px-3 py-1.5 font-mono-aa text-xs text-muted-foreground sm:inline">{caseId || "Abriendo caso…"}</span>
          <button onClick={newCase} className="aa-btn-secondary inline-flex items-center gap-2 text-xs"><RefreshCw className="size-4" /> Nuevo caso</button>
          <button onClick={downloadReport} disabled={!history.length} className="aa-btn-primary inline-flex items-center gap-2 text-xs disabled:opacity-40"><Download className="size-4" /> Resumen</button>
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-[1450px] px-4 py-5 sm:px-6">
      <section className="mb-5 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <div><p className="mb-1 text-xs font-bold uppercase tracking-[.2em] text-primary">{followUpMode ? "Seguimiento del caso" : "Nueva alerta en la parcela"}</p>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-4xl">
            {followUpMode ? "¿La misma planta está mejorando?" : "Toma una foto. Te digo qué hacer hoy."}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">No confirmamos una enfermedad desde una foto. Evaluamos evidencia, explicamos la incertidumbre y te avisamos cuándo debe intervenir un técnico.</p>
        </div>
        {decision && <span className={`w-fit rounded-full border px-4 py-2 text-sm font-bold ${statusTone(decision.status)}`}>{statusLabel(decision.status)}</span>}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(340px,.7fr)]">
        <div className="space-y-5">
          <section className="panel-border panel-glow overflow-hidden rounded-2xl bg-card">
            <div className="grid sm:grid-cols-[minmax(0,1fr)_300px]">
              <div className="relative min-h-[340px] bg-[#061008]">
                {preview ? <>
                  <div className="flex min-h-[340px] items-center justify-center">
                    <div className="relative inline-block max-w-full">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preview} alt="Foto del follaje de papa para evaluar" className="block max-h-[620px] max-w-full object-contain" />
                      {running && <><div className="absolute inset-0 bg-[linear-gradient(rgba(82,213,111,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(82,213,111,.08)_1px,transparent_1px)] bg-[size:28px_28px]" /><div className="scan-beam absolute left-0 right-0 h-1 bg-primary shadow-[0_0_24px_6px_rgba(82,213,111,.5)]" /></>}
                      {assessment?.lesions.map((lesion, index) => {
                        const [top, left, bottom, right] = lesion.box;
                        return <div key={`${lesion.label}-${index}`} className="absolute border-2 border-amber-300 bg-amber-300/10 shadow-[0_0_16px_rgba(240,201,74,.35)]"
                          style={{ top: `${top / 10}%`, left: `${left / 10}%`, width: `${(right - left) / 10}%`, height: `${(bottom - top) / 10}%` }}>
                          <span className="absolute -top-6 left-[-2px] whitespace-nowrap rounded-t bg-amber-300 px-1.5 py-1 font-mono-aa text-[9px] font-bold text-[#07100b]">
                            {lesion.label} · {Math.round(lesion.confidence * 100)}%
                          </span>
                        </div>;
                      })}
                    </div>
                  </div>
                  {assessment && <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-white/10 bg-black/75 p-3 backdrop-blur">
                    <p className="text-xs text-muted-foreground">Computer vision · {assessment.lesions.length} manchas localizadas</p>
                    <p className="font-bold">{assessment.label}</p>
                    <p className="mt-1 text-xs text-primary">Confianza {Math.round(assessment.confidence * 100)}% · calidad {Math.round(assessment.quality.score * 100)}%</p>
                  </div>}
                </> : <button onClick={() => fileRef.current?.click()} className="absolute inset-0 grid w-full place-items-center p-8 text-center">
                  <div><div className="mx-auto mb-4 grid size-16 place-items-center rounded-full border border-dashed border-primary/40 bg-primary/10 text-primary"><Camera className="size-7" /></div>
                    <p className="text-lg font-bold">{followUpMode ? "Fotografía la misma planta" : "Sube una foto de una hoja afectada"}</p>
                    <p className="mt-2 text-sm text-muted-foreground">Buena luz · lesión enfocada · JPEG, PNG o WebP</p></div>
                </button>}
                <input ref={fileRef} type="file" accept={ACCEPTED.join(",")} capture="environment" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
              </div>

              <div className="space-y-4 border-l border-[var(--line-soft)] p-4">
                <div><p className="text-xs font-bold uppercase tracking-wider text-primary">Lo que tú sabes</p><p className="mt-1 text-xs text-muted-foreground">Puedes dejar “no sé”. No te pedimos interpretar la enfermedad.</p></div>
                <SelectField label="¿Las manchas están aumentando?" value={farmer.spread} onChange={(spread) => setFarmer({ ...farmer, spread: spread as FarmerContext["spread"] })}>
                  <option value="no_sabe">No sé</option><option value="igual">Se ven igual</option><option value="aumentando">Sí, están aumentando</option>
                </SelectField>
                <SelectField label="¿Cuánto cultivo está afectado?" value={farmer.affectedExtent} onChange={(affectedExtent) => setFarmer({ ...farmer, affectedExtent: affectedExtent as FarmerContext["affectedExtent"] })}>
                  <option value="no_sabe">No sé</option><option value="una_planta">Una planta</option><option value="varias_plantas">Varias plantas</option><option value="gran_parte">Gran parte de la parcela</option>
                </SelectField>
                <SelectField label="¿Ya hiciste algo?" value={farmer.priorAction} onChange={(priorAction) => setFarmer({ ...farmer, priorAction: priorAction as FarmerContext["priorAction"] })}>
                  <option value="no_sabe">No sé / prefiero decir luego</option><option value="ninguna">Todavía no</option><option value="ya_actuo">Sí, ya hice una acción</option>
                </SelectField>
                <button onClick={locate} disabled={locating} className="aa-btn-secondary flex w-full items-center justify-center gap-2 text-xs">
                  <MapPin className="size-4" /> {locating ? "Buscando GPS…" : coords ? "GPS añadido" : "Añadir GPS (opcional)"}
                </button>
                <button onClick={() => fileRef.current?.click()} className="aa-btn-secondary flex w-full items-center justify-center gap-2 text-xs"><Upload className="size-4" /> {preview ? "Cambiar foto" : "Elegir foto"}</button>
                <button onClick={analyze} disabled={!file || running} className="aa-btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-40">
                  <Sprout className="size-4" /> {running ? "Evaluando…" : followUpMode ? "Comparar seguimiento" : "Abrir y evaluar caso"}
                </button>
              </div>
            </div>
          </section>

          {analysisPlan && <section className="panel-border panel-glow rounded-2xl bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Plan creado antes del análisis</p>
                <h3 className="mt-1 font-heading text-xl font-bold">Misión del agente</h3>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{analysisPlan.goal}</p>
              </div>
              <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                {analysisPlan.mode === "seguimiento" ? "Modo seguimiento" : "Evaluación inicial"}
              </span>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {analysisPlan.steps.map((step, index) => <div key={step.id} className="aa-inner grid grid-cols-[34px_1fr] gap-3 p-3">
                <span className="grid size-8 place-items-center rounded-full bg-primary/15 font-mono-aa text-xs font-bold text-primary">{index + 1}</span>
                <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold">{step.title}</p><code className="rounded bg-black/25 px-1.5 py-0.5 text-[9px] text-primary">{step.tool}</code></div>
                  <p className="mt-1 text-xs text-muted-foreground">{step.method}</p><p className="mt-1 text-[11px] text-muted-foreground/70">Por qué: {step.reason}</p></div>
              </div>)}
            </div>
            <details className="mt-4 rounded-xl border border-[var(--line-soft)] p-3 text-xs text-muted-foreground">
              <summary className="cursor-pointer font-bold text-foreground">Datos y condiciones de parada</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2"><div><p className="font-bold text-primary">Disponible</p><ul className="mt-1 list-disc pl-4">{analysisPlan.availableInputs.map((item) => <li key={item}>{item}</li>)}</ul></div>
                <div><p className="font-bold text-amber-300">El agente se detiene si…</p><ul className="mt-1 list-disc pl-4">{analysisPlan.stopConditions.map((item) => <li key={item}>{item}</li>)}</ul></div></div>
            </details>
          </section>}

          {(error || eventError) && <div role="alert" className="flex gap-3 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm"><AlertTriangle className="size-5 shrink-0 text-red-300" />{error ?? (eventError?.step === "error" ? eventError.message : "")}</div>}

          {decision && <section className="panel-border panel-glow rounded-2xl bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-wider text-primary">Tu siguiente acción</p><h3 className="mt-1 font-heading text-2xl font-bold">{decision.headline}</h3></div>
              <span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${statusTone(decision.status)}`}>{decision.urgency.replace("_", " ")}</span>
            </div>
            <ol className="mt-5 grid gap-3">
              {decision.actionToday.map((action, index) => <li key={action} className="grid grid-cols-[34px_1fr] items-start gap-3 rounded-xl border border-[var(--line-soft)] bg-black/10 p-3">
                <span className="grid size-8 place-items-center rounded-full bg-primary/15 font-bold text-primary">{index + 1}</span><span className="pt-1 text-sm">{action}</span>
              </li>)}
            </ol>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-400/8 p-3 text-xs text-muted-foreground"><ShieldAlert className="size-4 shrink-0 text-amber-300" /><span>{decision.safetyNote}</span></div>
            {decision.escalationReasons.length > 0 && <div className="mt-4"><p className="text-xs font-bold uppercase text-red-300">Por qué se derivó</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{decision.escalationReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>}
            {decision.nextReviewHours && <button onClick={beginFollowUp} className="aa-btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 sm:w-auto">
              Registrar seguimiento en {decision.nextReviewHours} h <ChevronRight className="size-4" />
            </button>}
          </section>}
        </div>

        <aside className="space-y-5">
          <section className="panel-border rounded-2xl bg-card p-4">
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Trazabilidad</p><h3 className="font-heading text-lg font-bold">Cómo decide el agente</h3></div><FileSearch className="text-primary" /></div>
            <div className="mt-4 space-y-2">
              {STEP_ORDER.map((step, index) => {
                const done = completedSteps.has(step); const active = running && activeStep === step;
                return <div key={step} className={`grid grid-cols-[32px_1fr] gap-3 rounded-xl border p-3 ${done ? "border-primary/25 bg-primary/5" : active ? "border-amber-300/30 bg-amber-300/5" : "border-[var(--line-soft)] opacity-55"}`}>
                  <span className={`grid size-8 place-items-center rounded-full text-xs font-bold ${done ? "bg-primary text-[#061008]" : "bg-white/5"}`}>{done ? <Check className="size-4" /> : index + 1}</span>
                  <div><p className="text-sm font-bold">{STEP_LABELS[step][0]}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{STEP_LABELS[step][1]}</p></div>
                </div>;
              })}
            </div>
          </section>

          {assessment && <section className="panel-border rounded-2xl bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">Evidencia visible</p><p className="mt-1 text-xs text-muted-foreground">{assessment.lesions.length} manchas localizadas con coordenadas del modelo.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="aa-inner p-3"><p className="text-[10px] text-muted-foreground">CALIDAD</p><p className="font-heading text-2xl font-bold">{Math.round(assessment.quality.score * 100)}%</p></div>
              <div className="aa-inner p-3"><p className="text-[10px] text-muted-foreground">CONFIANZA</p><p className="font-heading text-2xl font-bold">{Math.round(assessment.confidence * 100)}%</p></div>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">{assessment.observations.map((item) => <li key={item} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{item}</li>)}</ul>
            {assessment.comparison && <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-3"><p className="text-xs text-muted-foreground">Comparación con foto inicial</p><p className="font-bold capitalize">{assessment.comparison.change.replace("_", " ")}</p></div>}
          </section>}

          <section className="panel-border rounded-2xl bg-card p-4">
            <div className="flex items-center gap-2"><ClipboardList className="size-5 text-primary" /><h3 className="font-bold">Historial del caso</h3></div>
            {history.length ? <div className="mt-3 space-y-2">{history.map((run, index) => <div key={run.at} className="aa-inner p-3">
              <div className="flex justify-between gap-2"><p className="text-sm font-bold">{index + 1}. {run.followUp ? "Seguimiento" : "Evaluación inicial"}</p><span className="text-[10px] text-muted-foreground">{new Date(run.at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}</span></div>
              <p className="mt-1 text-xs text-muted-foreground">{run.assessment.label}</p><p className="mt-1 text-xs font-bold text-primary">{statusLabel(run.decision.status)}</p>
            </div>)}</div> : <div className="mt-3 rounded-xl border border-dashed border-[var(--line-soft)] p-4 text-center text-xs text-muted-foreground"><UserRoundSearch className="mx-auto mb-2 size-5" />La primera evaluación aparecerá aquí.</div>}
          </section>

          {weatherEvent?.step === "weather" && <div className="flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-card p-3 text-xs text-muted-foreground"><CloudSun className="size-5 text-sky-300" />{weatherEvent.data.available ? "Pronóstico de 7 días consultado como contexto auxiliar." : "Clima no consultado o no disponible; no se inventó el dato."}</div>}
        </aside>
      </div>
    </main>
    <footer className="mx-auto flex max-w-[1450px] flex-col gap-1 px-6 pb-6 pt-2 text-xs text-muted-foreground sm:flex-row sm:justify-between">
      <span>Triaje visual preliminar · no reemplaza a un ingeniero agrónomo.</span><span>Solo papa · posible rancha · v1</span>
    </footer>
  </div>;
}
