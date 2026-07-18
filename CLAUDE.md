# CLAUDE.md — guía vigente de Agrónomo Autónomo

> Este documento reemplaza el plan inicial orientado a mercado y venta. La fuente operativa completa
> está en `docs/IMPLEMENTATION_PLAN.md` y el alcance científico en `docs/SCIENTIFIC_SCOPE.md`.

## Objetivo único

Gestionar un caso de **papa ante posible rancha** desde la primera foto hasta observar mejoría,
mantener vigilancia o derivar a un técnico. La conversación es secundaria; el producto es el caso,
su estado, la siguiente acción y el seguimiento.

## Alcance visual v1

- Compatible con posible rancha o tizón tardío.
- Compatible con alternariosis o tizón temprano.
- Hoja sin lesión compatible visible.
- Foto no evaluable.
- Posible problema diferente o evidencia incierta.

No afirmar diagnóstico de verruga, nematodos, roña, pudriciones internas ni problemas que exijan
tubérculo, raíz, suelo o laboratorio.

## Reglas no negociables

1. Decir “compatible con” o “posible”; nunca presentar la salida como confirmación.
2. Separar calidad de imagen, confianza del modelo y decisión del caso.
3. Calidad menor a 0.55: abstenerse y pedir evidencia nueva.
4. Confianza menor a 0.60: no cerrar clasificación; pedir otra foto.
5. Propagación creciente, gran parte de la parcela, empeoramiento visual o problema diferente:
   derivar al técnico.
6. Nunca recomendar productos, dosis o repetir una aplicación a partir de una foto.
7. Clima es contexto auxiliar y nunca activa por sí solo una decisión crítica.
8. Si una herramienta externa falla, mostrarlo y continuar sin inventar datos.
9. En seguimiento enviar la foto inicial y la nueva; declarar cuando no son comparables.
10. Mantener español simple y una acción concreta para hoy.

Los umbrales son reglas de abstención del producto, no porcentajes de exactitud científica.

## Arquitectura

- `app/page.tsx`: expediente móvil, captura, historial, seguimiento y descarga.
- `app/api/agent/route.ts`: validación y streaming SSE.
- `lib/agent/vision-v2.ts`: evaluación multimodal estructurada.
- `lib/agent/case-policy.ts`: política determinista y auditable.
- `lib/agent/playbook.ts`: orquestación.
- `tests/case-policy.test.mjs`: rutas críticas de la política.

## Antes de entregar

```bash
npm run test:policy
npm run lint
npx tsc --noEmit
npm run build
```

No existe todavía un corpus científico A/B versionado dentro del repositorio. No introducir reglas
agronómicas específicas hasta que tengan una referencia exacta y revisión profesional.
