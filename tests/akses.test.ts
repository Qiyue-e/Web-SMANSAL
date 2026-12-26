import { describe, expect, it } from "vitest";
import { ajar, AKUN, db, kelasNama, login, minta, muridNis, SANDI, semuaRute } from "./alat";

const ID = "00000000-0000-4000-8000-000000000000", isiJalur = (j: string) => j.replace(/\{(\w+)\}/g, (_, n) => (n === "tanggal" ? "2026-10-01" : /id$/i.test(n) ? ID : "x"));
const CONTOH = { murid: AKUN.m5, guru: AKUN.ind, staf: AKUN.staf, kepala_sekolah: AKUN.kepsek };
const tertutup = semuaRute.filter((r) => r.peran !== "publik");
describe("AUTH-07 setiap API memeriksa sesi dan peran", () => {
  it(`${tertutup.length} API menolak permintaan tanpa sesi`, async () => { for (const r of tertutup) expect((await minta(null, `${r.metode} ${isiJalur(r.jalur)}`)).status, `${r.metode} ${r.jalur}`).toBe(401); });
  for (const [peran, akun] of Object.entries(CONTOH)) it(`peran ${peran} ditolak di API yang bukan haknya`, async () => {
    for (const r of tertutup) if (!(r.peran as string[]).includes(peran)) { const x = await minta(akun, `${r.metode} ${isiJalur(r.jalur)}`); expect(x.status, `${r.metode} ${r.jalur}`).toBe(403); expect(x.badan.kode).toBe("TIDAK_DIIZINKAN"); }
  });
  it("API publik hanya yang memang untuk umum", () => expect(semuaRute.filter((r) => r.peran === "publik").map((r) => r.jalur).filter((j) => !j.startsWith("/publik/")).sort()).toEqual(["/auth/login", "/auth/lupa-sandi", "/auth/reset-sandi", "/sehat", "/verifikasi/{kode}"]));
  it("permintaan dari situs lain ditolak", async () => { for (const origin of ["https://jahat.test", ""]) expect((await minta(AKUN.m1, "POST /auth/logout", {}, { origin })).status).toBe(403); });
});
describe("data di luar hak dijawab 404", () => {
  it("murid tidak bisa membuka data murid lain", async () => {
    const lain = await muridNis(AKUN.m2), rapor = await db.rapor.findFirstOrThrow({ where: { murid_id: lain.id } }), izin = lain.id;
    for (const j of [`/murid/${lain.id}`, `/rapor/${rapor.id}`, `/rapor/${rapor.id}/pdf`, `/kehadiran?murid_id=${lain.id}`, `/izin?murid_id=${izin}`]) expect((await minta(AKUN.m1, `GET ${j}`)).status, j).toBe(404);
    const surat = await db.surat.findFirstOrThrow({ where: { murid: { nis: AKUN.m3 } } });
    expect((await minta(AKUN.m1, `GET /surat/${surat.id}`)).status).toBe(404); expect((await minta(AKUN.m1, `POST /surat/${surat.id}/batalkan`, {})).status).toBe(404);
  });
  it("detail pelajaran: murid melihat nama dan status teman sekelasnya tanpa NIS, dan orang luar ditolak", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), lain = await ajar(AKUN.fis, "Fisika XI-A"), r = await minta(AKUN.m2, `GET /pelajaran/${g.id}/rekap`), saya = r.badan.murid.find((x: any) => x.saya);
    expect(saya.nama).toBe("Bagas Contoh"); expect(JSON.stringify(r.badan)).toContain("Aisyah"); expect(JSON.stringify(r.badan)).not.toMatch(/"nis"|murid_id|catatan|nisn|nik|2600/);
    const h = await minta(AKUN.m2, "GET /kehadiran"), absen = Object.values(saya.status).filter((x) => x === "sakit").length;
    // Bagas punya surat izin. Jumlah per status harus tetap angka, tidak tertimpa daftar suratnya.
    for (const x of ["hadir", "sakit", "izin", "alpa"]) expect(h.badan[x], x).toBeTypeOf("number"); expect(h.badan.surat_izin).toHaveLength(1);
    expect(absen).toBe(h.badan.rincian.filter((x: any) => x.mapel === "Matematika Wajib" && x.status === "sakit").length);
    const guru = await minta(AKUN.mtk, `GET /pelajaran/${g.id}/rekap`); expect(guru.badan.murid.length).toBeGreaterThan(5); expect(guru.badan.murid.find((x: any) => x.nis === AKUN.m2).status).toEqual(saya.status);
    for (const u of ["", "/rps", "/rekap", "/jurnal"]) { expect((await minta(AKUN.m2, `GET /pelajaran/${lain.id}${u}`)).status, u).toBe(404); expect((await minta(AKUN.ind, `GET /pelajaran/${g.id}${u}`)).status, u).toBe(404); expect((await minta(AKUN.staf, `GET /pelajaran/${g.id}${u}`)).status, u).toBe(403); expect((await minta(AKUN.m2, `GET /pelajaran/${g.id}${u}`)).status, u).toBe(200); }
  });
  it("guru yang tidak mengajar kelas itu ditolak", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), j = await db.jadwal.findFirstOrThrow({ where: { pengajaran_id: g.id } }), p = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: g.id } }), m = await muridNis(AKUN.m1), x1 = await kelasNama("X-1");
    for (const [a, isi] of [[`GET /pengajaran/${g.id}/nilai`], [`GET /pengajaran/${g.id}/ekspor`], [`GET /absensi/${j.id}/2026-10-05`], [`GET /murid/${m.id}`], [`GET /kelas/${x1.id}`], [`GET /kelas/${x1.id}/rapor`], [`GET /kehadiran?kelas_id=${x1.id}`], [`PUT /penilaian/${p.id}/skor`, { skor: [] }], [`PUT /pengajaran/${g.id}/capaian`, { capaian: [] }], [`POST /izin`, { murid_id: m.id, jenis: "izin", mulai: "2026-10-01", selesai: "2026-10-01", keterangan: "acara" }], [`POST /kelas/${x1.id}/rapor/ajukan`, { rapor_id: [ID] }]] as [string, unknown?][]) expect((await minta(AKUN.ind, a, isi)).status, a).toBe(404);
  });
  it("wali kelas melihat nilai mapel lain, tetapi tidak bisa mengubahnya", async () => {
    const g = await ajar(AKUN.fis, "X-1"), p = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: g.id } });
    const r = await minta(AKUN.mtk, `GET /pengajaran/${g.id}/nilai`); expect(r.status).toBe(200); expect(r.badan.bisa_diubah).toBe(false);
    expect((await minta(AKUN.mtk, `PUT /penilaian/${p.id}/skor`, { skor: [] })).status).toBe(404);
  });
  it("wali kelas hanya melihat murid kelasnya di kelas pilihan", async () => { const g = await ajar(AKUN.fis, "Fisika XI-A"), r = await minta(AKUN.ind, `GET /pengajaran/${g.id}/nilai`); expect(r.badan.murid.map((m: any) => m.nama)).toEqual(["Kirana Contoh"]); });
  it("staf hanya melihat rapor yang sudah disetujui", async () => { const x1 = await kelasNama("X-1"), r = await minta(AKUN.staf, `GET /kelas/${x1.id}/rapor`); expect(r.badan.data).toHaveLength(1); const draf = await db.rapor.findFirstOrThrow({ where: { murid: { nis: AKUN.m5 } } }); expect((await minta(AKUN.staf, `GET /rapor/${draf.id}`)).status).toBe(404); });
  it("foto surat izin tidak bisa dibuka guru mata pelajaran", async () => {
    const f = await db.file.create({ data: { kunci: "uji.png", nama_asli: "surat.png", tipe: "image/png", ukuran: 1, tujuan: "izin" } }), z = await db.izin_murid.findFirstOrThrow(); await db.izin_murid.update({ where: { id: z.id }, data: { file_id: f.id } });
    expect((await minta(AKUN.fis, `GET /file/${f.id}`)).badan.pesan).toBe("Data tidak ditemukan."); expect((await minta(AKUN.staf, `GET /file/${f.id}`)).status).toBe(404);
  });
  it("skor yang belum terbit tidak ada di jawaban murid", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), m = await muridNis(AKUN.m1), p = await db.penilaian.create({ data: { pengajaran_id: g.id, judul: "RAHASIA", kategori: "ulangan", tanggal: new Date(), dihitung: false, nilai: { create: { murid_id: m.id, skor: 11.11 } } } });
    const t = JSON.stringify((await minta(AKUN.m1, "GET /nilai-saya")).badan); expect(t).not.toContain("RAHASIA"); expect(t).not.toContain("Bagas"); await db.penilaian.delete({ where: { id: p.id } });
  });
});
describe("login", () => {
  it("semua peran masuk ke dashboard masing-masing", async () => { for (const [a, t] of [[AKUN.m1, "/murid"], [AKUN.mtk, "/guru"], [AKUN.staf.toUpperCase(), "/staf"], [AKUN.kepsek, "/kepsek"]]) expect((await login(a)).badan.tujuan).toBe(t); });
  it("akun tidak ada dan sandi salah dijawab sama", async () => { const a = await login("999999", "salah-sekali"), b = await login(AKUN.m5, "salah-sekali"); expect([a.status, a.badan]).toEqual([b.status, b.badan]); expect(a.status).toBe(401); });
  it("percobaan keenam terkunci, juga untuk NIS yang tidak ada", async () => { for (const id of ["260011", "888888"]) { for (let i = 0; i < 5; i++) expect((await login(id, "salah-sekali")).status).toBe(401); const r = await login(id); expect(r.status).toBe(429); expect(r.badan.pesan).toMatch(/dalam \d+ menit/); } });
  it("tanpa persetujuan dan lulus 91 hari tidak bisa login", async () => { for (const id of ["260013", "260014"]) { const r = await login(id); expect(r.status).toBe(403); expect(r.badan.kode).toBe("AKUN_BELUM_AKTIF"); } });
  it("sandi awal wajib diganti sebelum membuka data", async () => {
    const c = (await login("260015")).kepala.get("set-cookie")!.split(";")[0];
    expect((await minta(c, "GET /nilai-saya")).badan.kode).toBe("WAJIB_GANTI_SANDI");
    expect((await minta(c, "POST /auth/ganti-sandi", { sandi_lama: SANDI, sandi_baru: "12345678" })).badan.kode).toBe("SANDI_DITOLAK");
    expect((await minta(c, "POST /auth/ganti-sandi", { sandi_lama: SANDI, sandi_baru: "kucing-biru-lari" })).status).toBe(204); expect((await minta(c, "GET /nilai-saya")).status).toBe(200);
  });
  it("logout dan akun nonaktif memutus sesi", async () => {
    const c = (await login(AKUN.ind)).kepala.get("set-cookie")!.split(";")[0]; expect((await minta(c, "POST /auth/logout", {})).status).toBe(204); expect((await minta(c, "GET /auth/saya")).status).toBe(401);
    const d = (await login("staf.b@contoh.test")).kepala.get("set-cookie")!.split(";")[0], u = await db.pengguna.findUniqueOrThrow({ where: { login_id: "staf.b@contoh.test" } });
    expect((await minta(AKUN.staf, `POST /akun/${u.id}/nonaktifkan`, { alasan: "uji" })).status).toBe(200); expect((await minta(d, "GET /auth/saya")).status).toBe(401);
    const a = await db.pengguna.findUniqueOrThrow({ where: { login_id: AKUN.staf } }); expect((await minta(AKUN.staf, `POST /akun/${a.id}/nonaktifkan`, { alasan: "uji" })).badan.kode).toBe("STAF_TERAKHIR");
  });
  it("sesi habis setelah 15 menit diam (17 menit di server), dan diperpanjang selama dipakai", async () => {
    const { sidik } = await import("@/fitur/inti/sesi"), MENIT = 60_000, r = await login(AKUN.m4, SANDI, { tetap_masuk: true }), set = r.kepala.get("set-cookie")!, c = set.split(";")[0], hash_token = sidik(c.slice(5));
    expect(set).not.toMatch(/Max-Age|Expires/i); const baca = () => db.sesi_login.findUniqueOrThrow({ where: { hash_token } }), sisa = async () => Math.round(((await baca()).kedaluwarsa_at.getTime() - Date.now()) / MENIT), atur = (aktif: number, dibuat = 0) => db.sesi_login.update({ where: { hash_token }, data: { aktif_terakhir_at: new Date(Date.now() - aktif * MENIT), kedaluwarsa_at: new Date(Date.now() + (17 - aktif) * MENIT), dibuat_at: new Date(Date.now() - dibuat * MENIT) } });
    expect(await sisa()).toBe(17); await atur(14); expect((await minta(c, "POST /auth/aktif", {})).status).toBe(204); expect(await sisa()).toBe(17);
    await atur(17.1); expect((await minta(c, "POST /auth/aktif", {})).badan.kode).toBe("BELUM_LOGIN"); expect((await minta(c, "GET /nilai-saya")).status).toBe(401);
  });
  it("staf tidak bisa menyentuh akun kepala sekolah", async () => {
    const u = await db.pengguna.findUniqueOrThrow({ where: { login_id: AKUN.kepsek }, include: { pegawai: true } });
    for (const [a, i] of [[`POST /akun/${u.id}/nonaktifkan`, { alasan: "uji" }], [`PATCH /pegawai/${u.pegawai!.id}`, { email: "baru@contoh.test" }], ["POST /pegawai", { nama_lengkap: "Palsu", email: "palsu@contoh.test", peran: "kepala_sekolah" }]] as [string, unknown][]) expect((await minta(AKUN.staf, a, i)).badan.kode, a).toBe("AKUN_DILINDUNGI");
  });
  it("tautan reset hanya bisa dipakai sekali dan email tak terdaftar dijawab sama", async () => {
    const a = await minta(null, "POST /auth/lupa-sandi", { email: AKUN.fis }), b = await minta(null, "POST /auth/lupa-sandi", { email: "tidak@ada.test" }); expect([a.status, a.badan]).toEqual([b.status, b.badan]);
    const { sidik } = await import("@/fitur/inti/sesi"), u = await db.pengguna.findUniqueOrThrow({ where: { login_id: "guru.indonesia@contoh.test" } }); await db.token_reset.create({ data: { pengguna_id: u.id, hash_token: sidik("tok"), kedaluwarsa_at: new Date(Date.now() + 1e6) } });
    expect((await minta(null, "POST /auth/reset-sandi", { token: "tok", sandi_baru: "gajah-hijau-renang" })).status).toBe(204); expect((await minta(null, "POST /auth/reset-sandi", { token: "tok", sandi_baru: "gajah-merah-renang" })).status).toBe(410);
  });
});

