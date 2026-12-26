"use client";
/** Adegan 3D beranda. File ini dan Three.js baru dimuat setelah halaman tampil (A3D-01). */
import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, Color, LoopOnce, MathUtils, PerspectiveCamera, Quaternion, Vector3, type AnimationAction, type Object3D } from "three";
import kontrak from "./kontrak.json";

const MODEL = "/3d/sekolah.glb", { area } = kontrak, FOV = 38, LEBAR_MIN = 45;
export type Kendali = { gulir: () => number; pembuka: boolean; hitung: (fps: number) => void; siap: () => void; selesaiPembuka: () => void; titik: (t: { kode: string; x: number; y: number } | null) => void };

function Isi({ k }: { k: Kendali }) {
  const { scene, animations } = useGLTF(MODEL, false, true), { camera, size, setDpr, gl } = useThree(), kendali = useRef(k);
  kendali.current = k;
  const a = useMemo(() => {
    const m = new AnimationMixer(scene), ambil = (n: string) => { const c = animations.find((x) => x.name === n); if (!c) throw new Error(`Animasi ${n} tidak ada di model`); return m.clipAction(c); };
    const bendera = ambil("BenderaKibar").play(), gerbang = ambil("GerbangBuka"), panel = Object.fromEntries(["Kelas", "Perpustakaan", "Lab"].map((n) => [n, ambil(`Panel${n}Buka`)])) as Record<string, AnimationAction>;
    for (const x of [gerbang, ...Object.values(panel)]) { x.setLoop(LoopOnce, 1); x.clampWhenFinished = true; x.play(); x.paused = true; }
    // Kamera punya mixer sendiri supaya dua animasinya tidak tercampur.
    const kam = scene.getObjectByName("KameraUtama")!, mk = new AnimationMixer(kam), klip = (n: string) => { const x = mk.clipAction(animations.find((y) => y.name === n)!); x.play(); x.paused = true; x.setEffectiveWeight(0); return x; };
    scene.traverse((o: Object3D) => { o.frustumCulled = o.name !== "Bendera"; });
    return { m, bendera, gerbang, panel, kam, mk, pembuka: klip("KameraPembuka"), keliling: klip("KameraKeliling"), titik: Object.fromEntries(area.map((x) => [x.kode, scene.getObjectByName(`Titik${x.kode}`)!])) };
  }, [scene, animations]);
  const s = useRef({ t: k.pembuka ? 0 : 5, pindah: 1, dari: { p: new Vector3(), q: new Quaternion() }, frame: 0, sejak: 0, lambat: 0, dpr: 1.5, mulai: false, v: new Vector3(), akhir: "" });

  useEffect(() => {
    // Lebar pandang mendatar minimal 45 derajat, juga di layar potret (A3D-03).
    const c = camera as PerspectiveCamera, tegak = 2 * Math.atan(Math.tan(MathUtils.degToRad(LEBAR_MIN) / 2) / (size.width / size.height));
    c.fov = Math.max(FOV, MathUtils.radToDeg(tegak)); c.near = 0.3; c.far = 260; c.updateProjectionMatrix();
  }, [camera, size]);
  useEffect(() => { const c = gl.domElement, putus = (e: Event) => { e.preventDefault(); kendali.current.hitung(-1); }; c.addEventListener("webglcontextlost", putus); return () => c.removeEventListener("webglcontextlost", putus); }, [gl]);

  useFrame((_, d0) => {
    const x = s.current, d = Math.min(d0, 0.1), g = kendali.current.gulir();
    if (!x.mulai) { x.mulai = true; x.sejak = performance.now() + 2000; kendali.current.siap(); } // dua detik pertama tidak dinilai, halaman masih memuat
    const pose = (act: AnimationAction, t: number) => { a.pembuka.setEffectiveWeight(act === a.pembuka ? 1 : 0); a.keliling.setEffectiveWeight(act === a.keliling ? 1 : 0); act.time = t; a.mk.update(0); };
    if (x.t < 5) {
      if (g > 0.002) { // Pengunjung menggulir: pindah halus ke posisi gulir dalam 0,5 detik (A3D-02).
        x.dari.p.copy(camera.position); x.dari.q.copy(camera.quaternion); x.t = 5; x.pindah = 0; kendali.current.selesaiPembuka();
      } else { x.t = Math.min(5, x.t + d); pose(a.pembuka, x.t); if (x.t >= 5) kendali.current.selesaiPembuka(); }
    }
    if (x.t >= 5) pose(a.keliling, MathUtils.clamp(g, 0, 1) * 20 * 0.99999);
    if (x.pindah < 1) { x.pindah = Math.min(1, x.pindah + d / 0.5); const h = x.pindah * x.pindah * (3 - 2 * x.pindah); camera.position.lerpVectors(x.dari.p, a.kam.position, h); camera.quaternion.slerpQuaternions(x.dari.q, a.kam.quaternion, h); }
    else { camera.position.copy(a.kam.position); camera.quaternion.copy(a.kam.quaternion); }

    a.gerbang.time = x.t >= 5 && x.pindah >= 1 ? Math.min(2, a.gerbang.time + d) : MathUtils.clamp(x.t - 1.5, 0, 2);
    const kini = area.find((r) => g >= r.dari && g < r.sampai);
    for (const [n, act] of Object.entries(a.panel)) act.time = MathUtils.clamp(act.time + (kini?.kode === n ? d : -d), 0, 0.9999);
    a.bendera.paused = false; a.m.update(d);

    const o = kini && a.titik[kini.kode];
    if (o) { x.v.setFromMatrixPosition(o.matrixWorld).project(camera); const px = Math.round(((x.v.x + 1) / 2) * 200) / 2, py = Math.round(((1 - x.v.y) / 2) * 200) / 2, id = `${kini.kode}${px}${py}`; if (id !== x.akhir) { x.akhir = id; kendali.current.titik({ kode: kini.kode, x: px, y: py }); } } else if (x.akhir) { x.akhir = ""; kendali.current.titik(null); }

    // Penjaga performa (A3D-05): di bawah 30 fps turunkan resolusi, di bawah 20 fps pindah ke mode ringan.
    const n = performance.now(); if (n >= x.sejak) x.frame++;
    if (n - x.sejak > 4000) { x.frame = 0; x.sejak = n; } // tab baru dibuka lagi
    else if (n - x.sejak >= 2000) { const fps = (x.frame * 1000) / (n - x.sejak); x.frame = 0; x.sejak = n; if (document.visibilityState === "visible") { if (fps < 30 && x.dpr > 1) { x.dpr = 1; setDpr(1); } else if (fps < 20) { if (++x.lambat >= 1) kendali.current.hitung(fps); } else x.lambat = 0; } }
  });
  return <><primitive object={scene} /><ambientLight intensity={1.5} /><directionalLight position={[-30, 60, 35]} intensity={2.4} /></>;
}
const LANGIT = new Color("#cfeaf5");
/** flat mematikan tone mapping, supaya warna bake sama dengan gambar diam dari Blender. */
export default function Adegan({ k, jalan }: { k: Kendali; jalan: boolean }) {
  return <Canvas flat dpr={[1, 1.5]} frameloop={jalan ? "always" : "never"} gl={{ antialias: true, powerPreference: "high-performance" }} scene={{ background: LANGIT }} camera={{ fov: FOV, near: 0.3, far: 260 }} aria-hidden="true" tabIndex={-1}><Isi k={k} /></Canvas>;
}
