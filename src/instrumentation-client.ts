import { DSN } from "./pemantau";
/** Pemantau error dan statistik dimuat setelah halaman tampil supaya tidak memperlambatnya. Tanpa kuncinya (pengembangan), tidak ada yang dimuat. */
const mulai = () => { if (DSN) void import("./pemantau-browser"); if (process.env.NEXT_PUBLIC_POSTHOG_KEY) void import("./statistik").then((s) => s.mulai()); };
if (document.readyState === "complete") mulai(); else addEventListener("load", mulai, { once: true });
export function onRouterTransitionStart(url: string) { if (process.env.NEXT_PUBLIC_POSTHOG_KEY) void import("./statistik").then((s) => s.halaman(new URL(url, location.href).pathname)); }
