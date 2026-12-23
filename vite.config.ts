import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative paths, so the build runs from any folder on any static host.
  base: "./",
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
  server: {
    host: true,
  },
});
