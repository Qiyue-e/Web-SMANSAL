"use client";
import { QrCode, ScanLine } from "lucide-react";
import QRCode from "qrcode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hariTanggal, kirim, useData, usePantau, type GalatApi } from "./alat";
import { Jendela, Pesan } from "./ui";

/** Digambar sebagai SVG supaya tajam di proyektor. Tepi putih selebar empat kotak wajib ada supaya kamera mengenalinya. */
function Gambar({ isi }: { isi: string }) {
  const { n, d } = useMemo(() => { const m = QRCode.create(isi, { errorCorrectionLevel: "M" }).modules; let d = ""; for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x} ${y}h1v1h-1z`; return { n: m.size, d }; }, [isi]);
  return <svg role="img" aria-label="Kode QR absensi" viewBox={`-4 -4 ${n + 8} ${n + 8}`} shapeRendering="crispEdges" className="mx-auto w-full max-w-md"><rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#000" /></svg>;
}
/** Menutup dan membuka QR harus berurutan. Tanpa antrean, penutupan yang terlambat tiba bisa mematikan QR yang baru dibuka. */
let antrean: Promise<unknown> = Promise.resolve();
const urut = <T,>(f: () => Promise<T>): Promise<T> => { const p = antrean.then(f, f); antrean = p.catch(() => {}); return p; };
type Sesi = { kode: string; hadir: number; jumlah: number; belum: { murid_id: string; nama: string }[] };
/** Untuk guru. QR baru dibuat setelah tombolnya ditekan, dan mati saat jendelanya ditutup. */
export function QrGuru({ id, berubah }: { id: string; berubah: () => unknown }) {
  const d = useData<{ data: any[] }>(`/pelajaran/${id}/jurnal`), [pilih, setPilih] = useState<string | null>(null), [tampil, setTampil] = useState<string | null>(null), data = (d.data?.data ?? []).filter((p) => p.status !== "tidak_terlaksana"), alamat = (p: any) => `${p.jadwal_id}/${p.tanggal}`;
  if (!data.length) return null;
  const kini = data.find((p) => alamat(p) === pilih) ?? data[0], nama = `${hariTanggal(kini.tanggal)}, ${kini.jam_mulai}–${kini.jam_selesai}`;
  return <div className="mb-6 flex flex-wrap items-end gap-3"><label className="block min-w-0 max-w-full"><span className="mb-1 block font-semibold">Pertemuan</span><select className="isian" value={alamat(kini)} onChange={(e) => setPilih(e.target.value)}>{data.map((p) => <option key={alamat(p)} value={alamat(p)}>{hariTanggal(p.tanggal)}, {p.jam_mulai}–{p.jam_selesai}{p.status === "belum" ? "" : " (sudah diabsen)"}</option>)}</select></label>
    <button type="button" className="tombol" onClick={() => setTampil(alamat(kini))}><QrCode aria-hidden className="size-5" />Tampilkan QR absensi</button>
    <Jendela judul="QR absensi" lebar="max-w-3xl" buka={!!tampil} tutup={() => { setTampil(null); void d.muat(); void berubah(); }}>{tampil && <Layar kunci={tampil} nama={nama} />}</Jendela></div>;
}
function Layar({ kunci, nama }: { kunci: string; nama: string }) {
  const [s, setS] = useState<Sesi | null>(null), [galat, setGalat] = useState<GalatApi | null>(null), hidup = useRef(true), [proses, setProses] = useState(false);
  const muat = useCallback(async (mulai = false) => { try { const x = await urut(() => kirim<Sesi>("POST", `/jurnal/${kunci}/qr`, { mulai })); if (hidup.current) { setS(x); setGalat(null); } } catch (e) { if (hidup.current) { setGalat(e as GalatApi); if ((e as GalatApi).kode !== "KONEKSI") setS(null); } } }, [kunci]);
  useEffect(() => {
    hidup.current = true; void muat(true); const t = setInterval(() => void muat(), 4000);
    return () => { hidup.current = false; clearInterval(t); void urut(() => kirim("DELETE", `/jurnal/${kunci}/qr`)).catch(() => {}); };
  }, [kunci, muat]);
  const tandai = async () => { setProses(true); try { await kirim("PATCH", `/jurnal/${kunci}`, { murid: s!.belum.map((m) => ({ murid_id: m.murid_id, status: "alpa" })) }); await muat(); } catch (e) { setGalat(e as GalatApi); } finally { setProses(false); } };
  return <><p className="mb-4 text-redup">{nama}. Minta murid membuka tab Peserta di pelajaran ini, lalu menekan Scan QR absensi. QR berganti sendiri dan mati saat jendela ini ditutup.</p><Pesan galat={galat} />
    {s ? <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]"><Gambar isi={s.kode} /><div><p role="status" className="text-2xl font-bold tabular-nums">{s.hadir} dari {s.jumlah} hadir</p>{s.belum.length ? <><p className="mb-1 mt-4 font-semibold">Belum diabsen ({s.belum.length})</p><ul tabIndex={0} aria-label="Belum diabsen" className="max-h-56 overflow-y-auto rounded-lg border border-garis px-3 py-2">{s.belum.map((m) => <li key={m.murid_id}>{m.nama}</li>)}</ul><button type="button" className="tombol-2 mt-3" disabled={proses} onClick={tandai}>Tandai {s.belum.length} murid ini tanpa alasan</button></> : <p className="mt-4 font-medium text-baik">Semua murid sudah diabsen.</p>}</div></div> : !galat && <p role="status">Menyiapkan QR</p>}</>;
}

/** Untuk murid. Tidak menampilkan apa pun selama guru belum memunculkan QR. */
export function PindaiQr({ id }: { id: string }) {
  const d = useData(`/pelajaran/${id}/qr`), [buka, setBuka] = useState(false), [hadir, setHadir] = useState(false);
  usePantau(d.muat, 4);
  // Selama QR tampil, status dari server yang dipakai, supaya pertemuan berikutnya bisa dipindai lagi.
  if (d.data?.aktif ? d.data.status === "hadir" : hadir) return <p role="status" className="mb-6 rounded-lg bg-baik-pucat px-4 py-3 font-semibold text-baik">Anda sudah tercatat hadir.</p>;
  if (d.data?.aktif && d.data.status && !buka) return <p className="mb-6 rounded-lg bg-pucat px-4 py-3">Guru sudah mengisi absensi Anda: {SEBUTAN[d.data.status]}.</p>;
  if (!d.data?.aktif && !buka) return null;
  return <div className="mb-6"><button type="button" className="tombol" onClick={() => setBuka(true)}><ScanLine aria-hidden className="size-5" />Scan QR absensi</button>
    <Jendela judul="Scan QR absensi" buka={buka} tutup={() => { setBuka(false); void d.muat(); }}>{buka && <Kamera kirimKode={async (kode) => { await kirim("POST", `/pelajaran/${id}/qr`, { kode }); setHadir(true); await d.muat(); setBuka(false); }} />}</Jendela></div>;
}
const SEBUTAN: Record<string, string> = { izin: "izin", sakit: "sakit", alpa: "tanpa alasan" };
const MASALAH: Record<string, string> = { NotAllowedError: "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi.", NotFoundError: "Kamera tidak ditemukan di perangkat ini. Minta guru mengabsen Anda.", NotReadableError: "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi." };
function Kamera({ kirimKode }: { kirimKode: (kode: string) => Promise<void> }) {
  const v = useRef<HTMLVideoElement>(null), [pesan, setPesan] = useState<string | null>(null), [siap, setSiap] = useState(false), kirimAkhir = useRef(kirimKode);
  useEffect(() => { kirimAkhir.current = kirimKode; }, [kirimKode]);
  useEffect(() => {
    let jalan = true, aliran: MediaStream | null = null, t: ReturnType<typeof setTimeout>, terakhir = "";
    void (async () => {
      // Browser hanya memberi akses kamera di alamat https (atau localhost).
      if (!navigator.mediaDevices?.getUserMedia) return setPesan("Browser ini tidak bisa membuka kamera di alamat ini. Pakai alamat https sekolah, atau minta guru mengabsen Anda.");
      try {
        const [{ default: jsQR }, s] = await Promise.all([import("jsqr"), navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })]);
        aliran = s; if (!jalan || !v.current) return s.getTracks().forEach((x) => x.stop());
        v.current.srcObject = s; await v.current.play(); setSiap(true);
        const kanvas = document.createElement("canvas"), g = kanvas.getContext("2d", { willReadFrequently: true })!;
        const lihat = async () => {
          const e = v.current; if (!jalan || !e) return;
          if (e.videoWidth) {
            const skala = Math.min(1, 720 / e.videoWidth); kanvas.width = Math.round(e.videoWidth * skala); kanvas.height = Math.round(e.videoHeight * skala); g.drawImage(e, 0, 0, kanvas.width, kanvas.height);
            const kode = jsQR(g.getImageData(0, 0, kanvas.width, kanvas.height).data, kanvas.width, kanvas.height, { inversionAttempts: "dontInvert" })?.data;
            // Kode yang sudah ditolak tidak dikirim berulang. Pemindaian berlanjut sampai QR berganti.
            if (kode && kode !== terakhir) { terakhir = kode; try { await kirimAkhir.current(kode); return; } catch (x) { if (jalan) setPesan((x as GalatApi).pesan ?? "Absensi gagal dikirim. Coba lagi."); if ((x as GalatApi).kode === "KONEKSI") terakhir = ""; } }
          }
          if (jalan) t = setTimeout(lihat, 180);
        };
        void lihat();
      } catch (e) { if (jalan) setPesan(MASALAH[(e as Error).name] ?? "Kamera tidak bisa dibuka. Coba lagi, atau minta guru mengabsen Anda."); }
    })();
    return () => { jalan = false; clearTimeout(t); aliran?.getTracks().forEach((x) => x.stop()); };
  }, []);
  return <><p className="mb-3 text-redup">Arahkan kamera ke QR di layar guru.</p><div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-gelap"><video ref={v} muted playsInline aria-label="Tampilan kamera" className={`size-full object-cover ${siap ? "" : "hidden"}`} />{!siap && !pesan && <p role="status" className="text-white">Membuka kamera</p>}</div>{pesan && <p role="alert" className="mt-3 rounded-lg bg-bahaya-pucat px-4 py-3 font-semibold text-bahaya">{pesan}</p>}</>;
}
