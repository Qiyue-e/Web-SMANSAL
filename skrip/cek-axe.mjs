/** Memeriksa aksesibilitas WCAG 2.2 AA dengan axe di semua halaman utama. Butuh server menyala dengan data contoh. */
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright-core";
const B = process.env.APP_URL ?? "http://localhost:3000", b = await chromium.launch(process.env.BROWSER_KANAL ? { channel: process.env.BROWSER_KANAL } : {});
const HALAMAN = {
  publik: ["/", "/profil", "/berita", "/pengumuman", "/galeri", "/kontak", "/privasi", "/login", "/lupa-kata-sandi"],
  "260001": ["/murid", "/murid/jadwal", "/murid/tugas", "/murid/materi", "/murid/nilai", "/murid/rapor", "/murid/surat", "/semester", "/akun"],
  "260002": ["/murid", "/murid/nilai"],
  "guru.matematika@contoh.test": ["/guru", "/guru/jadwal", "/guru/absensi", "/guru/nilai", "/guru/tugas", "/guru/materi", "/guru/koreksi", "/guru/wali-kelas/izin", "/guru/wali-kelas/rapor"],
  "staf.a@contoh.test": ["/staf", "/staf/murid", "/staf/pegawai", "/staf/impor", "/staf/akademik", "/staf/kelas", "/staf/mapel", "/staf/jadwal", "/staf/jam-sekolah", "/staf/naik-kelas", "/staf/rapor", "/staf/surat", "/staf/berita", "/staf/pengumuman", "/staf/prestasi", "/staf/situs", "/staf/laporan", "/staf/masa-simpan", "/staf/pengaturan"],
  "kepsek@contoh.test": ["/kepsek", "/kepsek/rapor", "/kepsek/koreksi", "/kepsek/surat", "/kepsek/akademik", "/kepsek/laporan", "/kepsek/log"],
};
/** Bagian yang baru muncul setelah ditekan: setiap langkah menekan satu tombol, tab, atau tautan lalu diperiksa. Tanda "?" berarti dilewati kalau tidak ada, misalnya jadwal hari ini di hari Minggu. */
const TEKAN = { "/murid/jadwal": ["button List View", "link Detail", "tab Peserta", "tab Jurnal pertemuan", "tab Rekap jurnal"], "/guru/jadwal": ["button List View", "link Detail", "tab Peserta", "tab Jurnal pertemuan", "tab Rekap jurnal", "?link [0-9]+ [A-Z]"], "/akun": ["tab Riwayat akademik"], "/guru/absensi": ["?link X-1"] };
let masalah = 0, jumlah = 0;
// Di GitHub Actions masalahnya ikut ditulis sebagai catatan, supaya terbaca tanpa membuka log.
const lapor = (t) => { masalah++; console.log(t); if (process.env.GITHUB_ACTIONS) console.log(`::error::${t.slice(0, 900).replaceAll("%", "%25").replaceAll("\n", "%0A")}`); };
// Paling banyak enam tab sekaligus, masing-masing paling banyak delapan halaman di satu ukuran layar.
const antre = Object.entries(HALAMAN).flatMap(([siapa, daftar]) => [1280, 390].flatMap((lebar) => Array.from({ length: Math.ceil(daftar.length / 8) }, (_, i) => [siapa, daftar.slice(i * 8, i * 8 + 8), lebar]))).sort((a, b) => b[1].length - a[1].length);
const kerjakan = async ([siapa, daftar, lebar]) => {
  const x = await b.newContext({ reducedMotion: "reduce" }), p = await x.newPage();
  if (siapa !== "publik") { await p.goto(`${B}/login`); await p.getByLabel("Email", { exact: true }).fill(siapa); await p.getByLabel("Kata sandi", { exact: true }).fill(process.env.SEED_PASSWORD); await p.getByRole("button", { name: "Masuk" }).click(); await p.waitForURL((u) => !u.pathname.startsWith("/login")); }
  await p.setViewportSize({ width: lebar, height: 850 });
  for (const h of daftar) {
    await p.goto(B + h, { waitUntil: "networkidle" });
    if (new URL(p.url()).pathname !== h) { lapor(`${siapa} ${h}: dialihkan ke ${p.url()}`); continue; }
    for (const langkah of ["", ...(TEKAN[h] ?? [])]) {
    if (langkah) { const boleh = langkah.startsWith("?"), [r, ...n] = langkah.replace("?", "").split(" "), e = p.getByRole(r, { name: new RegExp(`^${n.join(" ")}`) }).first(); if (boleh && !(await e.waitFor({ timeout: 3000 }).then(() => true, () => false))) continue; await e.click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(200); }
    const { violations } = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); jumlah++;
    for (const v of violations) lapor(`${h} ${langkah} (${lebar}px) ${v.impact} ${v.id}: ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`).join("\n    ")}`);
    }
  }
  await x.close();
};
await Promise.all(Array.from({ length: 6 }, async () => { for (let k = antre.shift(); k; k = antre.shift()) await kerjakan(k).catch((e) => lapor(`${k[0]} ${k[1].join(" ")} (${k[2]}px): ${e.message}`)); }));
await b.close();
console.log(`${jumlah} tampilan diperiksa, ${masalah} masalah`);
process.exit(masalah ? 1 : 0);
