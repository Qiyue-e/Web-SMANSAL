import { DSN } from "@/pemantau";
/** Meneruskan laporan error browser ke Sentry tanpa cookie dan tanpa alamat IP pengunjung. Hanya untuk proyek Sentry milik website ini. */
export async function POST(req: Request) {
  if (!DSN) return new Response(null, { status: 404 });
  const isi = await req.text(), d = new URL(DSN);
  if (isi.length > 200_000) return new Response(null, { status: 413 });
  let tujuan = ""; try { tujuan = JSON.parse(isi.split("\n", 1)[0]).dsn; } catch { /* bukan laporan Sentry */ }
  if (tujuan !== DSN) return new Response(null, { status: 400 });
  const r = await fetch(`https://${d.host}/api${d.pathname}/envelope/`, { method: "POST", body: isi, headers: { "Content-Type": "application/x-sentry-envelope" }, signal: AbortSignal.timeout(5000) }).catch(() => null);
  return new Response(null, { status: r?.ok ? 200 : 502 });
}
