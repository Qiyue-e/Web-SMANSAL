import { AGAMA } from "@/fitur/identitas";
import type { Medan } from "./ui";
export const JK: [string, string][] = [["L", "Laki-laki"], ["P", "Perempuan"]];
const NIK: Medan = { n: "nik", l: "NIK", ket: "16 digit" }, MEDAN_AGAMA: Medan = { n: "agama", l: "Agama", t: "pilih", pilihan: AGAMA.map((a) => [a, a]) }, NO_HP: Medan = { n: "telepon", l: "No. HP" };
export const MEDAN_MURID: Medan[] = [{ n: "nis", l: "NIS", wajib: true, ket: "Dipakai murid untuk login. Email sekolahnya mengikuti NIS ini." }, { n: "nisn", l: "NISN", ket: "10 digit" }, NIK, { n: "nama_lengkap", l: "Nama lengkap", wajib: true }, { n: "jenis_kelamin", l: "Jenis kelamin", t: "pilih", wajib: true, pilihan: JK }, { n: "tempat_lahir", l: "Tempat lahir" }, { n: "tanggal_lahir", l: "Tanggal lahir", t: "date", wajib: true }, MEDAN_AGAMA, { n: "alamat", l: "Alamat", t: "area", baris: 2 }, { n: "no_hp", l: "No. HP murid" }, { n: "nama_wali", l: "Nama orang tua/wali", wajib: true }, { n: "telepon_wali", l: "Telepon orang tua/wali", wajib: true }];
export const MEDAN_PEGAWAI: Medan[] = [{ n: "nama_lengkap", l: "Nama lengkap", wajib: true }, { n: "email", l: "Email", t: "email", wajib: true, ket: "Dipakai untuk login dan reset kata sandi." }, { n: "nip", l: "NIP" }, { n: "nuptk", l: "NUPTK" }, NIK, MEDAN_AGAMA, { n: "jenis_kelamin", l: "Jenis kelamin", t: "pilih", pilihan: JK }, NO_HP, { n: "jabatan", l: "Jabatan" }];
/** Yang boleh dilengkapi staf di data kepala sekolah. */
export const MEDAN_BIODATA: Medan[] = [NIK, MEDAN_AGAMA, NO_HP];
