import { db } from "../src/fitur/inti/db";
const WAJIB = [["AGAMA", "Pendidikan Agama dan Budi Pekerti"], ["PPKN", "Pendidikan Pancasila dan Kewarganegaraan"], ["IND", "Bahasa Indonesia"], ["MTK", "Matematika Wajib"], ["SEJ", "Sejarah Indonesia"], ["ING", "Bahasa Inggris"], ["SBD", "Seni Budaya"], ["PJOK", "Pendidikan Jasmani, Olahraga, dan Kesehatan"], ["PKWU", "Prakarya dan Kewirausahaan"]] as const;
const PEMINATAN = { IPA: [["MTP", "Matematika Peminatan"], ["BIO", "Biologi"], ["FIS", "Fisika"], ["KIM", "Kimia"]], IPS: [["GEO", "Geografi"], ["SEP", "Sejarah Peminatan"], ["SOS", "Sosiologi"], ["EKO", "Ekonomi"]] } as const;
const LINTAS = [["INL", "Bahasa Inggris Lintas Minat"], ["ARB", "Bahasa Arab"]] as const;
/** Kelompok dan nama ini mengikuti rapor cetak sekolah. */
const KELOMPOK_B: string[] = ["SBD", "PJOK", "PKWU"], NAMA_RAPOR: Record<string, string> = { MTK: "Matematika", MTP: "Matematika", INL: "Lintas Minat 1 (Bahasa Inggris)", ARB: "Lintas Minat 2 (Bahasa Arab)" };
/** Mata pelajaran setiap jurusan, berurutan seperti di rapor. Berlaku untuk kelas X, XI, dan XII. */
export const MAPEL_JURUSAN = { IPA: [...WAJIB, ...PEMINATAN.IPA, ...LINTAS], IPS: [...WAJIB, ...PEMINATAN.IPS, ...LINTAS] };
export const MAPEL = [...WAJIB, ...PEMINATAN.IPA, ...PEMINATAN.IPS, ...LINTAS].map(([kode, nama], i) => ({ kode, nama, urutan_rapor: i + 1, kelompok: KELOMPOK_B.includes(kode) ? ("B" as const) : i < WAJIB.length ? ("A" as const) : ("C" as const), nama_rapor: NAMA_RAPOR[kode] ?? null }));
/** Data dasar SMAN 1 Cikeusal dari situs lama. Aman dijalankan berulang, tidak menimpa perubahan staf. */
export async function dataSekolah() {
  await db.pengaturan_sekolah.upsert({ where: { id: 1 }, update: {}, create: {
    id: 1, nama: "SMAN 1 Cikeusal", npsn: "20605228", alamat: "Jl. Raya Cilayang No. 9, Desa Sukaraja, Kec. Cikeusal, Kab. Serang, Banten", email: "sman1cikeusal.serang@gmail.com", jam_layanan: "Senin–Jumat 07.00–16.00, Sabtu 07.00–12.00 WIB",
    sejarah: "SMAN 1 Cikeusal berdiri pada tahun 1987 dan berlokasi di Cikeusal, Kabupaten Serang, Banten. Sekolah ini didirikan berdasarkan Surat Keputusan Pendirian Sekolah Nomor 0216/0/1992 tanggal 5 Mei 1992. Izin operasionalnya diberikan melalui SK Nomor 1274/I02./E.1992 tanggal 5 Juni 1992.",
    visi: "Menjadi sekolah unggulan yang menghasilkan lulusan berkarakter, berprestasi, dan berwawasan global.",
    misi: "Menyelenggarakan pendidikan yang berkualitas\nMengembangkan potensi siswa secara optimal\nMenanamkan nilai-nilai karakter dan akhlak mulia\nMempersiapkan siswa menghadapi tantangan global",
    tautan_layanan: [
      { nama: "SPMB Banten", url: "https://spmb.bantenprov.go.id/", untuk: "publik" }, { nama: "PPID", url: "https://ppid.sman1cikeusal.sch.id", untuk: "publik" },
      { nama: "Piket Guru", url: "https://piket.sman1cikeusal.sch.id", untuk: "pegawai" }, { nama: "Arsip", url: "https://arsip.sman1cikeusal.sch.id", untuk: "pegawai" }, { nama: "SPPD", url: "https://sppd.sman1cikeusal.sch.id", untuk: "pegawai" },
      // Alamat Dapodik dan e-Rapor ditambahkan staf di menu Pengaturan, supaya tidak ikut terbuka bersama kode.
    ],
  } });
  for (const m of MAPEL) await db.mata_pelajaran.upsert({ where: { kode: m.kode }, update: {}, create: m });
  for (const [kode, nama, deskripsi] of [["Kelas", "Ruang kelas", "28 kelas belajar di blok-blok yang mengelilingi lapangan. Setiap ruang terbuka ke selasar, jadi udara dan cahaya masuk dari dua sisi."], ["Perpustakaan", "Perpustakaan", "Tempat membaca, meminjam buku, dan mengerjakan tugas di luar jam pelajaran."], ["Lab", "Laboratorium", "Ruang praktik untuk mata pelajaran sains."], ["Lapangan", "Lapangan olahraga", "Lapangan serbaguna di tengah sekolah untuk basket, futsal, upacara, dan kegiatan murid."]])
    await db.area_sekolah.upsert({ where: { kode }, update: {}, create: { kode, nama, deskripsi } });
}
