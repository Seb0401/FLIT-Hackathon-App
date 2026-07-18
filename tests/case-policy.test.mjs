import assert from "node:assert/strict";
import test from "node:test";
import { decideCase } from "../lib/agent/case-policy.ts";

const weather = { available: false, days: [], blightRiskNote: null };
const farmer = { spread: "no_sabe", affectedExtent: "no_sabe", priorAction: "ninguna" };

function assessment(overrides = {}) {
  return {
    diagnosable: true,
    quality: { score: 0.9, issues: [], guidance: [] },
    classification: "rancha_compatible",
    label: "Compatible con posible rancha",
    confidence: 0.86,
    observations: ["Lesión irregular visible"],
    limitations: [],
    comparison: null,
    ...overrides,
  };
}

test("se abstiene cuando la foto no es evaluable", () => {
  const result = decideCase({
    assessment: assessment({ diagnosable: false, quality: { score: 0.3, issues: ["borrosa"], guidance: ["mejor enfoque"] } }),
    farmer, weather, isFollowUp: false,
  });
  assert.equal(result.status, "necesita_evidencia");
  assert.equal(result.nextReviewHours, null);
});

test("una sospecha compatible produce acción y revisión, no una prescripción", () => {
  const result = decideCase({ assessment: assessment(), farmer, weather, isFollowUp: false });
  assert.equal(result.status, "accion_hoy");
  assert.equal(result.nextReviewHours, 48);
  assert.equal(result.actionToday.some((item) => /dosis|fungicida|mancozeb|cobre/i.test(item)), false);
});

test("propagación declarada escala el caso", () => {
  const result = decideCase({ assessment: assessment(), farmer: { ...farmer, spread: "aumentando" }, weather, isFollowUp: false });
  assert.equal(result.status, "escalado");
  assert.match(result.escalationReasons.join(" "), /aumentando/i);
});

test("un problema diferente queda fuera de alcance", () => {
  const result = decideCase({ assessment: assessment({ classification: "otro_problema" }), farmer, weather, isFollowUp: false });
  assert.equal(result.status, "escalado");
});

test("un seguimiento que empeora se deriva", () => {
  const result = decideCase({
    assessment: assessment({ comparison: { change: "empeorando", evidence: ["mayor extensión"] } }),
    farmer, weather, isFollowUp: true,
  });
  assert.equal(result.status, "escalado");
  assert.match(result.escalationReasons.join(" "), /empeoramiento/i);
});

test("la segunda opinión que difiere queda en el razonamiento, nunca cambia el estado", () => {
  const withoutSecondary = decideCase({ assessment: assessment(), farmer, weather, isFollowUp: false });
  const withDifferingSecondary = decideCase({
    assessment: assessment(), farmer, weather, isFollowUp: false,
    secondaryOpinion: {
      available: true, modelId: "test/model", label: "Potato with Early Blight", score: 0.7,
      mappedClassification: "alternariosis_compatible", inScope: true, agreement: "difiere",
      note: "contraste",
    },
  });
  assert.equal(withDifferingSecondary.status, withoutSecondary.status);
  assert.match(withDifferingSecondary.rationale.join(" "), /modelo externo de contraste sugiere una clasificación distinta/i);
});

test("una segunda opinión no disponible no aparece en el razonamiento", () => {
  const result = decideCase({
    assessment: assessment(), farmer, weather, isFollowUp: false,
    secondaryOpinion: { available: false, modelId: "test/model", label: null, score: null, mappedClassification: null, inScope: false, agreement: null, note: "no configurada" },
  });
  assert.equal(result.rationale.some((line) => /modelo externo/i.test(line)), false);
});
