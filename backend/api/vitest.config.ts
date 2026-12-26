import { defineConfig } from "vitest/config";

// Each test boots its own Postgres, which is slow on a busy laptop.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 30_000 } });
