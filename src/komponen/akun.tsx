"use client";
import { emailMurid } from "@/fitur/identitas";
import { BookMarked, Cake, HandHeart, IdCard, KeyRound, Mail, MapPin, Phone, Smartphone, UserRound, Users, VenusAndMars, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { angka, tanggal, useData } from "./alat";
import { inisial } from "./menu";
import { Judul, Kosong, Lencana, Muat, NAMA_PERAN, Tab, Tabel } from "./ui";

const KELAMIN: Record<string, string> = { L: "Laki-laki", P: "Perempuan" };
export function Akun() {
  const s = useData("/auth/saya");
  return <><Judul aksi={<Link href="/ganti-kata-sandi" className="tombol"><KeyRound aria-hidden className="size-4" />Ganti kata sandi</Link>}>Akun saya</Judul><Muat d={s}>{(d: any) => d.murid ? <Tab label="Akun saya" awal={location.hash === "#riwayat" ? 1 : 0} tab={[{ n: "Data pribadi", ikon: UserRound, isi: () => <Pribadi d={d} /> }, { n: "Riwayat akademik", ikon: BookMarked, isi: () => <Riwayat /> }]} /> : <div className="bagian mb-6"><Pribadi d={d} /></div>}</Muat></>;
}
function Riwayat() {
  const r = useData("/riwayat-akademik");
  return <Muat d={r}>{(x: any) => x.data.length ? <div className="space-y-8">{x.data.map((s: any) => <section key={s.id}>
    <h2 className="mb-3 rounded-r-xl border-l-4 border-tua bg-pucat px-4 py-3 text-base">Semester {s.nama}</h2>
    {s.belum_mulai && !s.pelajaran.length ? <Kosong>Semester ini belum dimulai.</Kosong> : <Tabel judul={`Nilai semester ${s.nama}`} data={s.pelajaran} kunci={(p: any) => p.nama} kosong="" kolom={[{ j: "Mata pelajaran", utama: true, isi: (p: any) => p.nama }, { j: "Nilai", kanan: true, isi: (p: any) => s.rapor_terbit ? angka(p.nilai) : <Lencana>Menunggu rapor</Lencana> }]} kaki={s.rapor_terbit ? <>Nilai rata-rata: {angka(s.nilai)}</> : <span className="font-normal text-redup">Nilai rata-rata tampil setelah rapor disetujui.</span>} />}
  </section>)}</div> : <Kosong>Belum ada riwayat akademik.</Kosong>}</Muat>;
}
function Pribadi({ d }: { d: any }) {
  const m = d.murid, p = d.pegawai, isi: [LucideIcon, string, string | null | undefined][] = m
    ? [[IdCard, "NIS", d.login_id], [IdCard, "NISN", m.nisn], [IdCard, "NIK", m.nik], [Mail, "Email", emailMurid(m.nis)], [Smartphone, "No. HP", m.no_hp], [VenusAndMars, "Jenis kelamin", KELAMIN[m.jenis_kelamin] ?? m.jenis_kelamin], [Cake, "Tempat, tanggal lahir", [m.tempat_lahir, tanggal(m.tanggal_lahir)].filter(Boolean).join(", ")], [HandHeart, "Agama", m.agama], [MapPin, "Alamat", m.alamat], [Users, "Orang tua/wali", m.nama_wali], [Phone, "Telepon orang tua/wali", m.telepon_wali]]
    : [[Mail, "Email", d.login_id], [Smartphone, "No. HP", p?.telepon], [IdCard, "NIP", p?.nip], [IdCard, "NIK", p?.nik], [HandHeart, "Agama", p?.agama], [UserRound, "Jabatan", p?.jabatan]];
  return <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_2fr]">
    <div className="kartu border-t-2 !border-t-tua text-center"><span aria-hidden className="mx-auto grid size-24 place-items-center rounded-full border-4 border-white bg-tua text-3xl font-bold text-white shadow-[0_0_0_1px_var(--color-garis)]">{inisial(d.nama)}</span><h2 className="mt-4 text-lg">{d.nama}</h2><p className="text-redup">{d.login_id}</p>
      <p className="mt-3 flex flex-wrap justify-center gap-2"><Lencana nada="info">{NAMA_PERAN[d.peran]}</Lencana>{d.kelas && <Lencana nada="baik">{d.kelas.nama}</Lencana>}{d.kelas_wali && <Lencana nada="baik">Wali kelas {d.kelas_wali.nama}</Lencana>}</p>
      {d.kelas && <p className="mt-5"><span className="block text-sm font-semibold">Wali kelas</span><span className="text-redup">{d.kelas.wali ?? "Belum ada"}</span></p>}</div>
    <div className="kartu border-t-2 !border-t-tua"><h2 className="mb-3 text-lg">Data {NAMA_PERAN[d.peran].toLowerCase()}</h2><dl>{isi.map(([Ikon, a, b]) => <div key={a} className="flex flex-wrap gap-x-2 py-2"><dt className="flex items-center gap-3 font-semibold"><Ikon aria-hidden className="size-5 shrink-0 text-tua" />{a}</dt><dd className="min-w-0 text-redup [overflow-wrap:anywhere] max-sm:w-full max-sm:pl-8">{b || "-"}</dd></div>)}</dl></div>
  </div>;
}
