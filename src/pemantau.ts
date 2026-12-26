import type { ErrorEvent } from "@sentry/nextjs";
/** Aturan bersama untuk Sentry di server dan browser. Bawaan SDK mengirim isi permintaan, cookie, dan data pengguna, jadi semuanya dimatikan:
 *  yang boleh keluar hanya jenis error, letaknya di kode, dan pola halamannya. */
export const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
export const JALUR_PEMANTAU = "/pantau-galat";
/** Alamat tanpa id, token, tanggal, dan isi pencarian. Tautan atur ulang kata sandi dan kode verifikasi surat adalah rahasia. */
export const polaJalur = (jalur: string) => jalur.replace(/[?#].*$/, "").replace(/^(\/(?:reset-kata-sandi|verifikasi))\/.*/, "$1/:kode").replace(/^(\/api\/(?:.*\/)?(?:reset|verifikasi)[^/]*)\/.*/, "$1/:kode").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ":id").replace(/\d{4}-\d\d-\d\d/g, ":tanggal").replace(/\/\d+(?=\/|$)/g, "/:angka");
const samarkan = (s: string) => s.replace(/https?:\/\/[^\s"')]+/g, (u) => { try { const x = new URL(u); return x.origin + polaJalur(x.pathname); } catch { return ":alamat"; } }).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ":id").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ":email").replace(/\d{5,}/g, ":angka").slice(0, 300);
export function saring(e: ErrorEvent, server: boolean): ErrorEvent {
  const url = e.request?.url;
  return {
    type: undefined, event_id: e.event_id, timestamp: e.timestamp, platform: e.platform, level: e.level, environment: e.environment, release: e.release, sdk: e.sdk, debug_meta: e.debug_meta, tags: e.tags,
    transaction: e.transaction && polaJalur(e.transaction), ...(url ? { request: { url: samarkan(url) } } : {}),
    contexts: { ...(e.contexts?.browser ? { browser: e.contexts.browser } : {}), ...(e.contexts?.os ? { os: e.contexts.os } : {}), ...(e.contexts?.runtime ? { runtime: e.contexts.runtime } : {}) },
    // Pesan error dari database bisa memuat isi data murid, jadi di server pesannya tidak dikirim.
    exception: { values: e.exception?.values?.map((x) => ({ type: x.type, value: server ? "Lihat catatan server" : samarkan(x.value ?? ""), mechanism: x.mechanism, stacktrace: x.stacktrace && { ...x.stacktrace, frames: x.stacktrace.frames?.map(({ vars: _, ...f }) => ({ ...f, ...(f.filename ? { filename: samarkan(f.filename) } : {}), ...(f.abs_path ? { abs_path: samarkan(f.abs_path) } : {}) })) } })) },
  };
}
export const PENGATURAN = {
  dsn: DSN, enabled: !!DSN, environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV, tracesSampleRate: 0, maxBreadcrumbs: 0,
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] as never[], urlQueryParams: false, genAI: { inputs: false, outputs: false }, databaseQueryData: false, stackFrameVariables: false },
};
