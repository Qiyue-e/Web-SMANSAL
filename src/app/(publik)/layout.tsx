import { KakiSitus, KepalaSitus } from "@/komponen/situs";
export const dynamic = "force-dynamic";
export default function Publik({ children }: { children: React.ReactNode }) { return <><KepalaSitus /><main id="isi">{children}</main><KakiSitus /></>; }
