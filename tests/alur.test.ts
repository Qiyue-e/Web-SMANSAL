import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { hariIni, hariKe, iso, tambahHari, tgl } from "@/fitur/inti/waktu";
import { ajar, AKUN, db, kelasNama, lupakan, login, minta, muridNis } from "./alat";

const pdf = (b: Uint8Array) => Buffer.from(b.slice(0, 5)).toString() === "%PDF-";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const berkas = (isi: Buffer, nama: string, tujuan: string) => { const f = new FormData(); f.set("file", new File([new Uint8Array(isi)], nama)); f.set("tujuan", tujuan); return f; };

describe("nilai dan rapor (PRD 5.3)", () => {
  it("nilai akhir contoh PRD tampil 78 di layar guru dan ekspor", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), r = await minta(AKUN.mtk, `GET /pengajaran/${g.id}/nilai`); expect(r.badan.murid.find((m: any) => m.nis === AKUN.m1).nilai_akhir).toBe(78);
    const x = await minta(AKUN.mtk, `GET /pengajaran/${g.id}/ekspor`), wb = new ExcelJS.Workbook(); await wb.xlsx.load(x.badan.buffer); const ws = wb.worksheets[0]; expect(ws.getCell("A2").value).toBe("0080000001"); expect(ws.getCell("C2").value).toBe(78); expect(ws.rowCount - 1).toBe(r.badan.murid.length);
  });
  it("skor di luar aturan ditolak, dan perubahan setelah terbit wajib beralasan serta tercatat", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), p = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: g.id, kategori: "ulangan" } }), m = await muridNis(AKUN.m5), kirim = (skor: number | null, alasan?: string, diubah_at?: string) => minta(AKUN.mtk, `PUT /penilaian/${p.id}/skor`, { skor: [{ murid_id: m.id, skor, diubah_at }], alasan });
    for (const s of [101, -1, 80.123]) expect((await kirim(s)).status).toBe(422);
    expect((await kirim(70)).badan.kode).toBe("ALASAN_WAJIB"); expect((await kirim(70, "salah ketik")).status).toBe(200); expect((await kirim(75.5, "remedial")).badan.berubah).toBe(1);
    expect((await kirim(80, "x", "2020-01-01T00:00:00.000Z")).badan.kode).toBe("DATA_BERUBAH");
    const n = await db.nilai.findFirstOrThrow({ where: { penilaian_id: p.id, murid_id: m.id } }), h = (await minta(AKUN.mtk, `GET /nilai/${n.id}/riwayat`)).badan.data; expect(h.at(-1)).toMatchObject({ dari: { skor: "70" }, menjadi: { skor: 75.5 }, alasan: "remedial" });
  });
  it("rapor belum lengkap tidak terkirim dan alasannya disebut", async () => {
    const x1 = await kelasNama("X-1"), m = await muridNis("260007"), r = (await minta(AKUN.mtk, `GET /kelas/${x1.id}/rapor`)).badan.data.find((x: any) => x.murid_id === m.id), k = await minta(AKUN.mtk, `POST /kelas/${x1.id}/rapor/ajukan`, { rapor_id: [r.id] });
    expect(k.badan.terkirim).toEqual([]); expect(k.badan.ditolak[0].alasan).toEqual(expect.arrayContaining(["Sikap spiritual belum diisi", "Sikap sosial belum diisi"]));
  });
  it("satu skor kosong membuat nilai tidak bisa ditandai selesai", async () => {
    const g = await ajar(AKUN.fis, "X-1"), p = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: g.id } }), m = await muridNis("260006"); expect((await minta(AKUN.fis, `PUT /penilaian/${p.id}/skor`, { skor: [{ murid_id: m.id, skor: null }], alasan: "keliru" })).status).toBe(200);
    const r = await minta(AKUN.fis, `POST /pengajaran/${g.id}/selesai`, {}); expect(r.badan.kode).toBe("NILAI_BELUM_LENGKAP"); expect(JSON.stringify(r.badan.rincian)).toContain("Fajar Contoh");
    await minta(AKUN.fis, `PUT /penilaian/${p.id}/skor`, { skor: [{ murid_id: m.id, skor: 71 }], alasan: "diisi lagi" }); expect((await minta(AKUN.fis, `POST /pengajaran/${g.id}/selesai`, {})).status).toBe(200);
  });
  it("ajukan, terkunci, setujui, koreksi satu mapel, lalu versi 2; versi 1 tidak berubah", async () => {
    const x1 = await kelasNama("X-1"), m = await muridNis(AKUN.m5), gM = await ajar(AKUN.mtk, "X-1"), gF = await ajar(AKUN.fis, "X-1"), r = await db.rapor.findFirstOrThrow({ where: { murid_id: m.id } });
    const pM = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: gM.id, kategori: "akhir_semester" } }), pF = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: gF.id, kategori: "akhir_semester" } }), skor = (a: string, p: string, n: number, id = m.id) => minta(a, `PUT /penilaian/${p}/skor`, { skor: [{ murid_id: id, skor: n }], alasan: "perbaikan" });
    expect((await minta(AKUN.m5, "GET /rapor-saya")).badan.data).toEqual([]);
    expect((await minta(AKUN.mtk, `POST /kelas/${x1.id}/rapor/ajukan`, { rapor_id: [r.id] })).badan.terkirim).toEqual([r.id]);
    expect((await skor(AKUN.mtk, pM.id, 99)).badan.kode).toBe("NILAI_TERKUNCI"); expect((await minta(AKUN.mtk, `PATCH /rapor/${r.id}`, { keputusan: null })).badan.kode).toBe("RAPOR_TERKUNCI");
    expect((await minta(AKUN.kepsek, `POST /rapor/${r.id}/kembalikan`, { alasan: "" })).status).toBe(422);
    expect((await minta(AKUN.kepsek, `POST /kelas/${x1.id}/rapor/setujui`, { rapor_id: [r.id] })).badan.data[0].versi).toBe(1);
    const v1 = (await minta(AKUN.m5, `GET /rapor/${r.id}`)).badan; expect(v1.isi.murid.nama).toBe("Eka Contoh");
    const k = await minta(AKUN.mtk, "POST /koreksi", { rapor_id: r.id, pengajaran_id: gM.id, alasan: "Skor akhir semester salah ketik" }); expect(k.status).toBe(200);
    expect((await minta(AKUN.mtk, "POST /koreksi", { rapor_id: r.id, alasan: "Koreksi kedua sekaligus" })).badan.kode).toBe("KOREKSI_MASIH_BERJALAN");
    expect((await minta(AKUN.kepsek, `POST /koreksi/${k.badan.id}/putuskan`, { disetujui: true })).status).toBe(200);
    expect((await skor(AKUN.fis, pF.id, 99)).badan.kode).toBe("NILAI_TERKUNCI"); expect((await skor(AKUN.mtk, pM.id, 99, (await muridNis(AKUN.m1)).id)).badan.kode).toBe("NILAI_TERKUNCI"); expect((await skor(AKUN.mtk, pM.id, 99)).status).toBe(200);
    expect((await minta(AKUN.m5, `GET /rapor/${r.id}`)).badan.versi).toBe(1);
    await db.pengguna.update({ where: { id: m.pengguna_id }, data: { nama: "Eka Nama Baru" } });
    expect((await minta(AKUN.mtk, `POST /kelas/${x1.id}/rapor/ajukan`, { rapor_id: [r.id] })).badan.ditolak).toEqual([]); expect((await minta(AKUN.kepsek, `POST /kelas/${x1.id}/rapor/setujui`, { rapor_id: [r.id] })).badan.data[0].versi).toBe(2);
    const v2 = (await minta(AKUN.m5, `GET /rapor/${r.id}`)).badan; expect(v2.versi).toBe(2); expect(v2.isi.mapel[0].nilai_akhir).not.toBe(v1.isi.mapel[0].nilai_akhir); expect((await minta(AKUN.kepsek, `GET /rapor/${r.id}?versi=1`)).badan.isi).toEqual(v1.isi);
    const p = await minta(AKUN.m5, `GET /rapor/${r.id}/pdf`); expect(pdf(p.badan)).toBe(true); expect(p.kepala.get("content-disposition")).toMatch(/Rapor_260005_\d{4}-\d{4}_(ganjil|genap)_v2\.pdf/);
  });
  it("rapor mengikuti contoh sekolah: sikap, praktik, predikat, kelompok, ekstrakurikuler bernilai, dan prestasi", async () => {
    const m = await muridNis("260006"), r = await db.rapor.findFirstOrThrow({ where: { murid_id: m.id, semester: { aktif: true } }, include: { semester: true } }), gM = await ajar(AKUN.mtk, "X-1"), ambil = async () => (await minta(AKUN.mtk, `GET /rapor/${r.id}`)).badan, awal = await ambil();
    const ubah = (isi: object) => minta(AKUN.mtk, `PATCH /rapor/${r.id}`, isi); expect((await ubah({ spiritual_predikat: "E" })).status).toBe(422); expect((await ubah({ ekstrakurikuler: [{ nama: "Pramuka", keterangan: "Aktif" }] })).status).toBe(422);
    expect((await ubah({ spiritual_predikat: "A", spiritual_deskripsi: "Sangat baik dan rajin beribadah.", sosial_predikat: null, sosial_deskripsi: "", ekstrakurikuler: [{ nama: "Pramuka", nilai: "B", keterangan: "Aktif" }] })).status).toBe(200);
    await db.prestasi.create({ data: { murid_id: m.id, peringkat: "Juara 1", kegiatan: "Lomba pidato", tingkat: "provinsi", tanggal: r.semester.mulai } }); await db.prestasi.create({ data: { murid_id: m.id, peringkat: "Juara 2", kegiatan: "Lomba lama", tingkat: "sekolah", tanggal: tgl("2020-01-01") } });
    const b = await ambil(), x = b.isi.mapel.find((y: any) => y.kode === "MTK"); expect(b.kekurangan).toContain("Sikap sosial belum diisi"); expect(b.isi.sikap.spiritual).toEqual({ predikat: "A", deskripsi: "Sangat baik dan rajin beribadah." }); expect(b.isi.ekstrakurikuler).toEqual([{ nama: "Pramuka", nilai: "B", keterangan: "Aktif" }]); expect(b.isi.prestasi).toEqual([{ kegiatan: "Lomba pidato", keterangan: "Juara 1, tingkat provinsi" }]);
    expect(x).toMatchObject({ nama_rapor: "Matematika", kelompok: "A", batas_tuntas: 75, nilai_akhir: awal.isi.mapel.find((y: any) => y.kode === "MTK").nilai_akhir }); expect(x.nilai_praktik).toBeTypeOf("number"); expect(x.predikat).toMatch(/^[A-D]$/); expect(x.capaian_praktik).toContain("mempraktekkan"); expect(b.isi.mapel.find((y: any) => y.kode === "FIS").kelompok).toBe("C");
    // Kalimat baku diganti kalau guru menulis sendiri, dan kembali kalau dikosongkan.
    const tulis = (deskripsi: string) => minta(AKUN.mtk, `PUT /pengajaran/${gM.id}/capaian`, { capaian: [{ murid_id: m.id, deskripsi }] }), cap = async () => (await ambil()).isi.mapel.find((y: any) => y.kode === "MTK").capaian; expect((await tulis("Kuat di aljabar, perlu latihan geometri.")).status).toBe(200); expect(await cap()).toContain("aljabar"); await tulis(""); expect(await cap()).toBe(x.capaian);
    const p = await db.penilaian.findFirstOrThrow({ where: { pengajaran_id: gM.id, kategori: "praktik" } }); await db.penilaian.update({ where: { id: p.id }, data: { dihitung: false } }); await db.pengajaran.update({ where: { id: gM.id }, data: { selesai_at: null } }); expect(JSON.stringify((await minta(AKUN.mtk, `POST /pengajaran/${gM.id}/selesai`, {})).badan.rincian)).toContain("penilaian praktik"); await db.penilaian.update({ where: { id: p.id }, data: { dihitung: true } }); expect((await minta(AKUN.mtk, `POST /pengajaran/${gM.id}/selesai`, {})).status).toBe(200);
  });
  it("log dan versi rapor tidak bisa diubah lewat database", async () => { await expect(db.log_perubahan.deleteMany()).rejects.toThrow(/hanya bisa ditambah/); await expect(db.rapor_versi.updateMany({ data: { versi: 9 } })).rejects.toThrow(/hanya bisa ditambah/); });
  it("bobot 95% ditolak dan bobot terkunci setelah rapor diajukan", async () => { const s = await db.semester.findFirstOrThrow({ where: { aktif: true } }); expect((await minta(AKUN.staf, `PATCH /semester/${s.id}`, { bobot_tugas: 25 })).badan.kode).toBe("BOBOT_BUKAN_100"); expect((await minta(AKUN.staf, `PATCH /semester/${s.id}`, { bobot_tugas: 20, bobot_ulangan: 40 })).badan.kode).toBe("BOBOT_TERKUNCI"); });
});

