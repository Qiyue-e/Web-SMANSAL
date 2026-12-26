import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
export const metadata: Metadata = { robots: { index: false } };
export default function Masuk({ children }: { children: React.ReactNode }) {
  return (
    <main className="portal gerbang relative isolate grid min-h-dvh place-items-center px-4 py-8 lg:justify-items-end lg:px-[8vw]">
      <picture className="fixed inset-0 -z-20"><source media="(orientation: portrait)" srcSet="/3d/gedung-potret.webp" /><img src="/3d/gedung-lanskap.webp" alt="" className="size-full object-cover" /></picture>
      <div aria-hidden className="selubung fixed inset-0 -z-10" />
      <div className="kartu-masuk w-full max-w-md p-6 sm:p-8"><Link href="/" className="mb-6 flex w-fit items-center gap-3 rounded-full font-bold leading-tight"><span className="grid size-13 place-items-center rounded-full bg-white shadow-lg"><Image src="/logo.webp" alt="" width={44} height={46} className="h-10 w-auto" priority /></span><span>SMAN 1 Cikeusal<span className="block text-sm font-medium text-redup">Portal sekolah</span></span></Link>{children}</div>
    </main>
  );
}
