import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";
import { alamatMigrasi } from "./src/fitur/inti/koneksi";

if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: alamatMigrasi() || "postgresql://localhost:5432/kosong" },
});
