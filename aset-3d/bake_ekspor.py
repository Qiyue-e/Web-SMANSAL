"""Tahap kedua: bake cahaya, ganti material menjadi tanpa cahaya, simpan .blend, ekspor GLB, dan render gambar diam.
Dijalankan dari buat_gedung.py. Yang di-bake hanya cahaya dan bayangan. Warnanya disimpan sebagai warna titik (COLOR_0),
jadi garis lapangan dan tepi warna tetap tajam walaupun teksturnya kecil."""
import numpy as np, time
GRUP = {"T_Gedung": ["GedungUtama", "PanelKelas", "PanelPerpustakaan", "PanelLab", "Gerbang", "TiangBendera"], "T_Interior": ["InteriorKelas", "InteriorPerpustakaan", "InteriorLab"], "T_Lingkungan": ["Lingkungan", "Pohon"]}
UKURAN = {"T_Gedung": 2048, "T_Interior": 2048, "T_Lingkungan": 2048}
GPU = False
try:   # pakai kartu grafis kalau ada, supaya bake selesai dalam hitungan detik
    cp = bpy.context.preferences.addons["cycles"].preferences
    for jenis in ("OPTIX", "CUDA", "HIP"):
        try: cp.compute_device_type = jenis
        except TypeError: continue
        cp.get_devices(); alat = [d for d in cp.devices if d.type == jenis]
        if alat:
            for d in cp.devices: d.use = d.type == jenis
            sc.cycles.device = "GPU"; GPU = True; print("GPU", jenis, alat[0].name, flush=True); break
except Exception as e: print("Tanpa GPU:", e, flush=True)
CONTOH = {k: 256 if GPU else 96 for k in UKURAN}
def haluskan(srgb, s):
    """Hilangkan bintik tanpa mengaburkan tepi bayangan. Dilewati kalau OpenCV tidak terpasang."""
    try: import cv2
    except ImportError: return srgb
    im = (srgb.reshape(s, s, 3) * 255).astype(np.uint8); return cv2.fastNlMeansDenoisingColored(im, None, 5, 5, 5, 15).astype(np.float32).reshape(-1, 3) / 255
PENUH = 1.12   # cahaya paling terang yang menjadi putih penuh
bpy.ops.object.select_all(action="DESELECT")
for tekstur, daftar in GRUP.items():
    for n in daftar:
        o = OB[n]; me = o.data; a = me.color_attributes.new("Warna", "FLOAT_COLOR", "CORNER")
        for p in me.polygons:
            c = WARNA[me.materials[p.material_index].name[2:]]
            for l in p.loop_indices: a.data[l].color = c
        me.color_attributes.active_color = a; me.uv_layers.new(name="UVMap"); o.select_set(True)
    bpy.context.view_layer.objects.active = OB[daftar[0]]; bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0016, area_weight=0, scale_to_bounds=False); bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(margin=.0016, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT"); bpy.ops.object.select_all(action="DESELECT")
sc.cycles.max_bounces = sc.cycles.diffuse_bounces = 3; bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 4
gambar = {}
for tekstur, daftar in GRUP.items():
    t0 = time.time(); s = UKURAN[tekstur]; im = bpy.data.images.new(tekstur + "_cahaya", s, s, float_buffer=True, alpha=False); bk.use_clear = False; sc.cycles.samples = CONTOH[tekstur]
    for m in MAT.values():
        nt = m.node_tree; nd = nt.nodes.get("TujuanBake") or nt.nodes.new("ShaderNodeTexImage"); nd.name = "TujuanBake"; nd.image = im; nt.nodes.active = nd
    for n in daftar:
        o = OB[n]
        # Panel disembunyikan saat dinding dan isi ruangan di-bake, supaya tepi yang tertutup panel tidak hitam.
        for x in ("Kelas", "Perpustakaan", "Lab"): OB["Panel" + x].hide_render = not n.startswith("Panel")
        for x in GRUP["T_Interior"]: OB[x].hide_render = n.startswith("Panel")
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        diam_di = o.location.copy()
        if n.startswith("Panel"): o.location = diam_di + PANEL[n[5:]][1].to_3x3() @ Vector((0, -.5, 0))   # majukan supaya sisi samping panel ikut terkena cahaya
        bpy.ops.object.bake(type="DIFFUSE"); o.location = diam_di
    px = np.empty(s * s * 4, np.float32); im.pixels.foreach_get(px); rgb = np.clip(px.reshape(-1, 4)[:, :3] / PENUH, 0, 1)
    srgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.power(np.maximum(rgb, 1e-6), 1 / 2.4) - .055); srgb = haluskan(srgb, s); ak = bpy.data.images.new(tekstur, s, s, alpha=False); keluar = np.ones((s * s, 4), np.float32); keluar[:, :3] = srgb; ak.pixels.foreach_set(keluar.ravel()); ak.update(); ak.pack(); gambar[tekstur] = ak
    print(f"BAKE {tekstur} {time.time() - t0:.0f} detik, rata-rata {rgb[rgb.sum(1) > 0].mean():.2f}", flush=True)