describe("biodata", () => {
  const nik = "0000000000260003";
  it("murid melihat NIK, no HP, dan agamanya sendiri; staf juga melihat NIK", async () => {
    const m = await muridNis(AKUN.m3);
    expect((await minta(AKUN.m3, "GET /auth/saya")).badan.murid).toMatchObject({ nik, agama: "Islam", no_hp: "081300000003" });
    expect((await minta(AKUN.staf, `GET /murid/${m.id}`)).badan.nik).toBe(nik);
    expect((await minta(AKUN.mtk, "GET /auth/saya")).badan.pegawai).toMatchObject({ nik: expect.stringMatching(/^\d{16}$/), agama: "Islam" });
  });
  it("NIK tidak sampai ke wali kelas, kepala sekolah, daftar kelas, atau log", async () => {
    const m = await muridNis(AKUN.m3), x1 = await kelasNama("X-1");
    for (const [a, j] of [[AKUN.mtk, `/murid/${m.id}`], [AKUN.kepsek, `/murid/${m.id}`], [AKUN.mtk, `/kelas/${x1.id}`], [AKUN.staf, "/murid"], [AKUN.kepsek, "/pegawai"], [AKUN.staf, "/pegawai"]]) { const r = await minta(a, `GET ${j}`); expect(r.status, `${a} ${j}`).toBe(200); expect(JSON.stringify(r.badan), `${a} ${j}`).not.toMatch(/"nik"|0000000000260003/); }
    expect((await minta(AKUN.staf, `PATCH /murid/${m.id}`, { nik: "0000000000999999", agama: "hindu", no_hp: "081300009999" })).status).toBe(200);
    expect((await minta(AKUN.m3, "GET /auth/saya")).badan.murid).toMatchObject({ nik: "0000000000999999", agama: "Hindu", no_hp: "081300009999" });
    expect(JSON.stringify((await minta(AKUN.kepsek, "GET /log?tabel=murid")).badan)).not.toContain("0000000000999999");
    expect((await minta(AKUN.staf, `PATCH /murid/${m.id}`, { nik, agama: "Islam", no_hp: "081300000003" })).status).toBe(200);
  });
  it("NIK yang bukan 16 digit, NIK ganda, dan agama yang tidak dikenal ditolak", async () => {
    const m = await muridNis(AKUN.m3), ubah = (i: object) => minta(AKUN.staf, `PATCH /murid/${m.id}`, i);
    expect((await ubah({ nik: "12345" })).status).toBe(422); expect((await ubah({ agama: "xyz" })).status).toBe(422); expect((await ubah({ nik: "0000000000260004" })).status).toBe(409);
  });
  it("murid bisa login dengan email sekolahnya, dan salah sandi dihitung bersama NIS", async () => {
    expect((await login("260003@student.smansal.sch.id")).status).toBe(200); expect((await login("260003@Student.Smansal.sch.id")).status).toBe(200); expect((await login("260003@contoh.test")).status).toBe(401);
    for (let i = 0; i < 5; i++) await login(i % 2 ? "260010" : "260010@student.smansal.sch.id", "salah-sekali");
    expect((await login("260010")).status).toBe(429); await db.percobaan_login.deleteMany({ where: { login_id: "260010" } });
  });
  it("staf hanya bisa melengkapi biodata kepala sekolah, bukan akunnya", async () => {
    const p = await db.pegawai.findFirstOrThrow({ where: { pengguna: { login_id: AKUN.kepsek } } }), ubah = (i: object) => minta(AKUN.staf, `PATCH /pegawai/${p.id}`, i);
    expect((await ubah({ nik: "0000000099999999", agama: "Islam", telepon: "081400000099" })).status).toBe(200); expect((await minta(AKUN.staf, `GET /pegawai?id=${p.id}`)).badan.data[0].nik).toBe("0000000099999999");
    for (const i of [{ email: "baru@contoh.test" }, { nama_lengkap: "Nama Lain" }, { agama: "Islam", jabatan: "Lain" }]) expect((await ubah(i)).badan.kode).toBe("AKUN_DILINDUNGI");
  });
});

