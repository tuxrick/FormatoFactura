import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    // Browser-like by default; server-only tests opt out with
    // `// @vitest-environment node` on their first line.
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/testing/**",
        // Type-only files: nothing to execute.
        "src/**/application/ports/**",
        // Framework shell with no logic of its own.
        "src/app/layout.tsx",
      ],
      // `npm run test:coverage` fails below these, so untested code cannot land.
      thresholds: {
        statements: 90,
        branches: 85,
        functions: 90,
        lines: 90,
      },
    },
  },
});
