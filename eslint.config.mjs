import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/*
 * Architecture rules (see docs/architecture.md). Dependencies only point
 * inwards: presentation and infrastructure -> application -> domain.
 * Each layer below lists what it must NOT import.
 */
const LAYER = {
  application: ["**/application", "**/application/**"],
  infrastructure: ["**/infrastructure", "**/infrastructure/**"],
  presentation: ["**/presentation", "**/presentation/**"],
  composition: ["**/composition", "**/composition/**"],
};

const FRAMEWORKS = ["next", "next/*", "react", "react-dom", "react/*", "@vercel/*", "node:*"];

/** Other modules are reached only through `@/modules/<name>` or `@/modules/<name>/server`. */
const MODULE_INTERNALS = {
  group: ["@/modules/*/*", "!@/modules/*/server"],
  message:
    "Importa otro módulo solo por su API pública: '@/modules/<nombre>' o '@/modules/<nombre>/server'.",
};

const restrict = (files, forbidden, message) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          ...(forbidden.length > 0 ? [{ group: forbidden, message }] : []),
          MODULE_INTERNALS,
        ],
      },
    ],
  },
});

const architectureRules = [
  restrict(
    ["src/modules/*/domain/**"],
    [
      ...LAYER.application,
      ...LAYER.infrastructure,
      ...LAYER.presentation,
      ...LAYER.composition,
      ...FRAMEWORKS,
      "@/app/**",
    ],
    "El dominio es TypeScript puro: no depende de otras capas ni de frameworks.",
  ),
  restrict(
    ["src/modules/*/application/**"],
    [
      ...LAYER.infrastructure,
      ...LAYER.presentation,
      ...LAYER.composition,
      ...FRAMEWORKS,
      "@/app/**",
    ],
    "La aplicación solo depende del dominio y de sus propios puertos.",
  ),
  restrict(
    ["src/modules/*/infrastructure/**"],
    [...LAYER.presentation, ...LAYER.composition, "@/app/**"],
    "La infraestructura implementa puertos: no conoce la presentación.",
  ),
  restrict(
    ["src/modules/*/presentation/**"],
    [...LAYER.infrastructure, ...LAYER.composition, "@/app/**"],
    "La presentación recibe sus dependencias por props: no importa infraestructura.",
  ),
  restrict(
    ["src/modules/*/composition/**", "src/modules/*/*.ts", "src/modules/*/*.tsx"],
    ["@/app/**"],
    "Los módulos no dependen de las rutas de la aplicación.",
  ),
  restrict(["src/app/**"], [], ""),
  restrict(
    ["src/shared/**"],
    ["@/modules", "@/modules/**", "@/app/**"],
    "El código compartido no depende de módulos ni de rutas.",
  ),
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...architectureRules,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
  ]),
]);

export default eslintConfig;