describe("absensi", () => {
  it("isi, surat dokter mengubah alpa menjadi sakit, hapus surat mengembalikannya", async () => {
    const xi1 = await kelasNama("XI-1"), g = await ajar(AKUN.ind, "XI-1"), m = await muridNis("260011"); lupakan(AKUN.ind); await db.pengguna.update({ where: { login_id: AKUN.ind }, data: { hash_sandi: (await db.pengguna.findUniqueOrThrow({ where: { login_id: AKUN.mtk } })).hash_sandi } });
    let t = tambahHari(hariIni(), -1); while ([0, 6].includes(hariKe(t))) t = tambahHari(t, -1);
    const j = await db.jadwal.findFirstOrThrow({ where: { pengajaran_id: g.id, hari: hariKe(t) } }), s = await db.semester.findFirstOrThrow({ where: { aktif: true } });
    if (tgl(t) < s.mulai) return;
    expect((await minta(AKUN.ind, `PUT /absensi/${j.id}/${t}`, { murid: [{ murid_id: m.id, status: "alpa" }] })).status).toBe(200);
    const status = async () => (await minta(AKUN.kepsek, `GET /kehadiran?murid_id=${m.id}`)).badan; expect((await status()).hari.alpa).toBe(1);
    const z = await minta(AKUN.ind, "POST /izin", { murid_id: m.id, jenis: "sakit", mulai: t, selesai: t, keterangan: "Surat dokter" }); expect((await status()).hari).toEqual({ sakit: 1, izin: 0, alpa: 0 });
    expect((await minta(AKUN.ind, `GET /kehadiran?kelas_id=${xi1.id}`)).badan.data[0].hari.sakit).toBe(1);
    await minta(AKUN.ind, `DELETE /izin/${z.badan.id}`); expect((await status()).hari.alpa).toBe(1);
    expect((await minta(AKUN.ind, `PUT /absensi/${j.id}/${tambahHari(t, 700)}`, { murid: [{ murid_id: m.id, status: "hadir" }] })).badan.kode).toBe("TANGGAL_TIDAK_SESUAI"); expect((await minta(AKUN.ind, `PUT /absensi/${j.id}/${tambahHari(t, -1)}`, { murid: [{ murid_id: m.id, status: "hadir" }] })).badan.kode).toBe("TANGGAL_TIDAK_SESUAI");
  });
  it("absensi terkunci setelah rapor diajukan", async () => { const g = await ajar(AKUN.mtk, "X-1"), p = await db.pertemuan.findFirstOrThrow({ where: { pengajaran_id: g.id } }), t = iso(p.tanggal), l = (await minta(AKUN.mtk, `GET /absensi/${p.jadwal_id}/${t}`)).badan.murid, terkunci = l.find((m: any) => m.terkunci); const r = await minta(AKUN.mtk, `PUT /absensi/${p.jadwal_id}/${t}`, { murid: l.map((m: any) => ({ murid_id: m.murid_id, status: m === terkunci ? "izin" : m.status })) }); expect(r.badan.kode).toBe("ABSENSI_TERKUNCI"); });
  it("pertemuan baru tetap bisa diisi saat sebagian rapor terkunci, dan murid yang terkunci dilewati", async () => {
    const g = await ajar(AKUN.mtk, "X-1"), t = hariIni(), j = await db.jadwal.findFirst({ where: { pengajaran_id: g.id, hari: hariKe(t) } }); if (!j) return;
    await db.jadwal.update({ where: { id: j.id }, data: { jam_mulai: "00:00" } }); const l = (await minta(AKUN.mtk, `GET /absensi/${j.id}/${t}`)).badan.murid, n = l.filter((m: any) => m.terkunci).length; expect(n).toBeGreaterThan(0);
    const r = await minta(AKUN.mtk, `PUT /absensi/${j.id}/${t}`, { murid: l.map((m: any) => ({ murid_id: m.murid_id, status: "hadir" })) }); expect(r.badan).toEqual({ tersimpan: true, tidak_hadir: 0, dilewati: n });
    expect(await db.absensi.count({ where: { pertemuan: { jadwal_id: j.id, tanggal: tgl(t) } } })).toBe(l.length - n); expect((await minta(AKUN.mtk, `PUT /absensi/${j.id}/${t}`, { murid: l.map((m: any) => ({ murid_id: m.murid_id, status: m.terkunci ? "hadir" : "izin" })) })).status).toBe(200);
  });
  it("jadwal bentrok ditolak, jadwal bersambung diterima", async () => {
    const x2 = await kelasNama("X-2"), mp = await db.mata_pelajaran.findFirstOrThrow({ where: { kode: "MTK" } }), guru = await db.pegawai.findFirstOrThrow({ where: { pengguna: { login_id: AKUN.mtk } } }), g = await minta(AKUN.staf, "POST /pengajaran", { kelas_id: x2.id, mata_pelajaran_id: mp.id, guru_id: guru.id }), kirim = (jam_mulai: string, jam_selesai: string, hari = 1) => minta(AKUN.staf, "POST /jadwal", { pengajaran_id: g.badan.id, hari, jam_mulai, jam_selesai, ruang: "A2" });
    const b = await kirim("08:00", "09:00"); expect(b.badan.kode).toBe("JADWAL_BENTROK"); expect(b.badan.pesan).toContain("X-1"); expect((await kirim("08:30", "09:30")).status).toBe(200);
    expect((await kirim("07:30", "08:30", 6)).status).toBe(422); for (const [a, c, h] of [["09:00", "10:30", 1], ["07:00", "08:00", 2], ["12:00", "13:00", 3], ["14:30", "15:30", 4], ["13:00", "14:00", 5], ["09:30", "10:30", 5]] as const) expect((await kirim(a, c, h)).badan.rincian[0].kolom, `${h} ${a}`).toBe("jam_mulai");
    expect((await kirim("10:30", "11:45", 5)).status).toBe(200); expect((await kirim("14:00", "15:00", 4)).status).toBe(200);
    expect((await minta(AKUN.staf, "POST /pengajaran", { kelas_id: x2.id, mata_pelajaran_id: mp.id, guru_id: guru.id })).badan.kode).toBe("PENGAMPU_SUDAH_ADA");
  });
});

