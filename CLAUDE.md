# CLAUDE.md — Guía de construcción de Agrónomo Autónomo

> Este archivo guía a Claude Code (y al equipo) durante la hackathon. Léelo antes de escribir código. Prioridad #1: un **camino feliz que nunca falle en vivo** — el 40% de "producto funcional" y la evaluación de mentores en el Bloque 2 dependen de esto.

---

## 1. Contexto del proyecto

**Agrónomo Autónomo** es un agente que, a partir de una foto de una hoja de papa + GPS, diagnostica la enfermedad, cruza clima + etapa del cultivo + precio de mercado, y entrega un plan de acción agronómico y económico.

- **Categoría:** Agtech + AI · Track Libre.
- **Wow:** ver al agente escanear visualmente, diagnosticar, y encender en cadena 4 fuentes de datos hasta un plan de acción — en ~45 segundos.
- **No competimos en "cámara detecta plaga"** (eso ya lo hace Plantix con 10M+ descargas) — competimos en la **orquestación multi-fuente + decisión económica**, hiperlocalizada a la papa andina.

**Lo que NO somos:** un clon de Plantix. El valor es cruzar diagnóstico + clima + cultivo + mercado en una sola decisión, algo que las apps genéricas de plagas no hacen.

---

## 2. Disciplina de alcance (LEER DOS VECES)

**Un cultivo perfecto, resto reconocido.** Con ~7h de building real:

- ✅ **Happy path único y completo:** papa (variedad Canchán) + rancha como enfermedad ancla, de la foto al plan de acción.
- 🔵 **Reconocido pero no completo:** mención de otras enfermedades comunes (alternariosis, rhizoctoniasis, verruga) en el diagnóstico si aparecen, y otros cultivos (quinua) en el diseño conceptual.
- ❌ **Prohibido en v1:** entrenar cualquier modelo de visión propio, scraping de precios en vivo, login/usuarios, soporte multi-idioma real (quechua/aymara queda como roadmap mencionado, no implementado), integración con drones/IoT.

**Regla más importante de todas: NO se entrena ningún modelo de clasificación desde cero.** Se usa un modelo multimodal ya entrenado (Claude con visión) anclado con contexto textual de enfermedades andinas reales. Motivo: un modelo entrenado en horas generaliza mal a una foto real tomada en vivo frente al jurado — es el mayor riesgo de que el "camino feliz" se rompa en el peor momento. Si sobra tiempo en el Bloque 2, se puede añadir un modelo pre-entrenado de terceros (Hugging Face, ya validado) como señal secundaria de confianza — nunca como reemplazo del diagnóstico principal.

---

## 3. Decisiones de arquitectura (ADR resumidas)

**ADR-1 — Diagnóstico por modelo multimodal anclado, no por CNN entrenado.**
Se envía la imagen a Claude (visión) junto con un prompt que incluye una lista de enfermedades andinas reales y sus síntomas visuales característicos (rancha, alternariosis, rhizoctoniasis, verruga — ver §5). El modelo devuelve: enfermedad más probable, % de confianza, y síntomas observados. *Rationale: cero tiempo de entrenamiento, generaliza mejor a fotos reales, y es defendible en el Q&A ("¿cuál es tu accuracy?" no aplica de la misma forma que a un modelo propio).*

**ADR-2 — Clima vía API real (Open-Meteo), no simulado.**
Se consulta por coordenadas GPS al momento de la demo — dato verificable en vivo, gratuito, sin API key. *Rationale: mismo patrón que usamos en Defensor con la UIT — verificar en vivo en lugar de asumir de memoria da credibilidad y es fácil de implementar.*

**ADR-3 — Precio de mercado como snapshot local, no scraping en vivo.**
Se carga un dataset de precios recientes (referencia SIEA/MIDAGRI) con fecha de snapshot visible en la UI. *Rationale: no hay una API pública confiable de precios en tiempo real que se pueda integrar con seguridad en 7h; scraping en vivo es el tipo de dependencia externa que puede romper el camino feliz frente al jurado. Ser honestos con la fecha del dato protege la credibilidad.*

**ADR-4 — Etapa del cultivo como tabla estática.**
Una tabla simple de etapas fenológicas de la papa (siembra → emergencia → tuberización → cosecha) según semanas desde siembra, cargada localmente. *Rationale: no depende de ninguna API externa, cero riesgo de falla.*

**ADR-5 — Diagnóstico "probable", nunca absoluto.**
La UI muestra siempre el % de confianza y, si es bajo, sugiere tomar otra foto o validar en campo. *Rationale: guardarraíl de credibilidad — un diagnóstico presentado como 100% cierto es fácil de tumbar en el Q&A.*

