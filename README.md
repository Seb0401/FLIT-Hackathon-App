# Agrónomo Autónomo

Agente móvil de triaje y seguimiento para **papa ante una posible rancha o tizón tardío**. Una foto
abre un caso; la aplicación evalúa la calidad de la evidencia, hace un diagnóstico diferencial
visual limitado, indica qué hacer hoy y vuelve a comparar fotos hasta controlar o derivar el caso.

> No confirma enfermedades ni prescribe productos o dosis. Es un primer filtro y no reemplaza la
> inspección de un ingeniero agrónomo.

## Flujo funcional

1. El productor sube una foto y responde solo tres datos observables: propagación, extensión y si ya
   hizo alguna acción. GPS es opcional.
2. El agente publica primero su plan: misión, datos, herramientas, razones y condiciones de parada.
3. Gemini evalúa calidad, localiza las manchas con cajas reales y clasifica exclusivamente entre rancha compatible, alternariosis
   compatible, hoja sana, problema diferente o evidencia incierta.
4. Las cajas normalizadas del modelo se dibujan sobre la foto como overlay de computer vision.
5. Una política determinista aplica umbrales explícitos de calidad y confianza.
6. El caso recibe estado, acción para hoy, próxima revisión o criterio de escalamiento.
7. En seguimiento, el modelo recibe la foto inicial y la nueva para comparar la misma planta.
8. Se descarga un resumen secundario para compartir con un técnico.

La conversación no es el producto: el expediente, su estado, la siguiente acción y su historial son
la interfaz principal.

## Arquitectura

- Next.js 16 App Router y TypeScript estricto.
- Route Handler SSE en `app/api/agent/route.ts`.
- Visión estructurada con Gemini en `lib/agent/vision-v2.ts`.
- Política auditable y no generativa en `lib/agent/case-policy.ts`.
- Open-Meteo opcional como contexto auxiliar; nunca activa solo una decisión crítica.
- Estado del caso en memoria durante la sesión, adecuado para la demo de hackathon.

El plan de implementación está en [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) y las
limitaciones científicas en [docs/SCIENTIFIC_SCOPE.md](docs/SCIENTIFIC_SCOPE.md).

## Ejecutar

```bash
npm install
cp .env.example .env.local
# Configura GEMINI_API_KEY
npm run dev
```

Abrir <http://localhost:3000> desde escritorio o móvil.

## Verificar

```bash
npm run test:policy
npm run lint
npx tsc --noEmit
npm run build
```

## Alcance científico v1

Cultivo: papa. Sospecha principal: *Phytophthora infestans*. Diferencial mínimo: alternariosis,
hoja sana, foto no evaluable y otro problema que requiere inspección. No se afirma identificar
problemas de tubérculo, raíz, suelo o laboratorio.

El repositorio original no incluía el corpus o PDF científico descrito en el brief. Por eso las
reglas críticas de esta versión son guardarraíles de seguridad del producto y no recomendaciones
agronómicas específicas. Antes de un piloto se requiere corpus A/B versionado y validación de un
profesional.
