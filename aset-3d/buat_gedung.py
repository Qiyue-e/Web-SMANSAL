"""Membuat model gedung SMAN 1 Cikeusal di Blender (PRD bagian 7).

Pakai Blender 5.3 atau modul bpy:
    python aset-3d/buat_gedung.py pratinjau   gambar cepat tanpa bake, untuk memeriksa bentuk
    python aset-3d/buat_gedung.py lengkap     bake tekstur, animasi, gedung-sekolah.blend, dan sekolah-mentah.glb
Denah diukur dari citra satelit: x ke timur, y ke selatan, dalam meter.
"""
import math, os, random, sys
import bpy
from mathutils import Matrix, Quaternion, Vector

DI = os.path.dirname(os.path.abspath(__file__))
MODE = sys.argv[-1] if sys.argv[-1] in ("pratinjau", "lengkap") else "lengkap"
SEMENTARA = os.environ.get("KELUARAN_3D", DI)
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
sc.frame_start, sc.frame_end = 0, 600
kol = bpy.data.collections.new("EKSPOR")
sc.collection.children.link(kol)

# Putar denah supaya jalan raya ada di sisi -Y dan gerbang di titik (0, 0).
GERBANG, SUDUT = Vector((46.0, -62.0)), math.radians(129.3)
ROT = Matrix.Rotation(SUDUT, 2)
def P(x, y): return ROT @ (Vector((x, -y)) - GERBANG)

BLOK = {
    "A": ([(63.2, 42.7), (90.6, 62.4), (84.6, 69.2), (58.6, 49.6)], 1, "gelap"),
    "B": ([(82.4, 40.7), (123.4, 44.8), (120.5, 57.3), (81.7, 53.3)], 1, "gelap"),
    "C": ([(96.2, 59.8), (120.5, 79.5), (113.7, 90.6), (88.9, 72.6)], 2, "gelap"),
    "D": ([(135, 48.7), (145.3, 53), (124.8, 79.5), (114.5, 74.4)], 1, "genting"),
    "E": ([(36.8, 82.9), (90.6, 123.9), (83.8, 132.5), (30.8, 91.5)], 1, "gelap"),
    "F": ([(100.9, 85.5), (114.5, 91.5), (90.6, 123.1), (82.1, 114.5)], 1, "genting"),
}
KANOPI = {"G": [(67.5, 62.4), (75.2, 67.5), (59.8, 93.2), (49.6, 85.5)], "H": [(125.6, 78.6), (135.9, 83.8), (125.6, 99.1), (115.4, 95.7)]}
LAPANGAN = [(87.2, 75.2), (102.6, 85.5), (86.3, 107.7), (70.9, 96.6)]
def tengah(p): return sum((P(*q) for q in p), Vector((0, 0))) / len(p)
def persegi(p):
    """Persegi panjang terdekat: pusat, arah panjang, panjang, lebar."""
    q = [P(*a) for a in p]
    s = [((q[1] - q[0]) + (q[2] - q[3])) / 2, ((q[2] - q[1]) + (q[3] - q[0])) / 2]
    s.sort(key=lambda v: -v.length)
    return tengah(p), s[0].normalized(), s[0].length, s[1].length
PUSAT = tengah(LAPANGAN)