describe("RPS dan jurnal pertemuan", () => {
  const rps = { materi: [{ cp: "Memahami teks laporan", materi: "Teks laporan hasil observasi", metode: "Diskusi", alokasi: "2 x 60 menit" }, { cp: "Menulis teks", materi: "Menulis laporan", metode: "Praktik", alokasi: "2 x 60 menit" }], evaluasi: [{ aspek: "Tugas", rencana: "Tugas mingguan" }], referensi: [{ referensi: "Buku siswa Bahasa Indonesia" }] };
  it("guru mengisi RPS, baris yang tetap ada mempertahankan id-nya, dan murid hanya membaca", async () => {
    const g = await ajar(AKUN.fis, "X-1"), u = `/pelajaran/${g.id}/rps`; expect((await minta(AKUN.fis, `PUT ${u}`, rps)).status).toBe(200); const a = (await minta(AKUN.m1, `GET ${u}`)).badan; expect(a.materi.map((x: any) => x.materi)).toEqual(["Teks laporan hasil observasi", "Menulis laporan"]); expect(a.sumber).toEqual([]);
    expect((await minta(AKUN.fis, `PUT ${u}`, { ...rps, materi: [{ ...a.materi[1] }, { cp: "Baru", materi: rps.materi[0].materi, metode: "" }] })).status).toBe(200); const b = (await minta(AKUN.fis, `GET ${u}`)).badan; expect(b.materi[0].id).toBe(a.materi[1].id); expect(b.materi[1].id).not.toBe(a.materi[0].id); expect(b.materi[1]).toMatchObject({ metode: "", alokasi: "" });
    for (const x of [AKUN.m1, AKUN.staf]) expect((await minta(x, `PUT ${u}`, rps)).status).toBe(403); expect((await minta(AKUN.mtk, `PUT ${u}`, rps)).status).toBe(404); expect((await minta(AKUN.fis, `PUT ${u}`, { ...rps, materi: [{ ...rps.materi[0], cp: " " }] })).badan.rincian[0].kolom).toBe("materi.0.cp");
    // Salinan hanya untuk mata pelajaran yang sama milik guru itu, dan tidak menimpa RPS yang sudah ada.
    const p = await ajar(AKUN.fis, "Fisika XI-A"), m = await ajar(AKUN.mtk, "X-1"); expect((await minta(AKUN.fis, `GET /pelajaran/${p.id}/rps`)).badan.sumber.map((x: any) => x.id)).toEqual([g.id]); expect((await minta(AKUN.fis, `POST /pelajaran/${p.id}/rps/salin`, { dari: m.id })).status).toBe(404); expect((await minta(AKUN.fis, `POST /pelajaran/${p.id}/rps/salin`, { dari: g.id })).status).toBe(200); expect((await minta(AKUN.fis, `GET /pelajaran/${p.id}/rps`)).badan.materi).toHaveLength(2); expect((await minta(AKUN.fis, `POST /pelajaran/${p.id}/rps/salin`, { dari: g.id })).badan.kode).toBe("RPS_SUDAH_ADA");
  });
  it("absensi per klik langsung terlihat murid, dan pertemuan baru terhitung setelah divalidasi", async () => {
    const g = await ajar(AKUN.ind, "XI-1"), xi1 = await kelasNama("XI-1"), baru = await muridNis("260010"), k = (await db.anggota_kelas.create({ data: { kelas_id: xi1.id, murid_id: baru.id, nomor_absen: 9, mulai: new Date("2026-07-01") } })).id; let t = tambahHari(hariIni(), -4); while ([0, 6].includes(hariKe(t))) t = tambahHari(t, -1);
    const j = await db.jadwal.findFirstOrThrow({ where: { pengajaran_id: g.id, hari: hariKe(t) } }), u = `/jurnal/${j.id}/${t}`, murid = async (a = "260011") => (await minta(a, `GET ${u}`)).badan, ids = [(await muridNis("260011")).id, baru.id], absen = (i: number, status: string, a = AKUN.ind) => minta(a, `PATCH ${u}`, { murid: [{ murid_id: ids[i], status }] }), rekap = async () => (await minta("260011", `GET /pelajaran/${g.id}/rekap`)).badan.murid.find((x: any) => x.saya);
    expect((await murid()).murid.every((m: any) => m.status === null)).toBe(true); const awal = await rekap();
    expect((await absen(0, "hadir")).badan.lengkap).toBe(false); const satu = await murid(); expect(satu.murid.find((m: any) => m.saya).status).toBe("hadir"); expect(satu.lengkap).toBe(false); expect(satu.murid.find((m: any) => m.saya)).toMatchObject({ keterangan: "" }); expect(JSON.stringify(satu)).not.toMatch(/"nis"|murid_id|terkunci|surat/);
    const ket = (i: number, keterangan: string, a = AKUN.ind) => minta(a, `PATCH ${u}`, { murid: [{ murid_id: ids[i], keterangan }] }); expect((await ket(1, "Belum ada status")).status).toBe(422); expect((await ket(0, "Terlambat 10 menit")).status).toBe(200); expect((await ket(0, "x", "260011")).status).toBe(403); expect((await murid("260010")).murid.find((m: any) => !m.saya)).toMatchObject({ status: "hadir", keterangan: "Terlambat 10 menit" });
    // Pertemuan yang baru diabsen sebagian masih dianggap belum diisi, dan belum bisa divalidasi.
    expect((await minta(AKUN.ind, "GET /absensi?belum_diisi=1")).badan.data.some((x: any) => x.jadwal_id === j.id && x.tanggal === t)).toBe(true); const sahkan = (a: string, i: object = { topik: "Topik dari murid", rps_materi_id: baru.id }) => minta(a, `POST ${u}/validasi`, i); expect((await sahkan("260011")).badan.kode).toBe("ABSENSI_BELUM_LENGKAP");
    expect((await absen(1, "alpa")).badan.lengkap).toBe(true); expect((await rekap()).total).toBe(awal.total);
    for (const a of ["260011", AKUN.staf]) expect((await absen(0, "sakit", a)).status).toBe(403); expect((await absen(0, "sakit", AKUN.mtk)).status).toBe(404); expect((await minta(AKUN.m1, `GET ${u}`)).status).toBe(404); expect((await sahkan(AKUN.m1)).status).toBe(404); expect((await sahkan(AKUN.ind)).status).toBe(403);
    expect((await minta(AKUN.ind, `GET /pelajaran/${g.id}`)).badan.belum_divalidasi).toBeGreaterThan(0); expect((await minta(AKUN.ind, `PUT /pelajaran/${g.id}/rps`, rps)).status).toBe(200); const m1 = (await minta("260011", `GET /pelajaran/${g.id}/rps`)).badan.materi[0], asing = (await minta(AKUN.fis, `GET /pelajaran/${(await ajar(AKUN.fis, "X-1")).id}/rps`)).badan.materi[0];
    // Topik wajib diisi, dan materinya harus dari RPS pelajaran itu.
    expect((await sahkan("260011", { topik: " ", rps_materi_id: m1.id })).badan.rincian[0].kolom).toBe("topik"); for (const i of [{ topik: "x" }, { topik: "x", rps_materi_id: asing.id }]) expect((await sahkan("260011", i)).badan.rincian[0].kolom).toBe("rps_materi_id"); expect((await murid()).divalidasi).toBe(false);
    expect((await sahkan("260011", { topik: "Topik dari murid", rps_materi_id: m1.id })).status).toBe(200); expect(await murid()).toMatchObject({ divalidasi: true, topik: "Topik dari murid", rps_materi: { id: m1.id } }); const sah = await rekap(); expect([sah.total, sah.hadir]).toEqual([awal.total + 1, awal.hadir + 1]);
    // Guru masih bisa memperbaiki absensi. Validasinya tetap, dan validasi kedua tidak mengganti nama validator.
    expect((await absen(0, "izin")).status).toBe(200); expect((await sahkan("260010", { topik: "Mengganti topik", rps_materi_id: m1.id })).badan.kode).toBe("SUDAH_DIVALIDASI"); expect((await minta("260011", `PATCH ${u}`, { topik: "x" })).status).toBe(403); const akhir = await murid(); expect(akhir.topik).toBe("Topik dari murid"); expect(akhir.divalidasi).toBe(true); for (const a of ["260010", AKUN.ind]) expect(Object.keys((await minta(a, `GET ${u}`)).badan)).not.toContain("validasi"); expect(akhir.murid.find((m: any) => m.saya)).toMatchObject({ status: "izin", keterangan: "Terlambat 10 menit" }); expect((await rekap()).izin).toBe(awal.izin + 1);
    expect((await minta(AKUN.ind, `PATCH ${u}`, { topik: "Mengamati lingkungan", rps_materi_id: m1.id })).status).toBe(200); expect((await minta(AKUN.ind, `PATCH ${u}`, { rps_materi_id: asing.id })).status).toBe(422); expect(await murid()).toMatchObject({ topik: "Mengamati lingkungan", rps_materi: { materi: m1.materi }, lengkap: true });
    expect((await minta(AKUN.ind, `PATCH /jurnal/${j.id}/${tambahHari(t, 700)}`, { topik: "x" })).badan.kode).toBe("TANGGAL_TIDAK_SESUAI"); await db.anggota_kelas.delete({ where: { id: k } });
  });
  it("QR absensi: hanya aktif selama guru menampilkannya, dan mencatat murid yang memindai", async () => {
    const g = await ajar(AKUN.ind, "XI-1"), xi1 = await kelasNama("XI-1"), baru = await muridNis("260010"), a1 = await db.anggota_kelas.create({ data: { kelas_id: xi1.id, murid_id: baru.id, nomor_absen: 9, mulai: new Date("2026-07-01") } }); let t = tambahHari(hariIni(), -11); while ([0, 6].includes(hariKe(t))) t = tambahHari(t, -1);
    const j = await db.jadwal.findFirstOrThrow({ where: { pengajaran_id: g.id, hari: hariKe(t) } }), u = `/jurnal/${j.id}/${t}`, v = `/pelajaran/${g.id}/qr`, qr = (mulai: boolean, a = AKUN.ind) => minta(a, `POST ${u}/qr`, { mulai }), lihat = async (a = "260011") => (await minta(a, `GET ${v}`)).badan, pindai = (kode: string, a = "260011") => minta(a, `POST ${v}`, { kode });
    expect(await lihat()).toEqual({ aktif: false }); expect((await qr(false)).badan.kode).toBe("QR_DITUTUP"); for (const a of ["260011", AKUN.staf]) expect((await qr(true, a)).status).toBe(403); expect((await qr(true, AKUN.mtk)).status).toBe(404);
    const b = (await qr(true)).badan; expect(b).toMatchObject({ hadir: 0, jumlah: 2 }); expect(b.belum).toHaveLength(2); expect(await lihat()).toMatchObject({ aktif: true, status: null }); expect((await minta(AKUN.m1, `GET ${v}`)).status).toBe(404); expect(JSON.stringify((await minta("260011", `GET ${u}`)).badan)).not.toContain("qr");
    // Kode palsu, kode lama, dan kode pelajaran lain ditolak.
    const [aw, id, n, tanda] = b.kode.split("."); for (const k of ["halo", `${aw}.${id}.${n}.${"x".repeat(22)}`, `${aw}.${id}.${Number(n) - 5}.${tanda}`, `${aw}.${id}.${Number(n) + 1}.${tanda}`]) expect((await pindai(k)).badan.kode, k).toBe("QR_TIDAK_BERLAKU"); expect((await pindai(b.kode, AKUN.m1)).status).toBe(404); expect((await pindai(b.kode, AKUN.ind)).status).toBe(403);
    const x1 = await ajar(AKUN.mtk, "X-1"); expect((await minta(AKUN.m1, `POST /pelajaran/${x1.id}/qr`, { kode: b.kode })).badan.pesan).toContain("pelajaran atau kelas lain");
    expect((await pindai(b.kode)).badan).toEqual({ hadir: true }); expect((await pindai(b.kode)).status).toBe(200); expect(await lihat()).toMatchObject({ status: "hadir" }); expect((await db.pertemuan.findUniqueOrThrow({ where: { id } })).lengkap).toBe(false);
    // Status yang sudah diisi guru tidak diganti QR.
    expect((await minta(AKUN.ind, `PATCH ${u}`, { murid: [{ murid_id: baru.id, status: "izin" }] })).badan.lengkap).toBe(true); expect((await pindai((await qr(false)).badan.kode, "260010")).badan.kode).toBe("SUDAH_DIABSEN");
    expect((await minta(AKUN.ind, `DELETE ${u}/qr`)).status).toBe(204); expect(await lihat()).toEqual({ aktif: false }); expect((await qr(false)).badan.kode).toBe("QR_DITUTUP"); expect((await pindai(b.kode)).badan.kode).toBe("QR_DITUTUP");
    // Guru menutup tab tanpa menekan Tutup: QR mati sendiri setelah batas waktunya.
    const c = (await qr(true)).badan.kode; await db.pertemuan.update({ where: { id }, data: { qr_sampai: new Date(Date.now() - 1) } }); expect(await lihat()).toEqual({ aktif: false }); expect((await pindai(c)).badan.kode).toBe("QR_DITUTUP"); await db.anggota_kelas.delete({ where: { id: a1.id } });
  });
  it("dua klik bersamaan tidak saling hilang, dan murid yang rapornya terkunci ditolak", async () => {
    const g = await ajar(AKUN.fis, "X-1"), p = await db.pertemuan.findFirstOrThrow({ where: { pengajaran_id: g.id }, orderBy: { tanggal: "desc" } }), u = `/jurnal/${p.jadwal_id}/${iso(p.tanggal)}`; await db.absensi.deleteMany({ where: { pertemuan_id: p.id } });
    const m = (await minta(AKUN.fis, `GET ${u}`)).badan.murid, buka = m.filter((x: any) => !x.terkunci), kunci = m.find((x: any) => x.terkunci); const r = await Promise.all(buka.map((x: any) => minta(AKUN.fis, `PATCH ${u}`, { murid: [{ murid_id: x.murid_id, status: "hadir" }] }))); expect(r.map((x) => x.status)).toEqual(buka.map(() => 200));
    expect(await db.absensi.count({ where: { pertemuan_id: p.id } })).toBe(buka.length); expect((await db.pertemuan.findUniqueOrThrow({ where: { id: p.id } })).lengkap).toBe(true); expect((await minta(AKUN.fis, `PATCH ${u}`, { murid: [{ murid_id: kunci.murid_id, status: "alpa" }] })).badan.kode).toBe("ABSENSI_TERKUNCI");
  });
});

