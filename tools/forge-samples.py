"""Amostras locais R3.1. Nunca grava em public. Executar no Blender e depois em Python com Pillow."""
import json
import struct
from pathlib import Path
from io import BytesIO

root = Path("local-assets/r31")
private = root / "private"
try:
    import bpy
except ImportError:
    bpy = None

if bpy:
    from mathutils import Vector
    private.mkdir(parents=True, exist_ok=True)
    for name in ("Barrel_01", "Box_02"):
        bpy.ops.object.select_all(action="DESELECT")
        source = bpy.data.objects[name]
        obj = source.copy()
        obj.data = source.data.copy()
        bpy.context.collection.objects.link(obj)
        obj.parent = None
        obj.matrix_world.identity()
        obj.data.transform(source.matrix_world)
        obj.matrix_world = obj.matrix_world.Identity(4)
        low, high = [Vector([fn(v.co[i] for v in obj.data.vertices) for i in range(3)]) for fn in (min,max)]
        center = (low + high) / 2
        center.z = low.z
        for vertex in obj.data.vertices:
            vertex.co -= center
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=str((private / (name + ".source.glb")).resolve()),
            use_selection=True, export_animations=False, export_skins=False, export_format="GLB")
else:
    from PIL import Image
    def sample(path, dest, private_use):
        data = path.read_bytes()
        size = int.from_bytes(data[12:16],"little")
        doc = json.loads(data[20:20+size])
        binary = data[28+size:]
        out = bytearray()
        images = {im["bufferView"]:im for im in doc["images"]}
        assert images
        for i, view in enumerate(doc["bufferViews"]):
            start = view.get("byteOffset",0)
            block = binary[start:start+view["byteLength"]]
            if i in images:
                img = Image.open(BytesIO(block))
                img.thumbnail((256,256),Image.Resampling.LANCZOS)
                buf = BytesIO()
                img.save(buf,"PNG")
                images[i]["mimeType"]="image/png"
                block = buf.getvalue()
            view.update(byteOffset=len(out),byteLength=len(block))
            out.extend(block)
            out.extend(bytes(-len(out)%4))
        doc["buffers"][0]["byteLength"]=len(out)
        doc["asset"]["copyright"]="Animpic Studio - private only" if private_use else "RG Poly - Small Props Pack - CC0"
        if not private_use:
            mesh=doc["meshes"][0]
            pos=[doc["accessors"][p["attributes"]["POSITION"]] for p in mesh["primitives"]]
            a,b=[[fn(p[k][i] for p in pos) for i in range(3)] for k,fn in [("min",min),("max",max)]]
            assert "translation" not in doc["nodes"][0]
            doc["nodes"][0]["translation"]=[-(a[0]+b[0])/2,-a[1],-(a[2]+b[2])/2]
        js=json.dumps(doc,separators=(",",":")).encode()
        js+=b" "*(-len(js)%4)
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(struct.pack("<4sIII4s",b"glTF",2,28+len(js)+len(out),len(js),b"JSON")+js+struct.pack("<I4s",len(out),b"BIN\0")+out)
        print(dest, dest.stat().st_size,doc.get("extensionsUsed"),len(images))
    for name in ("Bag_1_A.glb","Bucket_1_A.glb"):
        sample(root/"Small Props Pack/gLTF/Props"/name,root/"cc0"/name,False)
    for name in ("Barrel_01","Box_02"):
        sample(private/(name+".source.glb"),private/(name+".glb"),True)
