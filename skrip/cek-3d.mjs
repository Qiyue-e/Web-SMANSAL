// A3D-06: memastikan nama, durasi, dan ukuran di sekolah.glb sesuai kesepakatan dengan kode.
import { readFileSync, statSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const file = process.argv[2] ?? "public/3d/sekolah.glb", k = JSON.parse(readFileSync("src/tiga-dimensi/kontrak.json", "utf8")), salah = [];
await MeshoptDecoder.ready;
const r = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).read(file)).getRoot();
const nama = new Set(r.listNodes().map((n) => n.getName()));
for (const n of k.objek) if (!nama.has(n)) salah.push(`Objek ${n} tidak ada`);
const anim = new Map(r.listAnimations().map((a) => [a.getName(), Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0]))]));
for (const [n, d] of Object.entries(k.animasi)) { if (!anim.has(n)) salah.push(`Animasi ${n} tidak ada`); else if (Math.abs(anim.get(n) - d) > 0.1) salah.push(`Durasi ${n} ${anim.get(n).toFixed(2)} detik, seharusnya ${d}`); }
const byte = statSync(file).size; if (byte > k.batas.byte) salah.push(`Ukuran ${(byte / 1048576).toFixed(1)} MB melebihi batas`);
const segitiga = r.listNodes().reduce((t, n) => t + (n.getMesh()?.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3, 0) ?? 0), 0); if (segitiga > k.batas.segitiga) salah.push(`${segitiga} segitiga melebihi batas`);
for (const t of r.listTextures()) if (Math.max(...t.getSize()) > k.batas.tekstur) salah.push(`Tekstur ${t.getName()} lebih dari ${k.batas.tekstur} piksel`);
console.log(`${(byte / 1048576).toFixed(2)} MB, ${segitiga} segitiga, ${r.listMeshes().reduce((a, m) => a + m.listPrimitives().length, 0)} panggilan gambar, ${r.listTextures().length} tekstur, ${anim.size} animasi`);
if (salah.length) { console.error(salah.map((s) => ` - ${s}`).join("\n")); process.exit(1); }
console.log("Model 3D sesuai kesepakatan.");
