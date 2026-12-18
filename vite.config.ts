import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // project pages serve from /sudoku/, so reference assets relatively
  base: "./",
});
