import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // project pages serve from /sudoku/, so reference assets relatively
  base: "./",
  test: {
    coverage: {
      enabled: true,
      provider: "v8",
      include: ["src/solver/**"],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
