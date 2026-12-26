import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

process.loadEnvFile(".env");
const uji = new URL(process.env.DATABASE_URL!);
uji.pathname += "_test";
export default defineConfig({
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  test: { include: ["tests/**/*.test.ts"], globalSetup: "tests/siapkan.ts", setupFiles: ["tests/salin-database.ts"], testTimeout: 30_000, hookTimeout: 60_000, env: { DATABASE_URL: uji.href, DIREKTORI_FILE: ".data/berkas-uji", SMTP_URL: "" } },
});
