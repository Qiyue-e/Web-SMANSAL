/** Aturan peringatan pemantau server (PRD 11.5). Tidak menyentuh jaringan supaya bisa diuji. */
export type Contoh = { hidup: boolean; galat: string[] | null; sisa_disk: number; backup_terakhir: Date | null | undefined };
export type Keadaan = { gagal: number; mati_sejak: number | null; galat: string[]; terakhir: Record<string, number> };
export type Peringatan = { judul: string; isi: string };
export const AWAL: Keadaan = { gagal: 0, mati_sejak: null, galat: [], terakhir: {} };
const MENIT = 60_000, JAM = 60 * MENIT;
const lama = (ms: number) => { const m = Math.max(1, Math.round(ms / MENIT)); return m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam ${m % 60} menit`; };

export function periksa(k: Keadaan, c: Contoh, kini = Date.now()): { keadaan: Keadaan; kirim: Peringatan[] } {
  const b: Keadaan = { ...k, galat: [...k.galat, ...(c.galat ?? [])], terakhir: { ...k.terakhir } }, kirim: Peringatan[] = [];
  const boleh = (jenis: string, jeda: number) => { if (kini - (b.terakhir[jenis] ?? -Infinity) < jeda) return false; b.terakhir[jenis] = kini; return true; };
  if (c.hidup) {
    if (k.mati_sejak) kirim.push({ judul: "Website sekolah sudah pulih", isi: `Website bisa dibuka lagi setelah mati sekitar ${lama(kini - k.mati_sejak)}.` });
    b.gagal = 0; b.mati_sejak = null;
  } else if (++b.gagal === 2) { // Satu kegagalan saja bisa karena rilis atau jaringan sesaat.
    b.mati_sejak = kini - MENIT;
    kirim.push({ judul: "Website sekolah tidak bisa dibuka", isi: "Dua pemeriksaan berturut-turut gagal. Periksa server dengan: docker compose ps, lalu docker compose logs --tail 100 web" });
  }
  if (b.galat.length && boleh("galat", JAM)) {
    const n = [...Map.groupBy(b.galat, (x) => x)].sort((x, y) => y[1].length - x[1].length);
    kirim.push({ judul: `Ada ${b.galat.length} error di website sekolah`, isi: `${n.slice(0, 10).map(([x, y]) => `${y.length} kali: ${x}`).join("\n")}\n\nRinciannya ada di: docker compose logs --since 2h web` }); b.galat = [];
  }
  if (c.sisa_disk < 0.15 && boleh("disk", 24 * JAM)) kirim.push({ judul: "Ruang disk server hampir habis", isi: `Sisa ruang disk ${Math.round(c.sisa_disk * 100)}%.` });
  if (c.backup_terakhir !== undefined && (!c.backup_terakhir || kini - c.backup_terakhir.getTime() > 26 * JAM) && boleh("backup", 24 * JAM)) kirim.push({ judul: "Backup website sekolah tidak berjalan", isi: c.backup_terakhir ? `Backup terakhir yang berhasil sudah ${lama(kini - c.backup_terakhir.getTime())} yang lalu.` : "Belum pernah ada backup yang berhasil." });
  return { keadaan: b, kirim };
}