**ADR-6 — Segunda opinión opcional (solo si sobra tiempo).**
Si el Bloque 2 va adelantado, integrar un modelo pre-entrenado de terceros vía Hugging Face Inference API como validación cruzada del diagnóstico. *Rationale: suma credibilidad técnica sin el riesgo de entrenar algo propio; es explícitamente lo que las bases permiten ("cualquier modelo de IA disponible").*

**ADR-7 — Agente como pipeline de pasos con streaming (mission control).**
Mismo patrón que Defensor: el backend emite eventos por paso (escaneando → diagnosticando → consultando clima → cruzando cultivo → consultando precio → generando plan) y la UI los pinta en vivo. *Rationale: el streaming ES el wow — hay que verlo "pensar" y cruzar fuentes.*

**ADR-8 — Monorepo Next.js, deploy Vercel.**
Un solo proyecto, un solo deploy. *Rationale: fiabilidad de demo por encima de arquitectura distribuida.*

---

## 4. Playbook del agente (pipeline de pasos)

0. **Recibir foto + GPS.** Validar que la imagen sea legible (si está borrosa/oscura, pedir otra — no adivinar).
1. **Diagnosticar (visión anclada).** Enviar imagen + contexto de enfermedades andinas a Claude. Obtener: enfermedad probable, % confianza, síntomas detectados.
2. **Consultar clima (Open-Meteo, por GPS).** Traer pronóstico de humedad y temperatura de los próximos 7 días.
3. **Cruzar etapa del cultivo.** A partir de la fecha de siembra (dato del usuario) + tabla estática, determinar la etapa fenológica actual.
4. **Consultar precio de mercado (snapshot local).** Traer el precio más reciente cargado, con su fecha.
5. **Sintetizar el plan de acción.** Combinar las 4 señales en: (a) qué aplicar y cuándo, (b) si el clima previsto agrava el riesgo, (c) decisión de venta (vender ahora vs. esperar) según tendencia de precio.
6. **Presentar con guardarraíles.** Mostrar % de confianza del diagnóstico y fecha del precio; si la confianza es baja, recomendar validación en campo antes de invertir en tratamiento.

**Guardarraíles del agente (system prompt):**
- Nunca afirma el diagnóstico como 100% cierto; siempre reporta confianza.
- No inventa un precio de mercado sin fecha de referencia visible.
- Ante una foto no diagnosticable, pide una nueva en vez de fabricar una respuesta.
- No sustituye la validación de un ingeniero agrónomo para decisiones de alto costo (ej. fumigación a gran escala).

---

## 5. Contexto anclado para el diagnóstico (anti-alucinación)

Enfermedades/plagas comunes de la papa andina a incluir en el prompt (fuente: guía técnica FAO/CIP sobre plagas de la papa en la zona andina):

| Nombre | Tipo | Síntoma visual característico |
|---|---|---|
| Rancha / tizón tardío | Oomiceto (*Phytophthora infestans*) | Lesiones húmedas pardo-oscuras con halo, se expanden rápido con humedad alta |
| Alternariosis | Hongo | Manchas concéntricas ("ojo de buey"), tejido necrótico |
| Rhizoctoniasis | Hongo | Lesiones en tallo/base, cancros oscuros |
| Verruga / roña | Hongo/bacteria | Protuberancias o costras superficiales en tubérculo |
| Virosis | Virus | Mosaico, moteado, deformación de hoja |

> Cargar esta tabla como parte del prompt del modelo de visión (`/lib/agent/disease-context.ts`), no depender de que el modelo "ya lo sepa" de memoria.

---

## 6. Estructura del repo

```
/app
  /page.tsx                  # UI mission control (una sola pantalla)
  /api/agent/route.ts        # loop del agente + streaming SSE
/lib
  /agent
    vision.ts                # paso 1: diagnóstico multimodal anclado
    weather.ts                # paso 2: cliente Open-Meteo
    crop-stage.ts              # paso 3: tabla estática de etapas fenológicas
    market-price.ts            # paso 4: snapshot de precios con fecha
    playbook.ts                # orquestación de los 6 pasos
  /data
    disease-context.ts         # tabla de enfermedades andinas (anti-alucinación)
    crop-calendar.ts           # etapas fenológicas por variedad
    market-snapshot.json       # precios de referencia + fecha
/components
  MissionControl.tsx           # log de pasos con streaming
  ScanOverlay.tsx               # bounding boxes + % confianza sobre la imagen
  ActionPlan.tsx                 # plan de acción final (agronómico + económico)
```

---

## 7. Convenciones

- TypeScript estricto. Componentes funcionales + hooks.
- Tailwind + shadcn/ui. UI minimalista: una pantalla, un foco (ver el HTML de la demo — estación de campo oscura/botánica — como referencia visual).
- Sin `localStorage` ni persistencia. Estado en memoria (React state).
- Todo el razonamiento del agente se **muestra** en la UI (transparencia = wow).
- Manejo de errores: si el clima o el precio fallan, degradar con gracia (mostrar "dato no disponible", nunca inventar). El diagnóstico y el plan deben poder mostrarse aun si una fuente falla.

