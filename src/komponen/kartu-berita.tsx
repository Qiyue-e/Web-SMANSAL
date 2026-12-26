import Image from "next/image";
import Link from "next/link";
import { tanggalPanjang } from "@/fitur/inti/waktu";
export const KartuBerita = ({ b }: { b: { slug: string; judul: string; ringkasan: string; gambar_file_id: string | null; teks_alternatif: string | null; terbit_at: Date | null } }) => (
  <article className="group relative">
    {b.gambar_file_id ? <Image src={`/api/publik/file/${b.gambar_file_id}`} alt={b.teks_alternatif ?? ""} width={640} height={440} className="aspect-[16/11] w-full rounded-lg bg-pucat object-cover object-top" /> : <div className="aspect-[16/11] rounded-lg bg-pucat" />}
    <p className="mt-3 text-sm text-redup">{b.terbit_at && tanggalPanjang(b.terbit_at)}</p>
    <h3 className="mt-1 text-lg group-hover:text-tua"><Link href={`/berita/${b.slug}`} className="after:absolute after:inset-0">{b.judul}</Link></h3>
    <p className="mt-2 line-clamp-3 text-redup">{b.ringkasan}</p>
  </article>
);
