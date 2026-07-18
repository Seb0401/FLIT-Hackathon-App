export const POTATO_VISUAL_SCOPE = [
  { id: "rancha_compatible", label: "Compatible con posible rancha / tizón tardío", visualCue: "lesiones irregulares de apariencia húmeda y pardo oscuras; posible borde pálido o crecimiento claro en el reverso" },
  { id: "alternariosis_compatible", label: "Compatible con alternariosis / tizón temprano", visualCue: "manchas secas delimitadas con anillos concéntricos visibles" },
  { id: "sana", label: "Hoja sin lesión compatible visible", visualCue: "tejido visualmente uniforme sin lesión clara" },
  { id: "otro_problema", label: "Posible problema diferente", visualCue: "daño visible que no encaja con las dos categorías anteriores" },
  { id: "incierto", label: "Evidencia incierta", visualCue: "se ve una lesión, pero faltan rasgos para diferenciarla" },
] as const;

export function buildPotatoVisualScopePrompt(): string {
  return POTATO_VISUAL_SCOPE.map((item) => `- ${item.id}: ${item.label}. Pista visual: ${item.visualCue}.`).join("\n");
}
