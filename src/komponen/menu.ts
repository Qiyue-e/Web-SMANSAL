"use client";
import { Archive, BookOpen, Building2, CalendarDays, CalendarRange, ChartColumn, ClipboardCheck, ClipboardList, Clock, Database, FileCheck2, FileSpreadsheet, FileText, GraduationCap, History, House, Images, Mail, Megaphone, Newspaper, NotebookPen, Printer, Settings, SquarePen, TrendingUp, Trophy, Users, type LucideIcon } from "lucide-react";
import { createContext } from "react";

export type Menu = { u: string; n: string; i: LucideIcon };
export type Kelompok = { judul?: string; isi: Menu[] };
const m = (u: string, n: string, i: LucideIcon): Menu => ({ u, n, i });
export const MENU: Record<string, Kelompok[]> = {
  murid: [{ isi: [m("/murid", "Beranda", House)] }, { judul: "Belajar", isi: [m("/murid/jadwal", "Jadwal", CalendarDays), m("/murid/tugas", "Tugas", ClipboardList), m("/murid/materi", "Materi", BookOpen)] }, { judul: "Hasil belajar", isi: [m("/murid/nilai", "Nilai", ChartColumn), m("/murid/rapor", "Rapor", GraduationCap)] }, { judul: "Layanan", isi: [m("/murid/surat", "Surat", Mail)] }],
  guru: [{ isi: [m("/guru", "Beranda", House)] }, { judul: "Mengajar", isi: [m("/guru/jadwal", "Jadwal", CalendarDays), m("/guru/absensi", "Absensi", ClipboardCheck), m("/guru/nilai", "Nilai", ChartColumn), m("/guru/tugas", "Tugas", ClipboardList), m("/guru/materi", "Materi", BookOpen), m("/guru/koreksi", "Koreksi rapor", SquarePen)] }],
  staf: [{ isi: [m("/staf", "Beranda", House)] }, { judul: "Data orang", isi: [m("/staf/murid", "Murid", GraduationCap), m("/staf/pegawai", "Pegawai", Users), m("/staf/impor", "Impor Excel", FileSpreadsheet)] }, { judul: "Akademik", isi: [m("/staf/akademik", "Tahun ajaran", CalendarRange), m("/staf/kelas", "Kelas", Building2), m("/staf/mapel", "Mata pelajaran", BookOpen), m("/staf/jadwal", "Jadwal", CalendarDays), m("/staf/jam-sekolah", "Jam sekolah", Clock), m("/staf/naik-kelas", "Naik kelas", TrendingUp), m("/staf/rapor", "Cetak rapor", Printer)] }, { judul: "Layanan", isi: [m("/staf/surat", "Surat", Mail), m("/staf/laporan", "Laporan", FileText)] }, { judul: "Situs", isi: [m("/staf/berita", "Berita", Newspaper), m("/staf/pengumuman", "Pengumuman", Megaphone), m("/staf/prestasi", "Prestasi", Trophy), m("/staf/situs", "Isi situs", Images)] }, { judul: "Sistem", isi: [m("/staf/masa-simpan", "Masa simpan", Archive), m("/staf/pengaturan", "Pengaturan", Settings)] }],
  kepala_sekolah: [{ isi: [m("/kepsek", "Ringkasan", House)] }, { judul: "Persetujuan", isi: [m("/kepsek/rapor", "Rapor", FileCheck2), m("/kepsek/koreksi", "Koreksi rapor", SquarePen), m("/kepsek/surat", "Surat", Mail)] }, { judul: "Pemantauan", isi: [m("/kepsek/akademik", "Data akademik", Database), m("/kepsek/laporan", "Laporan", FileText), m("/kepsek/log", "Log perubahan", History)] }],
};
export const menuWali = (kelas: string): Kelompok => ({ judul: `Wali kelas ${kelas}`, isi: [m("/guru/wali-kelas", "Kelas saya", Users), m("/guru/wali-kelas/izin", "Surat izin", NotebookPen), m("/guru/wali-kelas/rapor", "Rapor kelas", GraduationCap)] });
/** Menu yang sedang dibuka: alamat terpanjang yang cocok. */
export const menuAktif = (semua: Menu[], jalur: string) => semua.filter(({ u }) => jalur === u || jalur.startsWith(`${u}/`)).sort((a, b) => b.u.length - a.u.length)[0] as Menu | undefined;
/** Dipakai judul halaman untuk menulis jejak halaman (Beranda › Jadwal › ...). */
export const KonteksMenu = createContext<Menu[] | null>(null);
/** Huruf depan dua kata pertama nama, tanpa gelar. */
export const inisial = (nama: string) => nama.split(",")[0].split(/\s+/).filter((k) => k && !k.endsWith(".")).slice(0, 2).map((k) => k[0].toUpperCase()).join("") || "?";
