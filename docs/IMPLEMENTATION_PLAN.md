# Agrónomo Autónomo — plan de implementación v1

## Resultado de la inspección

El repositorio ya contenía una interfaz Next.js, una ruta SSE, visión con Gemini, clima con
Open-Meteo, calendario fenológico y un snapshot de mercado. El flujo existente terminaba en una
recomendación económica y no conservaba un caso ni permitía comparar seguimientos.

No se encontraron `docs/plagas_papa_peru.md`, el PDF de razonamiento, papers, datasets de imágenes
ni fixtures científicos. Por ello la v1 no prescribe productos, dosis o calendarios de aplicación.
El contexto meteorológico es informativo y no activa por sí solo una decisión crítica.

## Alcance definitivo

- Un cultivo: papa.
- Una sospecha principal: rancha o tizón tardío (*Phytophthora infestans*).
- Diferencial visual mínimo: alternariosis, hoja sana, otra afección y foto no evaluable.
- Caso en memoria durante la sesión: apertura, análisis inicial, acción de hoy, seguimiento y
  escalamiento o control.
- En seguimiento se envían al modelo la foto inicial y la nueva.
- Política determinista separada del modelo generativo.
- Resumen técnico descargable para un profesional.

## Arquitectura y política

1. El navegador comprime la foto y abre un identificador de caso.
2. Antes de ejecutar herramientas, el agente emite por SSE un plan completo con objetivo, entradas, pasos, herramientas, razones y condiciones de parada.
3. `/api/agent` valida tamaño, tipo y contexto, y transmite los eventos SSE.
4. Gemini localiza hasta ocho manchas con cajas `[ymin, xmin, ymax, xmax]` normalizadas de 0 a 1000 y devuelve JSON estructurado sobre calidad, clasificación visual, confianza, limitaciones
   y, si corresponde, comparación con la foto inicial.
5. La interfaz dibuja esas cajas sobre la imagen real; no usa posiciones decorativas.
6. Open-Meteo se consulta solo si hay GPS. Un fallo no bloquea el caso.
7. `case-policy.ts` aplica umbrales explícitos y produce estado, urgencia, acción de hoy,
   evidencia faltante, revisión y motivos de escalamiento.
8. La UI conserva la historia del caso durante la sesión y permite registrar un seguimiento.

Umbrales de producto (no métricas de precisión clínica): calidad mínima 0.55, confianza media
0.60 y alta 0.80. Sirven para abstenerse y escalar, no para afirmar exactitud científica.

## Verificación prevista

- TypeScript estricto.
- ESLint.
- Build de producción.
- Pruebas deterministas de la política: foto no evaluable, sospecha alta, propagación rápida,
  problema diferente y comparación de seguimiento.