describe("jam sekolah", () => {
  it("staf mengubahnya, jadwal bergeser mulai tanggal itu, dan minggu sebelumnya tidak berubah", async () => {
    let s = tambahHari(hariIni(), 1); while (hariKe(s) !== 1) s = tambahHari(s, 1); const sem = await db.semester.findFirstOrThrow({ where: { aktif: true } }); if (tgl(tambahHari(s, 7)) > sem.selesai) await db.semester.update({ where: { id: sem.id }, data: { selesai: tgl(tambahHari(s, 14)) } });
    const jam = { biasa: [["07:30", "09:00"], ["09:15", "10:45"], ["11:00", "12:30"]], jumat: [["07:30", "09:00"], ["09:15", "10:30"]] }, ubah = (i: object, a = AKUN.staf) => minta(a, "PUT /jam-sekolah", { berlaku_mulai: s, ...jam, ...i }), minggu = async (t: string) => (await minta(AKUN.m1, `GET /jadwal?minggu=${t}`)).badan, mulai = (x: any) => x.data.filter((j: any) => j.hari === 1).map((j: any) => `${j.kode} ${j.jam_mulai}-${j.jam_selesai}`);
    for (const a of [AKUN.m1, AKUN.mtk, AKUN.kepsek]) expect((await ubah({}, a)).status, a).toBe(403);
    expect((await ubah({ berlaku_mulai: tambahHari(s, 1) })).badan.pesan).toContain("Senin"); expect((await ubah({ berlaku_mulai: tambahHari(s, -14) })).status).toBe(422); expect((await ubah({ biasa: [["09:00", "07:30"]] })).status).toBe(422); expect((await ubah({ biasa: [["07:30", "09:30"], ["09:00", "11:00"]] })).status).toBe(422); expect((await ubah({ jumat: [] })).status).toBe(422);
    const lama = await minggu(tambahHari(s, -7)), n = await db.jadwal.count({ where: { berlaku_selesai: null } }), r = await ubah({}); expect(r.status).toBe(200); expect(r.badan.digeser).toBeGreaterThan(0); expect(await db.jadwal.count({ where: { berlaku_selesai: null } })).toBe(n);
    expect(await minggu(tambahHari(s, -7))).toEqual(lama); expect(mulai(lama)).toEqual(["MTK 07:30-08:30", "FIS 08:30-09:30"]); const b = await minggu(s); expect(mulai(b)).toEqual(["MTK 07:30-08:15", "FIS 08:15-09:00"]); expect(b.jam).toEqual(jam);
    // Mengubah lagi di tanggal yang sama menimpa, bukan menumpuk. Kembali ke jam awal mengembalikan jamnya.
    expect((await ubah({ biasa: [["07:30", "09:30"], ["10:00", "12:00"], ["13:00", "15:00"]] })).status).toBe(200); expect(mulai(await minggu(s))).toEqual(mulai(lama)); expect(await db.jam_sekolah.count({ where: { berlaku_mulai: tgl(s) } })).toBe(1);
    const k = await ubah({ biasa: [["07:30", "08:00"]] }); expect(k.badan.digeser).toBe(0); expect(k.badan.tertinggal).toBeGreaterThan(0); expect((await minta(AKUN.kepsek, "GET /log?tabel=jam_sekolah")).badan.data.length).toBe(3);
  });
});