describe("riwayat akademik", () => {
  const riwayat = async (a: string) => (await minta(a, "GET /riwayat-akademik")).badan.data;
  it("nilai dan rata-ratanya sama dengan rapor versi terbaru", async () => {
    const m = await muridNis(AKUN.m1), v = await db.rapor_versi.findFirstOrThrow({ where: { rapor: { murid_id: m.id } }, orderBy: { versi: "desc" } }), mapel = (v.isi as any).mapel;
    const s = (await riwayat(AKUN.m1)).find((x: any) => x.rapor_terbit); expect(s.nama).toMatch(/^\d{4}\/\d{4} (ganjil|genap)$/);
    expect(s.pelajaran).toEqual(mapel.map((x: any) => ({ nama: x.nama, nilai: x.nilai_akhir }))); expect(s.pelajaran).toContainEqual({ nama: "Matematika Wajib", nilai: 78 });
    expect((await minta(AKUN.m1, "GET /nilai-saya")).badan.nilai).toBe(s.nilai); expect((await minta(AKUN.m2, "GET /nilai-saya")).badan.nilai).toBeNull();
    expect(s.nilai).toBe(Math.round(mapel.reduce((a: number, x: any) => a + x.nilai_akhir, 0) / mapel.length * 10) / 10);
  });
  it("nilai tidak bocor sebelum rapor disetujui", async () => {
    for (const a of [AKUN.m2, AKUN.m3, AKUN.m5]) { const s = (await riwayat(a)).find((x: any) => !x.belum_mulai); expect(s).toMatchObject({ rapor_terbit: false, nilai: null }); expect(s.pelajaran.length).toBe(2); expect(s.pelajaran.every((p: any) => p.nilai === null)).toBe(true); }
  });
  // Rapor yang sudah terbit tidak bisa dihapus dari database, jadi data ini dibiarkan sampai database uji dikosongkan.
  it("semester lama ikut tampil berurutan, dan guru tidak bisa membukanya", async () => {
    const m = await muridNis(AKUN.m1), ta = await db.tahun_ajaran.create({ data: { nama: "2020/2021", mulai: new Date("2020-07-01"), selesai: new Date("2021-06-30") } }), kelas = await db.kelas.create({ data: { nama: "Lama", tingkat: 10, jenis: "reguler", tahun_ajaran_id: ta.id } });
    await db.anggota_kelas.create({ data: { kelas_id: kelas.id, murid_id: m.id, nomor_absen: 1, mulai: new Date("2020-07-01"), selesai: new Date("2021-06-30") } });
    for (const [jenis, a, b, nilai] of [["genap", "2021-01-01", "2021-06-30", [90, 85, null]], ["ganjil", "2020-07-01", "2020-12-31", [70, 71, 71]]] as const) {
      const s = await db.semester.create({ data: { tahun_ajaran_id: ta.id, jenis, mulai: new Date(a), selesai: new Date(b) } }), r = await db.rapor.create({ data: { murid_id: m.id, semester_id: s.id, kelas_id: kelas.id, status: "disetujui" } });
      await db.rapor_versi.create({ data: { rapor_id: r.id, versi: 1, disetujui_oleh: m.pengguna_id, isi: { mapel: nilai.map((n, i) => ({ nama: `Mapel ${i}`, nilai_akhir: n })) } } });
    }
    const d = await riwayat(AKUN.m1); expect(d.slice(0, 2).map((x: any) => [x.nama, x.nilai])).toEqual([["2020/2021 ganjil", 70.7], ["2020/2021 genap", 87.5]]); expect(JSON.stringify(await riwayat(AKUN.m2))).not.toContain("2020/2021");
    expect((await minta(AKUN.mtk, "GET /riwayat-akademik")).status).toBe(403);
  });
});

