# Agrónomo Autónomo 🌱
### El agente que le salva la cosecha a un agricultor con una sola foto.

> Proyecto para la **I FLIT Hackathon 2026 — Macrorregión Sur** (Arequipa, 18 de julio 2026). Track Libre · Categoría Agtech + AI.

---

## El problema

En los Andes del sur, la papa es cultivo base — y una sola enfermedad, la **rancha** (*Phytophthora infestans*), destruye en promedio **15% del área sembrada cada año**. En 2010, **Paucartambo, Cusco** —una de las seis regiones foco de este hackathon— fue declarada en emergencia sanitaria porque la rancha arrasó el 100% de sus campos. El cambio climático lo empeora: ya causa pérdida total de cultivos entre 3,800 y 4,200 msnm, y el gasto en fungicidas sube US$ 9.7 millones más por campaña a causa del clima.

Y el agricultor está solo frente a esto: **el 90% de los productores agropecuarios** vinculados a la agricultura familiar —más de 2 millones de pequeños y medianos productores— nunca ha tenido acceso a asistencia técnica especializada. Solo el 10.2% recibió alguna vez capacitación o asesoría técnica, pública o privada. No hay un agrónomo al que puedas llamar cuando ves una mancha rara en la hoja.

## La solución

Agrónomo Autónomo es un **agente autónomo** que, a partir de una foto y la ubicación GPS:

1. **Diagnostica** la enfermedad o plaga (visión por computador, con contexto anclado a enfermedades andinas reales — no alucina).
2. **Cruza el clima local** de los próximos días (humedad, temperatura) para evaluar el riesgo de propagación.
3. **Cruza la etapa del cultivo** (siembra, tuberización, cosecha) para saber qué tan crítico es el momento.
4. **Cruza el precio de mercado** para responder no solo "qué aplicar", sino **"conviene vender ahora o esperar"**.
5. Entrega un **plan de acción accionable**: qué hacer, cuándo, y la decisión económica de fondo.

No es "una app que identifica plagas" (eso ya existe). Es un agente que **orquesta cuatro fuentes en tiempo real** para tomar una decisión agronómica y económica a la vez.

## Por qué no es "solo Plantix"

Existe **Plantix**, una app alemana con más de 10 millones de descargas que hace diagnóstico de plagas por foto para 30+ cultivos. Lo decimos nosotros primero, no esperamos a que el jurado lo pregunte:

| Plantix (y similares) | Agrónomo Autónomo |
|---|---|
| Diagnóstico + clima general | Diagnóstico + clima + **etapa del cultivo** + **precio de mercado** |
| Cultivos globales genéricos | Anclado a papa/quinua **andina** y sus enfermedades reales (rancha, alternariosis, rhizoctoniasis, verruga) |
| No integra decisión de venta | Responde **"vender ahora o esperar"**, no solo "qué fumigar" |
| Pensado para el agricultor individual | Diseñado también para el **técnico extensionista** (RNPSEA, Ley 31368) que atiende a muchos productores |
| Sin idioma nativo andino | Puede operar y explicar en español simple, con roadmap a quechua/aymara |

La cuña no es "cámara que detecta plagas" — eso está resuelto hace años. La cuña es la **orquestación multi-fuente que termina en una decisión económica**, hiperlocalizada al sur del Perú.

## Quién es el usuario real (nada de estereotipos)

La conectividad rural cambió mucho: 85.8% de hogares rurales ya tiene internet (era 41.5% en 2019) y 63% de personas en zonas rurales tiene smartphone. Pero la brecha real persiste en las zonas más altas y remotas — justo donde la rancha pega más fuerte. Por eso el diseño no asume un único tipo de usuario:

1. **Técnico extensionista** (registrado en el RNPSEA) — usuario principal B2B2C: atiende a muchos productores, el agente lo hace 10x más rápido.
2. **Intermediario digital familiar** — un hijo o familiar con smartphone que opera la app por el agricultor.
3. **Agrovet local** — como herramienta de diagnóstico neutral en el punto de venta.
4. **Agricultor directo con smartphone** — real y creciendo, pero no el único canal asumido.

## El momento "wow" (demo de ~45-60s)

Foto de una hoja con lesiones → el agente **escanea visualmente** (bounding boxes con % de confianza) → veredicto ("Rancha · 92%") → se encienden en cadena 4 "instrumentos": diagnóstico, clima 7 días, etapa del cultivo, precio de mercado → **plan de acción** con 3 pasos agronómicos + 1 decisión económica. Cronómetro visible: "esto tomó 30 segundos; a un ingeniero agrónomo le tomaría días llegar a la chacra."

## Disciplina de alcance (v1)

**Un cultivo perfecto, otros reconocidos.** Papa (variedad Canchán) + rancha como caso ancla, completo de punta a punta. Quinua y alpaca quedan reconocidas en el diseño pero no completas en la demo.

**No se entrena ningún modelo propio.** Se usa un modelo multimodal ya entrenado (Claude con visión), anclado con contexto de enfermedades andinas reales para no alucinar — no un CNN entrenado en el evento. Motivo: entrenar en 7h generaliza mal a fotos reales en vivo, es el riesgo más alto de que la demo falle frente al jurado. Si sobra tiempo, se añade un modelo pre-entrenado de terceros (Hugging Face) como "segunda opinión" — nunca como núcleo.

## Guardarraíles (para credibilidad ante el jurado)

- El diagnóstico se presenta como **probable, con % de confianza** — no como certeza absoluta. Para decisiones grandes, recomienda validación en campo.
- El precio de mercado se muestra con **fecha de snapshot visible** — no se hace pasar por tiempo real si no lo es.
- Si la foto no es clara, el agente **pide otra foto** en vez de adivinar.
- No reemplaza a un ingeniero agrónomo certificado; es un primer filtro para quien hoy no tiene ninguno.

## Tech stack

- **Frontend:** Next.js (App Router) + Tailwind + shadcn/ui
- **Agente:** orquestación server-side con la API de Anthropic (Claude, con visión) usando tool-use
- **Clima:** API pública Open-Meteo por coordenadas GPS (gratuita, sin key, dato verificable en vivo)
- **Etapa de cultivo:** tabla estática de etapas fenológicas por variedad (papa Canchán) — no depende de API externa
- **Precio de mercado:** snapshot de precios (referencia SIEA/MIDAGRI) cargado como dataset local, con fecha visible
- **UI de agente:** streaming de pasos ("mission control") vía SSE, mismo patrón que Defensor
- **Deploy:** Vercel

## Cómo correr

```bash
npm install
cp .env.example .env.local   # añadir ANTHROPIC_API_KEY
npm run dev
# abrir http://localhost:3000
```

## Equipo

FLIT Hackathon 2026 — equipo full-stack. Ver [`agronomo-CLAUDE.md`](./agronomo-CLAUDE.md) para el plan de construcción hora por hora, decisiones de arquitectura y convenciones.

---

*Este proyecto no reemplaza el criterio de un ingeniero agrónomo. Es una herramienta de primer filtro y orientación para productores y técnicos que hoy no tienen acceso a asistencia especializada.*