describe("tugas dan file", () => {
  it("exe yang diganti nama ditolak; tugas dikumpulkan, dinilai, lalu masuk tabel nilai", async () => {
    expect((await minta(AKUN.m4, "POST /file", berkas(Buffer.from("MZ\x90\x00bukan pdf"), "tugas.pdf", "pengumpulan"))).status).toBe(415);
    const g = await ajar(AKUN.mtk, "X-1"), t = await db.tugas.findFirstOrThrow({ where: { pengajaran_id: g.id } }), f = await minta(AKUN.m4, "POST /file", berkas(PNG, "foto.png", "pengumpulan")); expect(f.status).toBe(200);
    expect((await minta(AKUN.m2, `PUT /tugas/${t.id}/pengumpulan`, { file_id: [f.badan.file_id] })).status).toBe(422); expect((await minta(AKUN.m4, `PUT /tugas/${t.id}/pengumpulan`, { file_id: [f.badan.file_id] })).badan.terlambat).toBe(false);
    expect((await minta(AKUN.m2, `GET /file/${f.badan.file_id}`)).status).toBe(404); expect((await minta(AKUN.mtk, `GET /file/${f.badan.file_id}`)).status).toBe(200);
    const m3 = (await minta(AKUN.mtk, `GET /tugas/${t.id}/pengumpulan`)).badan.data.find((x: any) => x.nama === "Joko Contoh"); expect(m3.status).toBe("belum");
    await db.tugas.update({ where: { id: t.id }, data: { batas_waktu: new Date(Date.now() - 1000) } }); expect((await minta(AKUN.m4, `PUT /tugas/${t.id}/pengumpulan`, { file_id: [f.badan.file_id] })).badan.kode).toBe("BATAS_WAKTU_LEWAT");
    expect((await minta(AKUN.mtk, `DELETE /tugas/${t.id}`)).badan.kode).toBe("SUDAH_ADA_PENGUMPULAN");
  });
});