describe("jurusan kelas", () => {
  it("kelas reguler wajib IPA atau IPS, kelas pilihan tanpa jurusan", async () => {
    const buat = (i: object) => minta(AKUN.staf, "POST /kelas", { nama: "X IPS 9", tingkat: 10, jenis: "reguler", ...i });
    expect((await buat({})).badan.rincian[0].kolom).toBe("jurusan"); expect((await buat({ jurusan: "BAHASA" })).status).toBe(422);
    const a = await buat({ jurusan: "IPS" }); expect(a.badan.jurusan).toBe("IPS"); expect((await minta(AKUN.staf, "GET /kelas")).badan.data.find((x: any) => x.id === a.badan.id).jurusan).toBe("IPS");
    expect((await minta(AKUN.staf, `PATCH /kelas/${a.badan.id}`, { jurusan: "IPA" })).badan.jurusan).toBe("IPA");
    const p = await buat({ nama: "Pilihan 9", jenis: "pilihan", jurusan: "IPA" }); expect(p.badan.jurusan).toBeNull(); expect((await minta(AKUN.staf, `PATCH /kelas/${p.badan.id}`, { jurusan: "IPS" })).status).toBe(422);
    await db.kelas.deleteMany({ where: { id: { in: [a.badan.id, p.badan.id] } } });
  });
});