---

## 8. Cronograma — adaptado al schedule REAL del evento

> Building real ≈ **7 horas** (9:00–12:30 y 1:30–5:00). Code freeze 5:00–5:30. **Los mentores puntúan en el Bloque 2 → mostrarles el happy path funcionando temprano.**

### 🟠 Bloque #1 — Definición del problema + arranque (9:00 – 12:30)

- **9:00–9:30 · Alinear y cerrar alcance.** Confirmar: papa + rancha como happy path único. Asignar roles. Repo + deploy skeleton en Vercel.
- **9:30–10:30 · Esqueleto.** Next.js + Tailwind + shadcn. Layout de una pantalla: zona de foto + "mission control" (estática) + espacio para el plan de acción (vacío).
- **10:30–11:30 · Diagnóstico por visión anclada.** Cargar `disease-context.ts`. Escribir `vision.ts`: llamada a Claude con imagen + contexto, parseo de enfermedad + confianza. Meta: subir una foto de prueba y obtener un diagnóstico con % de confianza.
- **11:30–12:30 · Clima + etapa del cultivo.** Integrar Open-Meteo por GPS (`weather.ts`). Construir tabla estática de etapas (`crop-calendar.ts`). Meta del bloque: *ver diagnóstico + clima + etapa mostrados juntos en pantalla.*

### 🍽️ Almuerzo (12:30 – 1:30)
Comer, pero dejar el happy path corriendo. Alguien puede seguir afinando el prompt del diagnóstico sin quemarse.

### 🟠 Bloque #2 — Building intensivo + selección de finalistas (1:30 – 5:00)
**⚠️ Los mentores aplican rúbrica activa y el jurado sponsor hace visitas. Enséñenles el demo funcionando apenas lo tengan.**

- **1:30–2:15 · Precio de mercado + snapshot.** Cargar `market-snapshot.json` con precios de referencia y fecha visible. Cablear al playbook.
- **2:15–3:15 · Síntesis del plan de acción.** `playbook.ts` combina las 4 señales en un plan claro (agronómico + decisión de venta). **← este es el corazón del wow, priorizarlo.**
- **3:15–4:00 · Mission control + overlay de escaneo.** Pulir la animación de bounding boxes sobre la imagen y el streaming de pasos. Que se vea "pensar" y cruzar fuentes.
- **4:00–4:30 · Guardarraíles + segunda opinión (si alcanza el tiempo).** Confianza baja → pedir otra foto. Si sobra tiempo, añadir modelo pre-entrenado de Hugging Face como segunda señal (ADR-6).
- **4:30–5:00 · Ensayo end-to-end + blindaje.** Foto semilla de la demo (rancha real, buena calidad). Correr el flujo 5+ veces. **Invitar mentores a ver.** Confirmar que el flujo no pueda fallar en vivo aunque el wifi esté lento (fallback si Open-Meteo no responde).

### 🔒 Code Freeze + prep de presentadores (5:00 – 5:30)
Congelar código, deploy final, subir repo antes del cutoff 5:30. Ensayar el pitch con mentores de pitch. Preparar plan B: video de respaldo del demo.

### 🎤 Pitch final (después de 5:30)
Demo en vivo (3 min) + Q&A (5 min). Estructura: 10s problema humano (Paucartambo, Cusco, 100% de pérdida) → 40s correr el demo en silencio → 10s cierre (impacto + por qué no es "solo Plantix").

---

## 9. Roles sugeridos (equipo full-stack 3–5)

- **Agente/Lead:** `playbook.ts`, prompt de diagnóstico, orquestación, streaming.
- **Frontend:** mission control, overlay de escaneo, animaciones, plan de acción.
- **Datos/Integraciones:** Open-Meteo, tabla de etapas, snapshot de precios, contexto de enfermedades.
- **Producto/Pitch:** guion, foto semilla de la demo, prueba del happy path, atiende a mentores en el Bloque 2, pitchea.
- **(5º) Floater/QA:** apaga incendios + ensayo + plan B (video de respaldo).

## 10. Reglas de oro

1. El **happy path** (papa + rancha) funciona antes que cualquier feature extra.
2. **No se entrena ningún modelo propio** — el diagnóstico es siempre por modelo multimodal anclado a contexto real.
3. Todo lo que el agente decide se **muestra** en pantalla (transparencia = wow).
4. Confianza baja → pedir otra foto, nunca inventar.
5. Mentores en el Bloque 2 = jurado. Enseñarles temprano y seguido.
6. Ante la duda, **cortar alcance**, no agregar.
7. Tener **foto semilla de calidad** y **video de respaldo** antes de las 5:30.
