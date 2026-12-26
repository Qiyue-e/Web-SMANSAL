import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// Content Security Policy halaman dipasang di src/proxy.ts karena nonce-nya berbeda di setiap permintaan.
const pengembangan = process.env.NODE_ENV !== "production";
const config: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2", "@react-pdf/renderer", "exceljs", "pg"],
  poweredByHeader: false,
  agentRules: false,
  env: { NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "" },
  async headers() {
    const portal = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }];
    return [
      { source: "/:p*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ...(pengembangan ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
      ] },
      ...["/murid/:p*", "/guru/:p*", "/staf/:p*", "/kepsek/:p*", "/akun", "/ganti-kata-sandi", "/verifikasi/:p*"].map((source) => ({ source, headers: portal })),
      { source: "/api/:p*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" }] },
      { source: "/3d/:p*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
    ];
  },
  // Alamat situs lama yang sudah tersebar tetap berfungsi (KNT-04).
  async redirects() {
    const slug = (source: string, destination: string) => ({ source, has: [{ type: "query" as const, key: "slug", value: "(?<slug>.*)" }], destination, permanent: true });
    return [
      slug("/berita-detail.php", "/berita/:slug"),
      slug("/pengumuman-detail.php", "/pengumuman/:slug"),
      ...Object.entries({ index: "/", berita: "/berita", pengumuman: "/pengumuman", agenda: "/pengumuman", galeri: "/galeri", kontak: "/kontak", halaman: "/profil", "profil/sejarah": "/profil", "profil/visi-misi": "/profil", "profil/struktur": "/profil" })
        .map(([a, destination]) => ({ source: `/${a}.php`, destination, permanent: true })),
    ];
  },
};
// Peta kode sumber tidak diunggah ke Sentry karena butuh kunci rahasia. Bisa ditambah nanti dengan SENTRY_AUTH_TOKEN.
export default withSentryConfig(config, { silent: true, telemetry: false, sourcemaps: { disable: true } });
