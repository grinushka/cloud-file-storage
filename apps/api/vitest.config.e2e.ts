import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

const exampleEnv = parseEnv(
  readFileSync(new URL("../../.env.example", import.meta.url), "utf8"),
) as Record<string, string>;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: "./",
    include: ["**/*.e2e-spec.ts"],
    env: { ...exampleEnv, NODE_ENV: "test" },
    globalSetup: ["./test/support/global-setup.ts"],
    setupFiles: ["./test/support/setup-env.ts"],
    fileParallelism: false,
  },
});
