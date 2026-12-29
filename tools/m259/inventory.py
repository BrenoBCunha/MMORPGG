import bpy,zipfile,json
from pathlib import Path
root=Path('local-assets').resolve()
out=root/'m259'
out.mkdir(exist_ok=True)
src=out/'src'
inventory={}
for mask in ('PSX_*','tree_pack*','3D Retro*','*_2k.blend'):
 for p in root.glob(mask+'.zip'):
    folder=src/p.stem
    with zipfile.ZipFile(p) as z:
        assert all((folder/n).resolve().is_relative_to(folder) for n in z.namelist())
        z.extractall(folder)
    for file in folder.rglob('*.blend'):
        bpy.ops.wm.open_mainfile(filepath=str(file),use_scripts=False)
        items=[]
        for o in bpy.data.objects:
            if o.type!='MESH':continue
            items.append([o.name,len(o.data.loop_triangles),list(round(x,3) for x in o.dimensions),[m.name for m in o.data.materials if m],o.hide_render,len(o.data.uv_layers),[c.name for c in o.users_collection]])
        inventory[p.stem]=dict(items=items,images=[[i.name,i.filepath,list(i.size)] for i in bpy.data.images if i.type=='IMAGE'])
        (out/'sources.json').write_text(json.dumps(inventory,indent=1))