describe("surat keterangan aktif", () => {
  it("dua persetujuan bersamaan mendapat nomor berbeda, dan QR bisa diperiksa", async () => {
    expect((await minta(AKUN.m3, "POST /surat", { keperluan: "Pengajuan kedua yang ditolak" })).badan.kode).toBe("PENGAJUAN_MASIH_BERJALAN");
    const a = await db.surat.findFirstOrThrow({ where: { murid: { nis: AKUN.m3 } } }), b = await db.surat.findFirstOrThrow({ where: { murid: { nis: AKUN.m4 } } });
    expect((await minta(AKUN.staf, `POST /surat/${a.id}/tolak`, { alasan: "" })).status).toBe(422); expect((await minta(AKUN.staf, `POST /surat/${a.id}/teruskan`, {})).status).toBe(200);
    const n = await Promise.all([a, b].map((s) => minta(AKUN.kepsek, `POST /surat/${s.id}/setujui`, {}))); expect(new Set(n.map((x) => x.badan.nomor)).size).toBe(2); expect(n[0].badan.nomor).toMatch(/^00[12]\/SKA\/[IVX]+\/\d{4}$/);
    expect(pdf((await minta(AKUN.m3, `GET /surat/${a.id}/pdf`)).badan)).toBe(true); const kode = (await db.surat.findUniqueOrThrow({ where: { id: a.id } })).kode_verifikasi!, v = await minta(null, `GET /verifikasi/${kode}`); expect(v.badan.nama).toBe("Citra Contoh"); expect(JSON.stringify(v.badan)).not.toContain(AKUN.m3); expect((await minta(null, "GET /verifikasi/salah")).status).toBe(404);
  });
});

