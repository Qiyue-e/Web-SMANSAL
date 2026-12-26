import type { Metadata } from "next";
import { FormReset } from "@/komponen/form-masuk";
export const metadata: Metadata = { title: "Buat kata sandi baru", referrer: "no-referrer" };
export default async function Reset({ params }: { params: Promise<{ token: string }> }) { return <><h1 className="mb-6 text-2xl">Buat kata sandi baru</h1><FormReset token={(await params).token} /></>; }
