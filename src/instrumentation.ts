import type { Instrumentation } from "next";
import { PENGATURAN, saring } from "./pemantau";

export async function register() {
  // Di Vercel alamat website diketahui dari proyeknya. Setelah domain sekolah dipasang di sana, nilainya ikut berubah.
  if (!process.env.APP_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) process.env.APP_URL = `https://${process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL}`;
  if (process.env.NEXT_RUNTIME === "nodejs" && PENGATURAN.enabled) (await import("@sentry/nextjs")).init({ ...PENGATURAN, beforeSend: (e) => saring(e, true) });
}
/** Error saat membuat halaman. Error API dicatat di fitur/inti/rute.ts. */
export const onRequestError: Instrumentation.onRequestError = async (e, req, ktx) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { catatGalat } = await import("./fitur/inti/kejadian");
  await catatGalat(`${req.method} ${ktx.routePath}`, e);
};
