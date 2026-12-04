import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: {
      // Hay ~240 usos heredados de `any`. Se reportan como aviso para que el
      // lint pueda correr en CI; el código nuevo debe tiparse.
      "@typescript-eslint/no-explicit-any": "warn",
      // Regla nueva del compilador de React. Los casos existentes (resetear
      // estado al cambiar props, cargar borradores) se migran poco a poco.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    // Scripts de operación en CommonJS que se ejecutan con node directamente.
    files: ["scripts/**/*.cjs", "scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Artefactos generados de Tauri.
    "src-tauri/target/**",
    "src-tauri/gen/**",
    // App móvil nativa (React Native): tiene su propio lint y tsconfig.
    "apps/**",
  ]),
]);

export default eslintConfig;
