import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Runtime de ONNX Runtime Web auto-alojado (archivos de terceros, no se editan).
    "public/onnx-wasm/**",
    // Pipeline de fine-tuning en Python (entorno virtual y datos, no es código de la app).
    "ml/**",
  ]),
]);

export default eslintConfig;
