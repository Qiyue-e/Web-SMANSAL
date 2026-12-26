/** Meneruskan statistik kunjungan ke PostHog tanpa cookie dan tanpa alamat IP pengunjung. Hanya jalur pengiriman statistik yang dilayani. */
const JALUR = new Set(["e", "i/v0/e", "batch"]);
export async function POST(req: Request, { params }: { params: Promise<{ jalur: string[] }> }) {
  const jalur = (await params).jalur.join("/");
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !JALUR.has(jalur)) return new Response(null, { status: 404 });
  const isi = await req.arrayBuffer();
  if (isi.byteLength > 100_000) return new Response(null, { status: 413 });
  const r = await fetch(`https://us.i.posthog.com/${jalur}/${new URL(req.url).search}`, { method: "POST", body: isi, headers: { "Content-Type": req.headers.get("content-type") ?? "application/json" }, signal: AbortSignal.timeout(5000) }).catch(() => null);
  return new Response(null, { status: r?.ok ? 200 : 502 });
}
