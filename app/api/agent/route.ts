// Loop del agente + streaming SSE (CLAUDE.md §6, ADR-7).
// Convierte el async generator de playbook.ts en eventos SSE que MissionControl consume en vivo.

import { runAgentPipeline, type ActionPlanInput } from "@/lib/agent/playbook";

export const runtime = "nodejs";
export const maxDuration = 60;

function sseEncode(data: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: Request) {
  const input = (await request.json()) as ActionPlanInput;

  if (!input.imageBase64 || !input.mediaType || !input.plantingDate) {
    return new Response(JSON.stringify({ error: "Faltan campos requeridos: imageBase64, mediaType, plantingDate." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of runAgentPipeline(input)) {
          controller.enqueue(sseEncode(event));
        }
      } catch (error) {
        controller.enqueue(
          sseEncode({
            step: "error",
            message: error instanceof Error ? error.message : "Error inesperado en el agente.",
          })
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
