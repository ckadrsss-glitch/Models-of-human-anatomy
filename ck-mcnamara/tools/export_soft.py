# Export of the soft tissues used by the McNamara film (tongue, soft palate + uvula, pharyngeal
# lumen segments, pharyngeal constrictors, epiglottis, hyoid, nasal cartilages, orbicularis oris,
# gingiva) from Z-Anatomy Startup.blend, in EXACTLY the coordinate frame of assets/skull.bin
# (mm, +Y up, +Z anterior, same recentring offset as tools/export_skull.py of ck-skeletal-patterns).
#   <bpy python> tools/export_soft.py /path/Startup.blend assets
import bpy, sys, os, json, mathutils, numpy as np
SRC, OUTDIR = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=SRC)
O = bpy.data.objects
dg = bpy.context.evaluated_depsgraph_get()
B2T = mathutils.Matrix(((1000, 0, 0, 0), (0, 0, 1000, 0), (0, -1000, 0, 0), (0, 0, 0, 1)))
pairs = lambda n: [n + ".l", n + ".r"]
def mesh_of(name):
    o = O[name]; e = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg)
    me.transform(B2T @ o.matrix_world); me.calc_loop_triangles()
    nv = len(me.vertices)
    pos = np.zeros(nv * 3, np.float32); me.vertices.foreach_get("co", pos)
    nrm = np.zeros(nv * 3, np.float32); me.vertices.foreach_get("normal", nrm)
    tri = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tri)
    return pos.reshape(-1, 3), nrm.reshape(-1, 3), tri
# recentring offset of the skull export (centre of the lateral bounding box of the skull objects)
cranium = ["Frontal bone", "Occipital bone", "Sphenoid bone", "Ethmoid bone", "Vomer"]
for n in ["Parietal bone", "Temporal bone", "Zygomatic bone", "Nasal bone", "Lacrimal bone", "Palatine bone", "Inferior nasal concha bone", "Maxilla"]:
    cranium += pairs(n)
TT = ["medial incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar tooth", "second molar tooth"]
skull = cranium + ["Mandible"] + [f"Upper {t}.{s}" for s in "lr" for t in TT] + [f"Lower {t}.{s}" for s in "lr" for t in TT]
allp = np.concatenate([mesh_of(n)[0] for n in skull])
lo, hi = allp.min(0), allp.max(0)
C = np.array([0.0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], np.float32)
print("recentre C", C, "skull bbox", (lo - C).round(2), (hi - C).round(2))
GROUPS = [
    (1, ["Tongue"]), (2, ["Soft palate", "Uvula of palate"]), (3, ["Nasopharynx", "Oropharynx", "Laryngopharynx"]),
    (4, pairs("Superior pharyngeal constrictor") + pairs("Middle pharyngeal constrictor") + pairs("Inferior pharyngeal constrictor")),
    (5, ["Epiglottis"]), (6, ["Hyoid bone"]), (7, pairs("Major alar cartilage") + ["Nasal septal cartilage"] + pairs("Lateral process of nasal septal cartilage")),
    (8, pairs("Orbicularis oris muscle")), (9, ["Gingiva"]), (10, pairs("Genioglossus muscle")),
]
P, N, I, PART, OBJ = [], [], [], [], []
base = 0
for part, names in GROUPS:
    for name in names:
        if name not in O: print("missing", name); continue
        pos, nrm, tri = mesh_of(name); pos = pos - C
        P.append(pos); N.append(nrm); I.append(tri + base); PART.append(np.full(len(pos), part, np.uint8))
        OBJ.append((name, part, base, len(pos))); base += len(pos)
        print(f"{name:45} part {part} v {len(pos):6} z[{pos[:,2].min():7.1f},{pos[:,2].max():7.1f}] y[{pos[:,1].min():7.1f},{pos[:,1].max():7.1f}] x[{pos[:,0].min():6.1f},{pos[:,0].max():6.1f}]")
P = np.concatenate(P); N = np.concatenate(N); I = np.concatenate(I); PART = np.concatenate(PART)
q = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
nn = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
chunks = [("position", P.astype(np.float32)), ("normal", q(nn)), ("part", PART), ("index", I.astype(np.uint32))]
hdr = {"vertices": int(len(P)), "triangles": int(len(I) // 3), "units": "mm", "up": "+Y", "front": "+Z", "recentre": C.tolist(),
       "source": "Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D (c) DBCLS (CC BY-SA 2.1 JP)", "objects": [list(o) for o in OBJ], "chunks": []}
off = 0
with open(os.path.join(OUTDIR, "soft.bin"), "wb") as f:
    for name, a in chunks:
        b = a.tobytes(); pad = (-len(b)) % 4
        hdr["chunks"].append({"name": name, "offset": off, "bytes": len(b), "dtype": str(a.dtype), "shape": list(a.shape)})
        f.write(b + b"\0" * pad); off += len(b) + pad
json.dump(hdr, open(os.path.join(OUTDIR, "soft.json"), "w"), indent=1)
print("written", off, "bytes")