describe("prestasi", () => {
  const isi = { peringkat: "Juara 3", kegiatan: "Lomba uji", tingkat: "nasional", tanggal: "2026-01-05" }, beranda = async (a: string) => (await minta(a, "GET /dashboard")).badan;
  it("staf mencatat, murid lain melihatnya di beranda tanpa NIS", async () => {
    const m = await muridNis(AKUN.m5), r = await minta(AKUN.staf, "POST /prestasi", { ...isi, murid_id: m.id }); expect(r.status).toBe(200);
    const b = await beranda(AKUN.m1), p = b.prestasi.find((x: any) => x.id === r.badan.id); expect(p).toMatchObject({ nama: "Eka Contoh", sebutan: "Siswi", kelas: "X-1", peringkat: "Juara 3" }); expect(JSON.stringify(b.prestasi)).not.toMatch(/nis|2600/); expect(b.tugas).toBeUndefined(); expect(b.skor).toBeUndefined();
    expect((await minta(AKUN.staf, `PATCH /prestasi/${r.badan.id}`, { ...isi, peringkat: "Juara 1" })).badan.peringkat).toBe("Juara 1"); expect((await minta(AKUN.staf, `DELETE /prestasi/${r.badan.id}`)).status).toBe(204); expect((await beranda(AKUN.m1)).prestasi.some((x: any) => x.id === r.badan.id)).toBe(false);
  });
  it("hanya staf yang mengelola, dan butuh persetujuan orang tua/wali", async () => {
    const m = await muridNis(AKUN.m1), tanpa = await muridNis("260013"); for (const a of [AKUN.m1, AKUN.mtk, AKUN.kepsek]) expect((await minta(a, "POST /prestasi", { ...isi, murid_id: m.id })).status, a).toBe(403);
    expect((await minta(AKUN.staf, "POST /prestasi", { ...isi, murid_id: tanpa.id })).badan.kode).toBe("PERSETUJUAN_BELUM_ADA"); expect((await minta(AKUN.staf, "POST /prestasi", { ...isi, murid_id: m.id, tanggal: "2099-01-01" })).status).toBe(422);
    const x = await db.prestasi.create({ data: { murid_id: tanpa.id, ...isi, tingkat: "nasional", tanggal: new Date("2026-01-05") } }); expect((await beranda(AKUN.m1)).prestasi.some((q: any) => q.id === x.id)).toBe(false); await db.prestasi.delete({ where: { id: x.id } });
  });
});