describe("impor dan data murid", () => {
  const buat = async (n: number, rusak?: (b: Record<string, string>[]) => void) => { const b = Array.from({ length: n }, (_, i) => ({ nis: String(700000 + i), nisn: `00${String(10000000 + i)}`, nama_lengkap: `Murid Impor ${i}`, jenis_kelamin: i % 2 ? "L" : "P", tempat_lahir: "", tanggal_lahir: "2011-05-05", alamat: "", kelas: "X-2", nama_wali: "Wali Impor", telepon_wali: "081200000000", tanggal_persetujuan_wali: "" })); rusak?.(b); const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("a"); ws.addRow(Object.keys(b[0])); b.forEach((x) => ws.addRow(Object.values(x))); const f = new FormData(); f.set("jenis", "murid"); f.set("file", new File([new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer)], "m.xlsx")); return f; };
  it("satu baris salah tidak menyimpan apa pun dan pesannya menyebut baris serta kolom", async () => { const r = await minta(AKUN.staf, "POST /impor/periksa", await buat(5, (b) => { b[2].nisn = "12345678"; })); expect(r.badan.kesalahan).toEqual([{ baris: 4, kolom: "nisn", pesan: expect.stringContaining("10 digit") }]); expect((await minta(AKUN.staf, `POST /impor/${r.badan.impor_id}/simpan`, {})).badan.kode).toBe("MASIH_ADA_KESALAHAN"); expect(await db.murid.count({ where: { nis: { startsWith: "7000" } } })).toBe(0); });
  it("NIK, agama, dan no HP ikut terimpor, dan NIK ganda ditolak per baris", async () => {
    const isi = (ganda: boolean) => buat(3, (b) => b.forEach((x, i) => Object.assign(x, { nis: String(710000 + i), nisn: "", nik: `000000000071000${ganda ? 1 : i}`, agama: i ? "" : "katolik", no_hp: "081300001234" })));
    expect((await minta(AKUN.staf, "POST /impor/periksa", await isi(true))).badan.kesalahan.map((x: any) => [x.baris, x.kolom])).toEqual([[3, "nik"], [4, "nik"]]);
    const r = await minta(AKUN.staf, "POST /impor/periksa", await isi(false)); expect(r.badan.kesalahan).toEqual([]); expect((await minta(AKUN.staf, `POST /impor/${r.badan.impor_id}/simpan`, {})).status).toBe(200);
    expect(await db.murid.findUniqueOrThrow({ where: { nis: "710000" }, omit: { nik: false } })).toMatchObject({ nik: "0000000000710000", agama: "Katolik", no_hp: "081300001234" });
  });
  it("1.000 murid tersimpan dalam 90 detik", async () => { const r = await minta(AKUN.staf, "POST /impor/periksa", await buat(1000)); expect(r.badan.kesalahan).toEqual([]); const a = Date.now(), s = await minta(AKUN.staf, `POST /impor/${r.badan.impor_id}/simpan`, {}); console.log(`impor 1.000 murid: ${((Date.now() - a) / 1000).toFixed(1)} detik`); expect(pdf(s.badan)).toBe(true); expect(Date.now() - a).toBeLessThan(90_000); expect(await db.murid.count({ where: { nis: { startsWith: "700" } } })).toBe(1000); const c = Date.now(); expect((await minta(AKUN.staf, "GET /murid?cari=Impor%2099")).badan.total).toBe(11); expect(Date.now() - c).toBeLessThan(1000); }, 120_000);
  it("mengubah NIS mengubah nama login", async () => { const m = await muridNis("260008"); expect((await minta(AKUN.staf, `PATCH /murid/${m.id}`, { nis: "269999" })).status).toBe(200); expect((await login("269999")).status).toBe(200); expect((await login("260008")).status).toBe(401); });
  it("salinan data murid berupa ZIP, dan ekspor tercatat di log", async () => { const m = await muridNis(AKUN.m1), z = await minta(AKUN.staf, `GET /murid/${m.id}/salinan-data`); expect(Buffer.from(z.badan.slice(0, 2)).toString()).toBe("PK"); await minta(AKUN.staf, "GET /ekspor/murid"); expect((await minta(AKUN.kepsek, "GET /log?tabel=murid")).badan.data[0]).toMatchObject({ aksi: "ekspor", nama_pengguna: "Rina Contoh" }); });
});

