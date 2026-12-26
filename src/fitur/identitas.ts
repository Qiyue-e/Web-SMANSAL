/** Aturan identitas yang dipakai server dan browser. */
const DOMAIN_MURID = "student.smansal.sch.id";
/** Email murid selalu NIS ditambah domain sekolah, jadi ikut berubah kalau NIS diubah. */
export const emailMurid = (nis: string) => `${nis}@${DOMAIN_MURID}`;
/** Murid boleh login dengan NIS atau email sekolahnya. Keduanya menjadi NIS, supaya batas lima kali salah tetap satu hitungan. */
export const idLogin = (isian: string) => { const [nis, domain, lebih] = isian.trim().toLowerCase().split("@"); return domain === DOMAIN_MURID && lebih === undefined && /^\d+$/.test(nis) ? nis : isian.trim().toLowerCase(); };
export const AGAMA = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Khonghucu", "Kepercayaan terhadap Tuhan YME"];
