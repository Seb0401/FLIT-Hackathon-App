"use client";

import { useRef, useState } from "react";
import { Leaf, MapPin, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MissionControl } from "@/components/MissionControl";
import { ScanOverlay } from "@/components/ScanOverlay";
import { ActionPlan } from "@/components/ActionPlan";
import type { AgentStepEvent } from "@/lib/agent/playbook";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Home() {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [plantingDate, setPlantingDate] = useState("");
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<AgentStepEvent[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const diagnosingEvent = events.find((e) => e.step === "diagnosing" && e.status === "done");
  const notDiagnosableEvent = events.find((e) => e.step === "diagnosing" && e.status === "not-diagnosable");
  const marketPriceEvent = events.find((e) => e.step === "market-price");
  const planEvent = events.find((e) => e.step === "plan");
  const errorEvent = events.find((e) => e.step === "error");

  function handleFileChange(file: File | null) {
    setImageFile(file);
    setImageUrl(file ? URL.createObjectURL(file) : null);
  }

  function captureLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((position) => {
      setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    });
  }

  async function runAgent() {
    if (!imageFile || !coords || !plantingDate) return;

    setRunning(true);
    setEvents([]);

    const imageBase64 = await fileToBase64(imageFile);

    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageBase64,
        mediaType: imageFile.type,
        latitude: coords.latitude,
        longitude: coords.longitude,
        plantingDate,
      }),
    });

    if (!response.body) {
      setRunning(false);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const event = JSON.parse(line.slice(5).trim()) as AgentStepEvent;
        setEvents((prev) => [...prev, event]);
      }
    }

    setRunning(false);
  }

  const canRun = imageFile !== null && coords !== null && plantingDate !== "" && !running;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6">
      <header className="flex items-center gap-2">
        <Leaf className="size-6 text-primary" />
        <h1 className="text-xl font-semibold">Agrónomo Autónomo</h1>
      </header>

      <div className="grid flex-1 grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>1. Foto + ubicación</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {imageUrl ? (
                <ScanOverlay
                  imageUrl={imageUrl}
                  scanning={running && !diagnosingEvent && !notDiagnosableEvent}
                  diseaseName={
                    diagnosingEvent && diagnosingEvent.step === "diagnosing"
                      ? diagnosingEvent.data.diseaseName
                      : null
                  }
                  confidence={
                    diagnosingEvent && diagnosingEvent.step === "diagnosing"
                      ? diagnosingEvent.data.confidence
                      : null
                  }
                />
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-video w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:bg-accent/50"
                >
                  <Upload className="size-4" />
                  Subir foto de la hoja
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />

              <Button variant="outline" onClick={captureLocation} className="justify-start gap-2">
                <MapPin className="size-4" />
                {coords
                  ? `GPS: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
                  : "Capturar ubicación GPS"}
              </Button>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="planting-date" className="text-sm text-muted-foreground">
                  Fecha de siembra
                </label>
                <input
                  id="planting-date"
                  type="date"
                  value={plantingDate}
                  onChange={(e) => setPlantingDate(e.target.value)}
                  className="rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                />
              </div>

              <Button onClick={runAgent} disabled={!canRun}>
                {running ? "Diagnosticando…" : "Diagnosticar"}
              </Button>
            </CardContent>
          </Card>

          {notDiagnosableEvent && notDiagnosableEvent.step === "diagnosing" && (
            <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              No se pudo diagnosticar esta foto: {notDiagnosableEvent.data.reasonIfNotDiagnosable}. Por favor,
              toma otra foto con mejor luz y enfoque.
            </div>
          )}

          {errorEvent && errorEvent.step === "error" && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
              {errorEvent.message}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>2. Mission control</CardTitle>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  El agente mostrará aquí cada paso: escaneo, diagnóstico, clima, etapa del cultivo, precio y
                  plan de acción.
                </p>
              ) : (
                <MissionControl events={events} />
              )}
            </CardContent>
          </Card>

          {planEvent && planEvent.step === "plan" && marketPriceEvent && marketPriceEvent.step === "market-price" && (
            <ActionPlan plan={planEvent.data} marketPrice={marketPriceEvent.data} />
          )}
        </div>
      </div>
    </main>
  );
}
