import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // The database tests each reset the schema, so they cannot share one
    // database concurrently. Files run one at a time; tests inside a file
    // already run in order.
    fileParallelism: false,
  },
});