describe("pengumuman, dashboard, dan laporan", () => {
  it("pengumuman kelas X-1 tidak terlihat murid XI-2", async () => { const ada = async (a: string) => JSON.stringify((await minta(a, "GET /pengumuman")).badan).includes("Kerja bakti"); expect(await ada(AKUN.m1)).toBe(true); expect(await ada("260012")).toBe(false); });
  it("semua dashboard, ringkasan, dan laporan terbuka", async () => { for (const a of [AKUN.m1, AKUN.mtk, AKUN.staf, AKUN.kepsek]) expect((await minta(a, "GET /dashboard")).status).toBe(200); const c = Date.now(), r = await minta(AKUN.kepsek, "GET /ringkasan"); expect(Date.now() - c).toBeLessThan(2000); expect(r.badan.tren.length).toBeGreaterThan(0); const x1 = await kelasNama("X-1"); for (const j of ["warga-sekolah", `kehadiran?kelas_id=${x1.id}`, `nilai?kelas_id=${x1.id}`]) expect(pdf((await minta(AKUN.kepsek, `GET /laporan/${j}`)).badan), j).toBe(true); expect((await minta(AKUN.staf, `GET /laporan/nilai?kelas_id=${x1.id}`)).status).toBe(404); });
  it("berita tanpa teks alternatif tidak bisa terbit, dan draf tidak terbuka untuk umum", async () => { const isi = { judul: "Berita uji coba", ringkasan: "Ringkasan berita uji", isi: "Isi berita uji yang cukup panjang.", status: "draf" }, b = await minta(AKUN.staf, "POST /berita", isi); expect((await minta(null, `GET /publik/berita/${b.badan.slug}`)).status).toBe(404); expect((await minta(AKUN.staf, `PATCH /berita/${b.badan.id}`, { status: "terbit" })).status).toBe(422); });
});