# ---------------------------------------------------------------- warna dan pembuat mesh
def warna(h): return tuple(((c / 255) / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in bytes.fromhex(h)) + (1,)
WARNA = {k: warna(v) for k, v in {
    "putih": "F2F5F5", "biru": "3F8FC4", "birutua": "2A6A9C", "gelap": "4B5358", "genting": "A4553F", "kaca": "6E97A6", "kusen": "F7F9F9", "kayu": "B98A4E", "pintu": "E2B45E",
    "lantai": "D9DDDA", "semen": "C7C9C2", "aspal": "7D8386", "tanah": "D8CDB4", "rumput": "8DB26B", "rumput2": "7BA35C", "hijau": "57A978", "birulap": "3C7DC0", "kuning": "EDC23F", "marun": "8A3540",
    "garis": "FFFFFF", "daun": "4F8B4A", "daun2": "3F7741", "batang": "7A5B40", "papan": "2F5D50", "meja": "C98F4F", "logam": "9AA5AA", "merah": "D32A2F", "buku1": "C2483E", "buku2": "2F6EA5", "buku3": "E0A93B", "buku4": "4E8F62", "krem": "EFE6D2", "batubata": "B4634A"}.items()}
MAT = {}
def mat(n):
    if n not in MAT:
        m = bpy.data.materials.new("M_" + n); m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = WARNA[n]; b.inputs["Roughness"].default_value = 0.85
        MAT[n] = m
    return MAT[n]
class Mesh:
    def __init__(s): s.v, s.f, s.m, s.nama = [], [], [], []
    def sisi(s, titik, w):
        i = len(s.v); s.v += [tuple(t) for t in titik]; s.f.append(tuple(range(i, i + len(titik))))
        if w not in s.nama: s.nama.append(w)
        s.m.append(s.nama.index(w))
    def kotak(s, T, a, b, w, buang=()):
        """Balok dari sudut a ke b dalam koordinat lokal T. buang: sisi yang tidak terlihat."""
        x0, y0, z0 = a; x1, y1, z1 = b
        S = {"-z": [(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], "+z": [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], "-y": [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], "+y": [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], "-x": [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], "+x": [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]}
        for k, q in S.items():
            if k not in buang: s.sisi([T @ Vector(t) for t in q], w)
    def jadi(s, nama, asal=None):
        me = bpy.data.meshes.new(nama); o = Vector(asal or (0, 0, 0))
        me.from_pydata([tuple(Vector(v) - o) for v in s.v], [], s.f)
        for n in s.nama: me.materials.append(mat(n))
        for p, i in zip(me.polygons, s.m): p.material_index = i
        me.validate(); ob = bpy.data.objects.new(nama, me); ob.location = o; kol.objects.link(ob); return ob
def T2(pusat, arah, z=0): a = math.atan2(arah.y, arah.x); return Matrix.Translation((pusat.x, pusat.y, z)) @ Matrix.Rotation(a, 4, "Z")

# ---------------------------------------------------------------- gedung
G = Mesh(); PANEL, RUANG = {}, {}
TINGGI, SELASAR = 3.5, 2.0
ISI = {"E": "Kelas", "F": "Perpustakaan", "C": "Lab"}
def blok(nama, titik, lantai, atap):
    c, u, L, W = persegi(titik)
    n = Vector((-u.y, u.x))
    if (PUSAT - c).dot(n) > 0: u = -u; n = -n   # selasar (sisi -y lokal) menghadap lapangan
    T = T2(c, u); h = TINGGI * lantai; y0, y1, ym = -W / 2, W / 2, -W / 2 + SELASAR; nr = max(1, round(L / 7.6)); r = L / nr
    urut = sorted(range(nr), key=lambda i: ((T @ Vector((-L / 2 + (i + .5) * r, y0, 0))).to_2d() - PUSAT).length)
    dekat = (urut[1] if nama == "C" else urut[0]) if nama in ISI else -1   # Blok C: hindari ring basket
    G.kotak(T, (-L / 2 - .3, y0 - .3, 0), (L / 2 + .3, y1 + .3, .3), "semen", ("-z",))
    for lt in range(lantai):
        z = .3 + lt * TINGGI; za = z + TINGGI
        if lt: G.kotak(T, (-L / 2, y0, z - .15), (L / 2, ym, z), "biru")
        for s, x in (("-x", -L / 2), ("+x", L / 2)): G.kotak(T, (min(x, x * .985), ym, z), (max(x, x * .985), y1, za), "putih", ("-z", "+z")); G.kotak(T, (x - .02 if s == "-x" else x, ym, z), (x if s == "-x" else x + .02, y1, z + .9), "biru", ("-z",))
        G.kotak(T, (-L / 2, y1 - .15, z), (L / 2, y1, za), "putih", ("-z", "+z")); G.kotak(T, (-L / 2, y1, z), (L / 2, y1 + .02, z + .9), "biru", ("-z", "-y"))
        for i in range(nr):
            a, b = -L / 2 + i * r, -L / 2 + (i + 1) * r; buka = i == dekat and lt == 0; M = Mesh() if buka else G
            M.kotak(T, (a, ym, z), (b, ym + .12, za), "putih", ("-z", "+z")); M.kotak(T, (a, ym - .02, z), (b, ym, z + .9), "biru", ("-z", "+y"))
            M.kotak(T, (a + .45, ym - .06, z), (a + 1.5, ym, z + 2.2), "pintu", ("-z", "+y")); M.kotak(T, (a + .45, ym - .05, z + 2.3), (a + 1.5, ym, z + 2.85), "kayu", ("+y",))
            k = (r - 2.4) / 3
            for j in range(3):
                p = a + 2 + j * k
                M.kotak(T, (p, ym - .05, z + 1), (p + k - .25, ym, z + 2.2), "kusen", ("+y",)); M.kotak(T, (p + .08, ym - .07, z + 1.08), (p + k / 2 - .16, ym - .05, z + 2.12), "kaca", ("+y",)); M.kotak(T, (p + k / 2 - .08, ym - .07, z + 1.08), (p + k - .33, ym - .05, z + 2.12), "kaca", ("+y",)); M.kotak(T, (p, ym - .05, z + 2.3), (p + k - .25, ym, z + 2.85), "kayu", ("+y",))
            for j in range(3): p = a + 1 + j * (r - 1) / 3; G.kotak(T, (p, y1, z + 1.5), (p + 1.5, y1 + .05, z + 2.6), "kaca", ("-y",))
            if buka: PANEL[ISI[nama]] = (M, T, r); RUANG[ISI[nama]] = (T, a, b, ym, min(y1, ym + 7.2), z)
            for x in ([a, b] if i == nr - 1 else [a]):
                G.kotak(T, (x - .16, y0, z), (x + .16, y0 + .32, za), "biru", ("-z", "+z"))
        if lt:
            G.kotak(T, (-L / 2, y0, z + .95), (L / 2, y0 + .08, z + 1.05), "biru"); G.kotak(T, (-L / 2, y0 + .02, z), (L / 2, y0 + .06, z + .2), "putih")
            for q in range(int(L / .6)): x = -L / 2 + .3 + q * .6; G.kotak(T, (x, y0 + .02, z + .2), (x + .06, y0 + .06, z + .95), "putih", ("-z", "+z"))
    z, o = .3 + h, .7; t = W * .27
    G.kotak(T, (-L / 2 - o, y0 - o, z), (L / 2 + o, y1 + o, z + .28), "birutua" if lantai == 2 else "biru")
    a = [(-L / 2 - o, y0 - o), (L / 2 + o, y0 - o), (L / 2 + o, y1 + o), (-L / 2 - o, y1 + o)]; b = z + .28; m1, m2 = Vector((-L / 2 - o, 0, b + t)), Vector((L / 2 + o, 0, b + t)); q = [Vector((*i, b)) for i in a]
    for sisi, w in (([q[0], q[1], m2, m1], atap), ([q[2], q[3], m1, m2], atap), ([q[1], q[2], m2], "putih"), ([q[3], q[0], m1], "putih")): G.sisi([T @ i for i in sisi], w)
    G.kotak(T, (-L / 2 - o, -.18, b + t - .06), (L / 2 + o, .18, b + t + .1), atap)
for n, (t, l, a) in BLOK.items(): blok(n, t, l, a)
for n, t in KANOPI.items():
    c, u, L, W = persegi(t); T = T2(c, u)
    for i in range(5):
        for y in (-W / 2 + .3, W / 2 - .3): x = -L / 2 + .4 + i * (L - .8) / 4; G.kotak(T, (x - .08, y - .08, 0), (x + .08, y + .08, 4.2), "logam", ("-z", "+z"))
    G.sisi([T @ Vector(v) for v in ((-L / 2, -W / 2, 4.2), (L / 2, -W / 2, 4.2), (L / 2, 0, 5.4), (-L / 2, 0, 5.4))], "kusen"); G.sisi([T @ Vector(v) for v in ((-L / 2, 0, 5.4), (L / 2, 0, 5.4), (L / 2, W / 2, 4.2), (-L / 2, W / 2, 4.2))], "kusen")
    G.sisi([T @ Vector(v) for v in ((-L / 2, 0, 5.35), (L / 2, 0, 5.35), (L / 2, -W / 2, 4.15), (-L / 2, -W / 2, 4.15))], "putih"); G.sisi([T @ Vector(v) for v in ((-L / 2, W / 2, 4.15), (L / 2, W / 2, 4.15), (L / 2, 0, 5.35), (-L / 2, 0, 5.35))], "putih")

# Serambi masuk beratap limasan dengan papan nama, di ujung Blok E dekat jalan.
cE, uE, LE, WE = persegi(BLOK["E"][0]); depan = min((cE + uE * LE / 2, cE - uE * LE / 2), key=lambda v: v.y)
I = Matrix.Translation((depan.x, depan.y - 1.2, 0))
for x in (-5, 5):
    for y in (-2.6, 2.2): G.kotak(I, (x - .25, y - .25, 0), (x + .25, y + .25, 5.2), "biru", ("-z", "+z"))
G.kotak(I, (-6, -4.1, 5.1), (6, 3, 6.3), "putih"); G.kotak(I, (-6.05, -4.15, 5.1), (6.05, 3.05, 5.25), "biru")
q = [Vector(v) for v in ((-6.6, -4.35, 6.3), (6.6, -4.35, 6.3), (6.6, 3.6, 6.3), (-6.6, 3.6, 6.3))]; m1, m2 = Vector((-3, -.2, 8.7)), Vector((3, -.2, 8.7))
for s in ([q[0], q[1], m2, m1], [q[1], q[2], m2], [q[2], q[3], m1, m2], [q[3], q[0], m1]): G.sisi([I @ v for v in s], "gelap")
bpy.ops.object.text_add(); tx = bpy.context.object; tx.data.body = "SMAN 1 CIKEUSAL"; tx.data.size = .98; tx.data.align_x = "CENTER"; tx.data.align_y = "CENTER"; tx.data.resolution_u = 2; tx.data.extrude = 0
tx.matrix_world = I @ Matrix.Translation((0, -4.17, 5.74)) @ Matrix.Rotation(math.pi / 2, 4, "X"); dg = bpy.context.evaluated_depsgraph_get(); tm = tx.evaluated_get(dg).to_mesh()
for p in tm.polygons: G.sisi([tx.matrix_world @ tm.vertices[i].co for i in p.vertices], "birutua")
bpy.data.objects.remove(tx)

# ---------------------------------------------------------------- isi ruangan
def ruang(nama):
    T, a, b, y0, y1, z = RUANG[nama]; M = Mesh(); w = {"Kelas": "krem", "Perpustakaan": "putih", "Lab": "lantai"}[nama]; y0 += .14; y1 -= .17; h = z + TINGGI - .02; e = z + .02
    M.kotak(T, (a, y0, z), (b, y1, e), "lantai", ("-z", "-x", "+x", "-y", "+y"))
    M.sisi([T @ Vector(v) for v in ((b, y1, z), (a, y1, z), (a, y1, h), (b, y1, h))][::-1], w); M.sisi([T @ Vector(v) for v in ((a, y1, z), (a, y0, z), (a, y0, h), (a, y1, h))][::-1], w); M.sisi([T @ Vector(v) for v in ((b, y0, z), (b, y1, z), (b, y1, h), (b, y0, h))][::-1], w)
    M.sisi([T @ Vector(v) for v in ((a, y0, h), (b, y0, h), (b, y1, h), (a, y1, h))][::-1], "putih")
    if nama == "Kelas":
        M.kotak(T, (a + 1.2, y1 - .1, z + 1), (b - 1.2, y1, z + 2.3), "putih", ("+y",)); M.kotak(T, (a + 1.3, y1 - .12, z + 1.1), (b - 1.3, y1 - .1, z + 2.2), "papan", ("+y",))
        for i in range(4):
            for j in range(4):
                x = a + 1 + i * (b - a - 2) / 3.6; y = y0 + .7 + j * (y1 - y0 - 3) / 3.2
                M.kotak(T, (x, y, e + .7), (x + 1.1, y + .5, e + .76), "meja")
                for p in (0, 1.04): M.kotak(T, (x + p, y, e), (x + p + .06, y + .5, e + .7), "kayu", ("-z", "+z"))
                for p in (.08, .6): M.kotak(T, (x + p, y - .5, e + .42), (x + p + .42, y - .1, e + .46), "biru"); M.kotak(T, (x + p, y - .5, e + .46), (x + p + .42, y - .46, e + .9), "biru"); M.kotak(T, (x + p + .16, y - .34, e), (x + p + .26, y - .24, e + .42), "logam", ("-z", "+z"))
        M.kotak(T, (b - 2.4, y1 - 1.5, e), (b - 1, y1 - .9, e + .78), "kayu", ("-z",))
    elif nama == "Perpustakaan":
        def rak(x, y, n, putar=False):
            R = T @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi / 2 if putar else 0, 4, "Z")
            M.kotak(R, (0, 0, e), (n, .06, e + 2.2), "kayu", ("-z",))
            for s in range(5): M.kotak(R, (0, -.32, e + .1 + s * .5), (n, 0, e + .14 + s * .5), "kayu", ("+y",))
            for s in range(4):
                p = .05
                while p < n - .2: t = random.uniform(.05, .13); hb = random.uniform(.28, .4); M.kotak(R, (p, -.27, e + .14 + s * .5), (p + t, -.04, e + .14 + s * .5 + hb), random.choice(["buku1", "buku2", "buku3", "buku4", "krem"]), ("-z", "+y")); p += t + (.25 if random.random() < .12 else .012)
        rak(a + .2, y1 - .08, b - a - .4)
        for i in range(2): rak(a + 1.1 + i * 2.6, y1 - 2.1, 2.0)
        for i in range(2):
            x = a + 1.2 + i * 3; y = y0 + 1.1; M.kotak(T, (x, y, e + .7), (x + 2, y + .9, e + .77), "meja")
            for p in (.05, 1.87): M.kotak(T, (x + p, y + .1, e), (x + p + .08, y + .8, e + .7), "kayu", ("-z", "+z"))
            for p in (.25, 1.2):
                for q in (-.5, 1.05): M.kotak(T, (x + p, y + q, e), (x + p + .45, y + q + .4, e + .45), "biru", ("-z",))
            M.kotak(T, (x + .4, y + .25, e + .77), (x + .75, y + .5, e + .8), "buku1"); M.kotak(T, (x + 1.2, y + .4, e + .77), (x + 1.5, y + .65, e + .83), "buku2")
    else:
        M.kotak(T, (a + .3, y1 - .5, e), (b - .3, y1 - .05, e + .9), "putih", ("-z", "+y")); M.kotak(T, (a + .3, y1 - .55, e + .9), (b - .3, y1 - .05, e + .96), "gelap", ("+y",)); M.kotak(T, (a + .6, y1 - .4, z + 1.7), (b - .6, y1 - .05, z + 2.6), "kaca", ("+y",))
        for i in range(2):
            for j in range(2):
                x = a + .9 + i * (b - a) / 2.05; y = y0 + 1 + j * 2.7; M.kotak(T, (x, y, e), (x + 2.3, y + 1, e + .85), "biru", ("-z",)); M.kotak(T, (x - .08, y - .08, e + .85), (x + 2.38, y + 1.08, e + .92), "putih")
                M.kotak(T, (x + .3, y + .3, e + .92), (x + .55, y + .6, e + .97), "gelap"); M.kotak(T, (x + .4, y + .5, e + .97), (x + .47, y + .57, e + 1.3), "logam"); M.kotak(T, (x + .36, y + .3, e + 1.22), (x + .5, y + .55, e + 1.32), "logam")
                for p, wn in ((1.2, "hijau"), (1.45, "buku1"), (1.7, "kuning")): M.kotak(T, (x + p, y + .4, e + .92), (x + p + .12, y + .52, e + 1.15), wn)
                for p in (.4, 1.5): M.kotak(T, (x + p, y - .55, e), (x + p + .35, y - .2, e + .55), "kayu", ("-z",))
    return M.jadi("Interior" + nama)

# ---------------------------------------------------------------- lingkungan
K = Mesh(); nol = Matrix.Identity(4)
def datar(titik, z, w): K.sisi([(v.x, v.y, z) for v in titik], w)
K.kotak(nol, (-75, -26, -.4), (85, 118, -.02), "rumput", ("-z",))
K.kotak(nol, (-75, -14.5, -.02), (85, -7.5, .02), "aspal", ("-z",))
for i in range(-9, 11): K.kotak(nol, (i * 8, -11.1, .02), (i * 8 + 3.4, -10.95, .03), "garis", ("-z",))
ujung = [q for t, *_ in BLOK.values() for q in map(lambda s: P(*s), t)]; X0, X1, Y1 = min(v.x for v in ujung) - 3, max(v.x for v in ujung) + 3, max(v.y for v in ujung) + 4
K.kotak(nol, (X0, 0, -.02), (X1, Y1, .04), "tanah", ("-z",)); K.kotak(nol, (-4.2, -7.5, -.02), (4.2, 26, .06), "semen", ("-z",))
cl, ul, Ll, Wl = persegi(LAPANGAN); TL = T2(cl, ul)
K.kotak(TL, (-Ll / 2 - 1.2, -Wl / 2 - 1.2, 0), (Ll / 2 + 1.2, Wl / 2 + 1.2, .08), "marun", ("-z",)); K.kotak(TL, (-Ll / 2, -Wl / 2, .08), (Ll / 2, Wl / 2, .1), "hijau", ("-z",))
def cakram(cx, cy, r, z, w, a0=0, a1=2 * math.pi, dalam=0, n=28):
    t = [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]; d = [(cx + dalam * math.cos(a0 + (a1 - a0) * i / n), cy + dalam * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    for i in range(n): K.sisi([TL @ Vector((*v, z)) for v in ((d[i], t[i], t[i + 1], d[i + 1]) if dalam else ((cx, cy), t[i], t[i + 1]))], w)
for s in (-1, 1):
    a = (-math.pi / 2, math.pi / 2) if s < 0 else (math.pi / 2, 3 * math.pi / 2)
    cakram(s * Ll / 2, 0, 8.2, .11, "kuning", *a); cakram(s * Ll / 2, 0, 7.2, .12, "birulap", *a); cakram(s * Ll / 2, 0, 2.6, .13, "marun", *a)
cakram(0, 0, 2.6, .11, "marun"); cakram(0, 0, 2.72, .125, "garis", dalam=2.6)
def garis(a, b, z=.135): K.kotak(TL, (a[0], a[1], z - .01), (b[0], b[1], z), "garis", ("-z", "-x", "+x", "-y", "+y"))
x, y = Ll / 2 - .5, Wl / 2 - .5
for a, b in (((-x, -y), (x, -y + .1)), ((-x, y - .1), (x, y)), ((-x, -y), (-x + .1, y)), ((x - .1, -y), (x, y)), ((-.05, -y), (.05, y)), ((-x, -3), (-x + 5.8, -2.9)), ((-x, 2.9), (-x + 5.8, 3)), ((-x + 5.7, -3), (-x + 5.8, 3)), ((x - 5.8, -3), (x, -2.9)), ((x - 5.8, 2.9), (x, 3)), ((x - 5.8, -3), (x - 5.7, 3))): garis(a, b)
for s in (-1, 1):
    p = s * (Ll / 2 + .6); d = -s
    K.kotak(TL, (p - .15, -.15, .1), (p + .15, .15, 3.6), "marun", ("-z",)); K.kotak(TL, (min(p, p + d * 1.4), -.06, 3.3), (max(p, p + d * 1.4), .06, 3.45), "garis"); K.kotak(TL, (p + d * 1.4 - .04, -.9, 2.8), (p + d * 1.4 + .04, .9, 3.9), "hijau"); K.kotak(TL, (p + d * 1.4 - .05, -.95, 2.75), (p + d * 1.4 + .05, .95, 2.82), "garis")
    cakramz = 2.95
    for i in range(8): a = i * math.pi / 4; K.kotak(TL @ Matrix.Translation((p + d * 1.72 + .23 * math.cos(a), .23 * math.sin(a), cakramz)), (-.05, -.05, -.02), (.05, .05, .02), "merah")
    g = s * (Ll / 2 - .2)
    for yy in (-1.5, 1.42): K.kotak(TL, (g - .04, yy, .1), (g + .04, yy + .08, 2.1), "garis", ("-z",))
    K.kotak(TL, (g - .04, -1.5, 2.02), (g + .04, 1.5, 2.1), "garis")
# Pagar depan dari bata dan jeruji biru, seperti lambang sekolah.
for a, b in ((X0, -4.6), (4.6, X1)):
    K.kotak(nol, (a, -.2, 0), (b, .2, .8), "batubata", ("-z",)); K.kotak(nol, (a, -.25, .8), (b, .25, .9), "putih"); n = int((b - a) / 3)
    for i in range(n + 1): p = a + i * (b - a) / n; K.kotak(nol, (p - .2, -.28, 0), (p + .2, .28, 2.2), "putih", ("-z",))
    for i in range(int((b - a) / .4)): K.kotak(nol, (a + .2 + i * .4, -.03, .9), (a + .25 + i * .4, .03, 1.95), "biru", ("-z", "+z"))
    K.kotak(nol, (a, -.04, 1.9), (b, .04, 2), "biru")
for x in (-4.6, 4.6): K.kotak(nol, (x - .45, -.45, 0), (x + .45, .45, 3.4), "putih", ("-z",)); K.kotak(nol, (x - .55, -.55, 3.4), (x + .55, .55, 3.65), "biru")
K.kotak(nol, (X0, Y1 - .15, 0), (X1, Y1, 2), "putih", ("-z",)); K.kotak(nol, (X0, 0, 0), (X0 + .15, Y1, 2), "putih", ("-z",)); K.kotak(nol, (X1 - .15, 0, 0), (X1, Y1, 2), "putih", ("-z",))

# ---------------------------------------------------------------- pohon
W = Mesh()
def pohon(x, y, tinggi=6, kerucut=False):
    T = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(random.random() * 6, 4, "Z"); n = 8; w = random.choice(["daun", "daun2"]); W.kotak(T, (-.14, -.14, 0), (.14, .14, tinggi * .35), "batang", ("-z", "+z"))
    lapis = [(.12, .2), (.2, .95), (.45, .85), (.75, .5), (1, .02)] if kerucut else [(.28, .15), (.38, .8), (.62, 1.05), (.86, .7), (1, .05)]; R = tinggi * (.2 if kerucut else .36)
    cin = [[Vector((R * r * random.uniform(.88, 1.1) * math.cos(i * 2 * math.pi / n), R * r * random.uniform(.88, 1.1) * math.sin(i * 2 * math.pi / n), tinggi * z)) for i in range(n)] for z, r in lapis]
    for a, b in zip(cin, cin[1:]):
        for i in range(n): W.sisi([T @ a[i], T @ a[(i + 1) % n], T @ b[(i + 1) % n], T @ b[i]], w)
sisi = Vector((-ul.y, ul.x)); sisi = sisi if (cl - cE).dot(sisi) * 0 + (P(60, 70) - cl).dot(sisi) > 0 else -sisi
for i in range(6): v = cl + sisi * (Wl / 2 + 2.6) + ul * (-Ll / 2 + 1.5 + i * (Ll - 3) / 5); pohon(v.x, v.y, random.uniform(6, 7.5), True)
kotakblok = [(c, u, L, B) for c, u, L, B in (persegi(t) for t in [b[0] for b in BLOK.values()] + list(KANOPI.values()) + [LAPANGAN])]
def kosong(v, m=2.5):
    for c, u, L, B in kotakblok:
        d = v - c
        if abs(d.dot(u)) < L / 2 + m and abs(d.dot(Vector((-u.y, u.x)))) < B / 2 + m: return False
    return abs(v.x) > 6.5 or v.y > 30
ada = []
for _ in range(900):
    v = Vector((random.uniform(-72, 82), random.uniform(-24, 114))); luar = v.x < X0 - 3 or v.x > X1 + 3 or v.y > Y1 + 4 or v.y < -17
    if (not luar and (v.y < 3 or not kosong(v) or random.random() > .22)) or (-17 < v.y < -1 and luar) or any((v - o).length < (5.2 if luar else 7) for o in ada) or (v.y < -17 and abs(v.x) < 26): continue
    ada.append(v); pohon(v.x, v.y, random.uniform(5, 9) if luar else random.uniform(3.5, 5.5))
    if len(ada) > 88: break

# ---------------------------------------------------------------- objek terpisah
OB = {"GedungUtama": G.jadi("GedungUtama"), "Lingkungan": K.jadi("Lingkungan"), "Pohon": W.jadi("Pohon")}
for n in ("Kelas", "Perpustakaan", "Lab"): OB["Interior" + n] = ruang(n)
for n, (M, T, r) in PANEL.items():
    o = M.jadi("Panel" + n, sum((Vector(v) for v in M.v), Vector()) / len(M.v)); o["geser"] = 1; OB["Panel" + n] = o
B = Mesh()
B.kotak(nol, (-4.1, -.08, .15), (4.1, .08, .3), "birutua"); B.kotak(nol, (-4.1, -.08, 2.3), (4.1, .08, 2.45), "birutua")
for i in range(33): x = -4.05 + i * .252; B.kotak(nol, (x, -.04, .3), (x + .07, .04, 2.3), "biru", ("-z", "+z"))
OB["Gerbang"] = B.jadi("Gerbang", (0, -.6, 0))
tb = cl + sisi * (Wl / 2 + 5) - ul * (Ll / 2 - 1)
if not kosong(tb, 1): tb = cl + sisi * (Wl / 2 + 2.6) + ul * (Ll / 2 + 1.2)
t = Mesh(); TT = Matrix.Translation((tb.x, tb.y, 0)); t.kotak(TT, (-1, -1, 0), (1, 1, .35), "semen", ("-z",)); t.kotak(TT, (-.6, -.6, .35), (.6, .6, .6), "putih", ("-z",)); t.kotak(TT, (-.06, -.06, .6), (.06, .06, 9.4), "putih", ("-z",)); t.kotak(TT, (-.1, -.1, 9.4), (.1, .1, 9.55), "kuning"); OB["TiangBendera"] = t.jadi("TiangBendera")

# Bendera 2:3 dengan enam tulang. Dibuat 1,8 x 2,7 m supaya terbaca di layar HP.
PB, LB, NX, NY = 2.7, 1.8, 18, 6; asal = Vector((tb.x + .06, tb.y, 9.3 - LB)); f = Mesh()
for i in range(NX):
    for j in range(NY): a, b, c, d = i * PB / NX, (i + 1) * PB / NX, j * LB / NY, (j + 1) * LB / NY; f.sisi([asal + Vector(v) for v in ((a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d))], "merah" if j >= NY / 2 else "garis")
OB["Bendera"] = ben = f.jadi("Bendera"); ben.data.materials[0].use_backface_culling = False
import bmesh
bm = bmesh.new(); bm.from_mesh(ben.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001); bm.to_mesh(ben.data); bm.free(); ben.data.shade_smooth()
ar = bpy.data.armatures.new("RigBendera"); rig = bpy.data.objects.new("RigBendera", ar); rig.location = asal + Vector((0, 0, LB / 2)); kol.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT"); s = PB / 6; induk = None
for i in range(6): b = ar.edit_bones.new(f"Bendera0{i + 1}"); b.head, b.tail = (i * s, 0, 0), ((i + 1) * s, 0, 0); b.parent = induk; b.use_connect = bool(induk); induk = b
bpy.ops.object.mode_set(mode="OBJECT")
for i in range(6): ben.vertex_groups.new(name=f"Bendera0{i + 1}")
for v in ben.data.vertices:
    p = (v.co.x - asal.x) / s - .5; i = max(0, min(5, math.floor(p))); w = max(0, min(1, p - i))
    if i < 5 and p > 0: ben.vertex_groups[i].add([v.index], 1 - w, "REPLACE"); ben.vertex_groups[i + 1].add([v.index], w, "REPLACE")
    else: ben.vertex_groups[i].add([v.index], 1, "REPLACE")
ben.parent = rig; ben.matrix_parent_inverse = Matrix.Translation(-rig.location); md = ben.modifiers.new("Rig", "ARMATURE"); md.object = rig

# ---------------------------------------------------------------- titik info dan kamera
def muka(n): T, a, b, ym, y1, z = RUANG[n]; return T @ Vector(((a + b) / 2, ym, z + 1.5)), (T.to_3x3() @ Vector((0, -1, 0))).normalized()
TITIK = {"Kelas": muka("Kelas")[0] + Vector((0, 0, .9)), "Perpustakaan": muka("Perpustakaan")[0] + Vector((0, 0, .9)), "Lab": muka("Lab")[0] + Vector((0, 0, .9)), "Lapangan": Vector((cl.x, cl.y, 1.2))}
for n, v in TITIK.items(): e = bpy.data.objects.new("Titik" + n, None); e.location = v; e.empty_display_size = 1; kol.objects.link(e)
def lihat(dari, ke): return (Vector(ke) - Vector(dari)).to_track_quat("-Z", "Y")
def dekat(n, j=7.8, t=.6): p, a = muka(n); return p + a * j + Vector((0, 0, t)), p + Vector((0, 0, .05)) - a * 1.5
AWAL, AKHIR = ((7, -50, 27), (5, 30, 2)), ((0, -17, 10.5), (0, 28, 2.5))
atasLap = (Vector((cl.x, cl.y, 0)) + Vector((-6, -30, 21)), Vector((cl.x, cl.y + 2, 0)))
def lewat(n): p, a = muka(n); return p + a * 15 + Vector((0, 0, 9)), p
cd = bpy.data.cameras.new("KameraUtama"); cam = bpy.data.objects.new("KameraUtama", cd); cd.lens_unit = "FOV"; cd.sensor_fit = "VERTICAL"; cd.angle_y = math.radians(38); cd.clip_start, cd.clip_end = .3, 260; kol.objects.link(cam); sc.camera = cam; cam.rotation_mode = "QUATERNION"
def halus(t): return t * t * t * (t * (6 * t - 15) + 10)
def jalur(kunci, f):
    for (f0, a), (f1, b) in zip(kunci, kunci[1:]):
        if f <= f1: t = halus((f - f0) / (f1 - f0)); return Vector(a[0]).lerp(Vector(b[0]), t), Vector(a[1]).lerp(Vector(b[1]), t)
    return Vector(kunci[-1][1][0]), Vector(kunci[-1][1][1])
PEMBUKA = [(0, AWAL), (150, AKHIR)]
KELILING = [(0, AKHIR), (60, lewat("Kelas")), (120, dekat("Kelas")), (150, dekat("Kelas")), (210, lewat("Perpustakaan")), (270, dekat("Perpustakaan")), (300, dekat("Perpustakaan")), (360, lewat("Lab")), (420, dekat("Lab")), (450, dekat("Lab")), (570, atasLap), (600, atasLap)]
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
def simpan(o, nama):
    """Stash: setiap action disimpan di track NLA sendiri supaya ikut terekspor."""
    ad = o.animation_data; act = ad.action; act.name = nama; slot = ad.action_slot; tr = ad.nla_tracks.new(); tr.name = nama; st = tr.strips.new(nama, 0, act); st.action_slot = slot; tr.mute = True; ad.action = None
def animasi_kamera(kunci, n, nama, langkah):
    lama = None
    for f in range(0, n + 1, langkah):
        d, k = jalur(kunci, f); q = lihat(d, k)
        if lama and lama.dot(q) < 0: q.negate()
        lama = q; cam.location, cam.rotation_quaternion = d, q; cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
    simpan(cam, nama)
animasi_kamera(PEMBUKA, 150, "KameraPembuka", 3); animasi_kamera(KELILING, 600, "KameraKeliling", 3)
def geser(o, d, n, nama):
    a = o.location.copy()
    for i in range(0, n + 1, 3): o.location = a + d * halus(i / n); o.keyframe_insert("location", frame=i)
    simpan(o, nama); o.location = a
geser(OB["Gerbang"], Vector((8.4, 0, 0)), 60, "GerbangBuka")
for n, (M, T, r) in PANEL.items(): geser(OB["Panel" + n], (T.to_3x3() @ Vector((0, -.35, 0))) + (T.to_3x3() @ Vector((r, 0, 0))) * 1.0, 30, f"Panel{n}Buka")
for f in range(0, 61, 4):
    for i in range(6): pb = rig.pose.bones[f"Bendera0{i + 1}"]; pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = Quaternion((0, 0, 1), (.08 + .05 * i) * math.sin(2 * math.pi * f / 60 - i * 1.05)) @ Quaternion((1, 0, 0), .05 * math.sin(2 * math.pi * f / 60 - i)); pb.keyframe_insert("rotation_quaternion", frame=f)
simpan(rig, "BenderaKibar")
for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0)

# ---------------------------------------------------------------- cahaya
matahari = bpy.data.lights.new("Matahari", "SUN"); matahari.energy = 3.4; matahari.angle = math.radians(3); matahari.color = (1, .95, .87); mo = bpy.data.objects.new("Matahari", matahari); mo.rotation_euler = Vector((.55, .62, -1)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(mo)
dunia = bpy.data.worlds.new("Langit"); sc.world = dunia; dunia.use_nodes = True; dunia.node_tree.nodes["Background"].inputs[0].default_value = warna("CFEAF5"); dunia.node_tree.nodes["Background"].inputs[1].default_value = .95
for n, (T, a, b, ym, y1, z) in RUANG.items():   # lampu ruangan, hanya untuk bake
    l = bpy.data.lights.new("Lampu" + n, "AREA"); l.energy = 230; l.shape = "RECTANGLE"; l.size, l.size_y = (b - a) * .7, (y1 - ym) * .7; o = bpy.data.objects.new("Lampu" + n, l); o.matrix_world = T @ Matrix.Translation(((a + b) / 2, (ym + y1) / 2, z + TINGGI - .12)); sc.collection.objects.link(o)
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.view_settings.view_transform = "Standard"; sc.cycles.use_denoising = True
def segitiga(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
jumlah = {n: segitiga(o) for n, o in OB.items()}; print("SEGITIGA", jumlah, "total", sum(jumlah.values()))
print("DENAH", {n: tuple(round(c, 1) for c in persegi(b[0])[0]) for n, b in BLOK.items()}, "lapangan", tuple(round(c, 1) for c in cl), "batas", round(X0), round(X1), round(Y1))
def rekam(file, pose, w, h, s=24, fov=38):
    cam.location, cam.rotation_quaternion = Vector(pose[0]), lihat(*pose); cd.angle_y = math.radians(fov); sc.render.resolution_x, sc.render.resolution_y = w, h; sc.cycles.samples = s; sc.render.image_settings.file_format = "PNG"; sc.render.filepath = os.path.join(SEMENTARA, file); bpy.ops.render.render(write_still=True); cd.angle_y = math.radians(38)
if MODE == "pratinjau":
    rekam("p0_atas.png", ((0, 45, 150), (0, 45.1, 0)), 640, 560, 12, 50); rekam("p1_awal.png", AWAL, 640, 360); rekam("p2_akhir.png", AKHIR, 640, 360)
    for n in PANEL: OB["Panel" + n].hide_render = True
    for i, n in enumerate(("Kelas", "Perpustakaan", "Lab")): rekam(f"p{3 + i}_{n}.png", dekat(n), 640, 360)
    rekam("p6_lapangan.png", atasLap, 640, 360)
    sys.exit(0)
exec(open(os.path.join(DI, "bake_ekspor.py"), encoding="utf-8").read())
