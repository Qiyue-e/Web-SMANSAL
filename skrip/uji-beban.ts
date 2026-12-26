/** Uji beban PRD 10.3: 350 pengguna aktif, ditambah murid yang membuka rapor secepat 1.000 orang per 10 menit.
 *  `siapkan` mengisi database berakhiran _beban seukuran sekolah asli. `jalankan ALAMAT[,ALAMAT] [detik]` mengukur server yang memakai database itu. */
import { execSync } from "node:child_process";
import pg from "pg";
const url = new URL(process.env.DATABASE_URL!), [apa, alamat = "http://localhost:3001", lama = "45"] = process.argv.slice(2);
if (!url.pathname.endsWith("_beban")) url.pathname += "_beban";
const sambung = async (u: URL) => { const c = new pg.Client({ connectionString: u.href }); await c.connect(); return c; };

if (apa === "siapkan") {
  const pusat = new URL(url); pusat.pathname = "/postgres"; const p = await sambung(pusat), nama = url.pathname.slice(1);
  await p.query(`DROP DATABASE IF EXISTS "${nama}"`); await p.query(`CREATE DATABASE "${nama}"`); await p.end();
  const env = { ...process.env, DATABASE_URL: url.href }; execSync("npx prisma migrate deploy", { env, stdio: "pipe" }); execSync("node --import tsx prisma/seed.ts", { env, stdio: "pipe" });
  const c = await sambung(url);
  await c.query(`
    CREATE TEMP TABLE s AS SELECT s.id, s.tahun_ajaran_id FROM semester s WHERE aktif;
    UPDATE semester SET mulai = LEAST(mulai, current_date - 130) WHERE aktif;
    CREATE TEMP TABLE u AS SELECT n, gen_random_uuid() pid, gen_random_uuid() mid FROM generate_series(1, 1000) n;
    INSERT INTO pengguna (id, peran, nama, login_id, hash_sandi, wajib_ganti_sandi, diubah_at) SELECT pid, 'murid', 'Murid Beban ' || n, '27' || lpad(n::text, 4, '0'), '-', false, now() FROM u;
    INSERT INTO murid (id, pengguna_id, nis, jenis_kelamin, tanggal_lahir, nama_wali, telepon_wali, diubah_at) SELECT mid, pid, '27' || lpad(n::text, 4, '0'), 'P', '2010-01-01', 'Wali', '0', now() FROM u;
    CREATE TEMP TABLE g AS SELECT n, gen_random_uuid() pid, gen_random_uuid() gid FROM generate_series(1, 50) n;
    INSERT INTO pengguna (id, peran, nama, login_id, hash_sandi, wajib_ganti_sandi, diubah_at) SELECT pid, 'guru', 'Guru Beban ' || n, 'guru' || n || '@beban.test', '-', false, now() FROM g;
    INSERT INTO pegawai (id, pengguna_id, diubah_at) SELECT gid, pid, now() FROM g;
    CREATE TEMP TABLE k AS SELECT n, gen_random_uuid() id FROM generate_series(1, 28) n;
    INSERT INTO kelas (id, tahun_ajaran_id, nama, tingkat, diubah_at) SELECT k.id, s.tahun_ajaran_id, 'Beban ' || n, 10 + n % 3, now() FROM k, s;
    INSERT INTO anggota_kelas (id, kelas_id, murid_id, nomor_absen, mulai) SELECT gen_random_uuid(), k.id, u.mid, (u.n - 1) / 28 + 1, current_date - 130 FROM u JOIN k ON k.n = (u.n - 1) % 28 + 1;
    CREATE TEMP TABLE m AS SELECT n, gen_random_uuid() id FROM generate_series(1, 14) n;
    INSERT INTO mata_pelajaran (id, kode, nama) SELECT id, 'BBN' || n, 'Mapel Beban ' || n FROM m;
    CREATE TEMP TABLE a AS SELECT gen_random_uuid() id, k.id kelas_id, k.n kn, m.n mn, m.id mapel_id, g.gid, g.pid FROM k CROSS JOIN m JOIN g ON g.n = (k.n * 14 + m.n) % 50 + 1;
    INSERT INTO pengajaran (id, semester_id, kelas_id, mata_pelajaran_id, guru_id) SELECT a.id, s.id, a.kelas_id, a.mapel_id, a.gid FROM a, s;
    CREATE TEMP TABLE j AS SELECT gen_random_uuid() id, a.id aid, a.kelas_id, a.pid, x / 4 + 1 hari, (ARRAY['07:00','08:30','10:15','12:30'])[x % 4 + 1] mulai, (ARRAY['08:30','10:00','11:45','14:00'])[x % 4 + 1] selesai FROM generate_series(0, 21) x JOIN a ON a.mn = x % 14 + 1;
    INSERT INTO jadwal (id, pengajaran_id, hari, jam_mulai, jam_selesai, ruang, berlaku_mulai) SELECT id, aid, hari, mulai, selesai, 'R', current_date - 130 FROM j;
    CREATE TEMP TABLE t AS SELECT gen_random_uuid() id, j.*, d::date tanggal FROM j JOIN generate_series(current_date - 126, current_date - 1, '1 day') d ON extract(dow FROM d) = j.hari;
    ALTER TABLE t RENAME COLUMN id TO tid;
  `.replace("SELECT gen_random_uuid() id, j.*, d::date", "SELECT gen_random_uuid() id, j.id jid, j.aid, j.kelas_id, j.pid, j.mulai, j.selesai, d::date"));
  await c.query(`
    INSERT INTO pertemuan (id, jadwal_id, pengajaran_id, tanggal, jam_mulai, jam_selesai, diisi_oleh) SELECT tid, jid, aid, tanggal, mulai, selesai, pid FROM t;
    INSERT INTO absensi (id, pertemuan_id, murid_id, status, diubah_at) SELECT gen_random_uuid(), t.tid, ak.murid_id, (CASE WHEN random() < 0.95 THEN 'hadir' ELSE 'sakit' END)::"StatusHadir", now() FROM t JOIN anggota_kelas ak ON ak.kelas_id = t.kelas_id;
    CREATE TEMP TABLE p AS SELECT gen_random_uuid() id, a.id aid, a.kelas_id, x FROM a CROSS JOIN generate_series(1, 8) x;
    INSERT INTO penilaian (id, pengajaran_id, judul, kategori, tanggal, terbit_at) SELECT id, aid, 'Penilaian ' || x, (ARRAY['tugas','tugas','tugas','ulangan','ulangan','ulangan','tengah_semester','akhir_semester'])[x]::"Kategori", current_date - 60 + x, now() FROM p;
    INSERT INTO nilai (id, penilaian_id, murid_id, skor, diubah_at) SELECT gen_random_uuid(), p.id, ak.murid_id, 60 + floor(random() * 40), now() FROM p JOIN anggota_kelas ak ON ak.kelas_id = p.kelas_id;
    CREATE TEMP TABLE r AS SELECT gen_random_uuid() id, ak.murid_id, ak.kelas_id FROM anggota_kelas ak JOIN k ON k.id = ak.kelas_id WHERE k.n <= 20;
    INSERT INTO rapor (id, murid_id, semester_id, kelas_id, status, diubah_at) SELECT r.id, r.murid_id, s.id, r.kelas_id, 'disetujui', now() FROM r, s;
    INSERT INTO rapor_versi (id, rapor_id, versi, isi, disetujui_oleh) SELECT gen_random_uuid(), r.id, 1, v.isi, v.disetujui_oleh FROM r, (SELECT isi, disetujui_oleh FROM rapor_versi LIMIT 1) v;
    INSERT INTO sesi_login (id, pengguna_id, hash_token, aktif_terakhir_at, kedaluwarsa_at, ip, perangkat) SELECT gen_random_uuid(), id, encode(sha256(('beban-' || login_id)::bytea), 'hex'), now(), now() + interval '7 days', '-', '-' FROM pengguna WHERE hash_sandi = '-';
  `);
  await c.query("ANALYZE"); console.log((await c.query("SELECT (SELECT count(*) FROM murid) murid, (SELECT count(*) FROM absensi) absensi, (SELECT count(*) FROM nilai) nilai, (SELECT count(*) FROM rapor) rapor")).rows[0]); await c.end();
} else if (apa === "jalankan") {
  const c = await sambung(url), rapor = (await c.query(`SELECT r.id, p.login_id FROM rapor r JOIN murid m ON m.id = r.murid_id JOIN pengguna p ON p.id = m.pengguna_id WHERE p.hash_sandi = '-' ORDER BY random()`)).rows;
  const tulis = (await c.query(`SELECT u.login_id, x.id penilaian_id, (SELECT json_agg(murid_id) FROM nilai n WHERE n.penilaian_id = x.id) murid FROM penilaian x JOIN pengajaran a ON a.id = x.pengajaran_id JOIN kelas k ON k.id = a.kelas_id JOIN pegawai g ON g.id = a.guru_id JOIN pengguna u ON u.id = g.pengguna_id WHERE x.judul = 'Penilaian 1' AND k.nama ~ '^Beban 2[1-8]$'`)).rows, ajar = (await c.query(`SELECT a.id, u.login_id FROM pengajaran a JOIN pegawai g ON g.id = a.guru_id JOIN pengguna u ON u.id = g.pengguna_id WHERE u.hash_sandi = '-'`)).rows; await c.end();
  const server = alamat.split(","); let giliran = 0; const awal = Date.now(), rinci: Record<string, number[]> = {};
  const waktu: Record<string, number[]> = {}, gagal: Record<string, number> = {}, selesai = Date.now() + Number(lama) * 1000, tidur = (ms: number) => new Promise((r) => setTimeout(r, ms)), acak = <T>(x: T[]) => x[Math.floor(Math.random() * x.length)];
  const minta = async (jenis: string, siapa: string, jalur: string, isi?: unknown) => {
    const a = performance.now(), tujuan = server[giliran++ % server.length]; let kode = 0;
    try { const r = await fetch(`${tujuan}/api${jalur}`, { method: isi ? "PUT" : "GET", headers: { cookie: `sesi=beban-${siapa}`, ...(isi ? { "content-type": "application/json", origin: tujuan } : {}) }, body: isi ? JSON.stringify(isi) : undefined }); await r.arrayBuffer(); kode = r.status; } catch { /* dihitung gagal */ }
    (waktu[jenis] ??= []).push(performance.now() - a); if (process.env.RINCI) (rinci[`${Math.floor((Date.now() - awal) / 10_000) * 10} dtk ${jenis} ${jalur.replace(/[0-9a-f-]{36}/g, "{id}").split("?")[0]}`] ??= []).push(performance.now() - a); if (kode !== 200) { const n = `${jenis} ${jalur.replace(/[0-9a-f-]{36}/g, "{id}")} ${kode}`; gagal[n] = (gagal[n] ?? 0) + 1; }
  };
  const orang = async (i: number) => {
    await tidur(Math.random() * 5000);
    while (Date.now() < selesai) {
      if (i % 10) await minta("baca", `27${String(1 + i * 2).padStart(4, "0")}`, acak(["/dashboard", "/dashboard", "/jadwal", "/nilai-saya", "/kehadiran", "/tugas", "/rapor-saya"]));
      else if (Math.random() < 0.35) { const t = acak(tulis); await minta("simpan", t.login_id, `/penilaian/${t.penilaian_id}/skor`, { skor: t.murid.map((murid_id: string) => ({ murid_id, skor: 60 + Math.floor(Math.random() * 40) })), alasan: "uji beban" }); }
      else { const t = acak(ajar); await minta("baca", t.login_id, acak(["/dashboard", "/absensi?belum_diisi=1", `/pengajaran/${t.id}/nilai`])); }
      await tidur(3000 + Math.random() * 4000);
    }
  };
  const puncak = async () => { const s: Promise<void>[] = []; for (let i = 0; Date.now() < selesai; i++) { const r = rapor[i % rapor.length]; s.push(minta("rapor PDF", r.login_id, `/rapor/${r.id}/pdf`)); await tidur(600); } await Promise.all(s); };
  await Promise.all([...Array.from({ length: 350 }, (_, i) => orang(i)), puncak()]);
  for (const [j, t] of Object.entries(waktu)) { t.sort((a, b) => a - b); const p = (x: number) => Math.round(t[Math.floor(t.length * x)]); console.log(`${j}: ${t.length} permintaan, p50 ${p(0.5)} ms, p95 ${p(0.95)} ms, terlama ${Math.round(t.at(-1)!)} ms`); }
  if (process.env.RINCI) for (const [j, x] of Object.entries(rinci).sort(([a], [b]) => parseInt(a) - parseInt(b))) console.log(j.padEnd(48), String(x.length).padStart(4), `rata-rata ${Math.round(x.reduce((a, y) => a + y, 0) / x.length)} ms`);
  console.log("gagal:", Object.keys(gagal).length ? gagal : 0);
  const p95 = (j: string) => waktu[j]?.[Math.floor(waktu[j].length * 0.95)] ?? 0; process.exitCode = Object.keys(gagal).length || p95("baca") > 500 || p95("simpan") > 800 ? 1 : 0;
} else { console.error("Pakai: siapkan, atau jalankan ALAMAT [detik]"); process.exitCode = 1; }
