import type { Metadata } from "next";
import { pengaturan } from "@/fitur/pengaturan";
import { JudulHalaman } from "@/komponen/situs";
export const metadata: Metadata = { title: "Kebijakan privasi" };
export default async function Privasi() {
  const s = await pengaturan(), H = ({ j, children }: { j: string; children: React.ReactNode }) => <section><h2 className="text-xl">{j}</h2><div className="mt-2 space-y-3">{children}</div></section>;
  return <><JudulHalaman judul="Kebijakan privasi" ket="Data apa yang disimpan website ini, siapa yang bisa melihatnya, dan berapa lama." /><div className="wadah max-w-3xl space-y-8 py-12">
    <H j="Data yang disimpan"><p>Untuk murid: nama, NIS, NISN, NIK, agama, tanggal lahir, alamat, nomor HP, email sekolah, kontak orang tua/wali, kelas, kehadiran, nilai, tugas, rapor, dan surat keterangan. Untuk pegawai: nama, email, NIP, NIK, agama, nomor HP, dan jabatan. Pengunjung halaman publik tidak diminta data apa pun, dan situs ini tidak memakai iklan.</p></H>
    <H j="Statistik kunjungan dan laporan error"><p>Website menghitung kunjungan dengan PostHog dan mencatat error dengan Sentry supaya masalah cepat diperbaiki. Yang dikirim hanya jenis halaman, jenis perangkat, dan letak error di kode. Nama, NIS, nilai, isi halaman, dan alamat IP tidak dikirim, dan tidak ada cookie pelacak. Browser yang mengaktifkan Do Not Track tidak dihitung.</p></H>
    <H j="Tempat penyimpanan"><p>Data dan file disimpan di layanan Supabase di Singapura, dan website dijalankan oleh Vercel. Keduanya hanya menyimpan dan memproses data untuk website ini.</p></H>
    <H j="Persetujuan orang tua/wali"><p>Akun murid baru bisa dipakai setelah orang tua/wali menandatangani formulir persetujuan. Persetujuan bisa ditarik kapan saja lewat tata usaha. Izin memakai foto anak di halaman publik dicatat terpisah.</p></H>
    <H j="Siapa yang bisa melihat"><p>Murid melihat datanya sendiri. Guru melihat kehadiran dan nilai di kelas yang diajarnya. Wali kelas, tata usaha, dan kepala sekolah melihat data sesuai tugasnya. NIK hanya terlihat oleh pemiliknya dan tata usaha. Foto surat dokter hanya bisa dibuka murid itu, wali kelasnya, dan kepala sekolah.</p></H>
    <H j="Berapa lama disimpan"><ul className="list-disc space-y-1 pl-6"><li>Data pokok dan rapor yang disetujui: seterusnya, sebagai pengganti buku induk</li><li>Skor, absensi, dan surat keterangan: 3 tahun setelah lulus atau keluar</li><li>Foto, alamat, nomor HP murid, dan kontak orang tua/wali: 1 tahun setelah lulus atau keluar</li><li>File tugas: 1 tahun setelah tahun ajaran berakhir</li><li>Foto surat izin dan surat dokter: sampai akhir tahun ajaran</li></ul></H>
    <H j="Meminta salinan atau perbaikan data"><p>Orang tua/wali atau murid bisa datang ke tata usaha dengan membawa identitas, atau menulis ke <a className="tautan" href={`mailto:${s.email}`}>{s.email}</a>.</p></H>
  </div></>;
}