for n in ("Kelas", "Perpustakaan", "Lab"): OB["Panel" + n].hide_render = OB["Interior" + n].hide_render = False

# Material tanpa cahaya menurut manual Blender: campurkan emisi lewat Light Path "Is Camera Ray".
for tekstur, daftar in GRUP.items():
    m = bpy.data.materials.new("M_" + tekstur[2:] + "_Bake"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; K = nt.links.new
    out, mix, lp, tr, em, kali, tek, war = N("ShaderNodeOutputMaterial"), N("ShaderNodeMixShader"), N("ShaderNodeLightPath"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeEmission"), N("ShaderNodeMix"), N("ShaderNodeTexImage"), N("ShaderNodeVertexColor")
    kali.data_type = "RGBA"; kali.blend_type = "MULTIPLY"; kali.inputs[0].default_value = 1; tek.image = gambar[tekstur]; war.layer_name = "Warna"
    K(tek.outputs[0], kali.inputs[6]); K(war.outputs[0], kali.inputs[7]); K(kali.outputs[2], em.inputs[0]); K(lp.outputs[0], mix.inputs[0]); K(tr.outputs[0], mix.inputs[1]); K(em.outputs[0], mix.inputs[2]); K(mix.outputs[0], out.inputs[0])
    for n in daftar:
        me = OB[n].data; me.materials.clear(); me.materials.append(m)
        for p in me.polygons: p.material_index = 0
for m in list(MAT.values()):
    nd = m.node_tree.nodes.get("TujuanBake")
    if nd: m.node_tree.nodes.remove(nd)

PUB = os.path.normpath(os.path.join(DI, "..", "public", "3d")) if SEMENTARA == DI else SEMENTARA
def diam(file, w, h, fov):
    rekam(file + ".png", AWAL, w, h, 48, fov); im = bpy.data.images.load(os.path.join(SEMENTARA, file + ".png")); print("GAMBAR", file, im.size[:])
sc.frame_set(0); diam("gedung-lanskap", 1920, 1080, 38); diam("gedung-potret", 1080, 1350, 55)
bpy.context.window_manager  # noqa
cam.location, cam.rotation_quaternion = Vector(AWAL[0]), lihat(*AWAL)
sc.use_preview_range = False
lc = next(c for c in bpy.context.view_layer.layer_collection.children if c.name == "EKSPOR"); bpy.context.view_layer.active_layer_collection = lc
for tr in [t for o in list(OB.values()) + [cam, rig] if o.animation_data for t in o.animation_data.nla_tracks]: tr.mute = False
bpy.ops.export_scene.gltf(filepath=os.path.join(SEMENTARA, "sekolah-mentah.glb"), export_format="GLB", use_active_collection=True, use_active_collection_with_nested=True, export_cameras=True, export_lights=False, export_extras=False, export_yup=True, export_apply=False, export_materials="EXPORT", export_image_format="AUTO", export_vertex_color="ACTIVE", export_morph=False, export_skins=True, export_animation_mode="ACTIONS", export_frame_range=False, export_anim_slide_to_zero=True, export_force_sampling=True, export_frame_step=1, export_draco_mesh_compression_enable=False)
for tr in [t for o in list(OB.values()) + [cam, rig] if o.animation_data for t in o.animation_data.nla_tracks]: tr.mute = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SEMENTARA, "gedung-sekolah.blend"), compress=True)
print("SELESAI")
