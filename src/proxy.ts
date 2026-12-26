import { NextResponse, type NextRequest } from "next/server";
const pengembangan = process.env.NODE_ENV !== "production", PORTAL = /^\/(murid|guru|staf|kepsek|akun|ganti-kata-sandi)(\/|$)/;
/** Hanya skrip dengan nonce permintaan ini yang boleh berjalan. Next.js memasang nonce-nya sendiri dari kepala permintaan. */
const aturan = (nonce: string) => [
  "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${pengembangan ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
  `connect-src 'self' blob: data:${process.env.SUPABASE_URL ? ` ${new URL(process.env.SUPABASE_URL).origin}` : ""}${pengembangan ? " ws:" : ""}`, "worker-src 'self' blob:", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");
/** Memasang aturan skrip, dan mengarahkan pengunjung tanpa sesi ke halaman login. Hak akses diperiksa di layout portal dan di setiap API. */
export function proxy(req: NextRequest) {
  const jalur = req.nextUrl.pathname + req.nextUrl.search;
  if (PORTAL.test(req.nextUrl.pathname) && !req.cookies.has("sesi")) { const u = new URL("/login", req.url); u.searchParams.set("lanjut", jalur); return NextResponse.redirect(u); }
  const csp = aturan(btoa(crypto.randomUUID())), kepala = new Headers(req.headers); kepala.set("x-jalur", jalur); kepala.set("Content-Security-Policy", csp);
  const r = NextResponse.next({ request: { headers: kepala } }); r.headers.set("Content-Security-Policy", csp);
  return r;
}
export const config = { matcher: ["/((?!api/|_next/|ph/|pantau-galat|.*\\.(?:png|webp|glb|ico|txt|php)$).*)"] };
