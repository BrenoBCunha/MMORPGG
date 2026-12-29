import bpy,bmesh,numpy as np,json
from mathutils import Vector
from pathlib import Path
out=Path('local-assets/m259r').resolve()
items={}
for p in sorted((out/'architecture').glob('*.blend')):
 bpy.ops.wm.open_mainfile(filepath=str(p),use_scripts=False)
 s=bpy.context.scene
 oo=[o for o in s.objects if o.type=='MESH']
 print(p.stem,len(oo),flush=True)
 o,=oo
 m=o.data
 bm=bmesh.new();bm.from_mesh(m)
 bm.transform(o.matrix_world)
 parts=[]
 for v in bm.verts:
    if v.tag:continue
    v.tag=True
    stack=[v]
    group=[]
    while stack:
        u=stack.pop()
        group.append(u.co[:])
        for e in u.link_edges:
            w=e.other_vert(u)
            if not w.tag:w.tag=True;stack.append(w)
    parts.append([len(group),np.min(group,0).round(4).tolist(),np.max(group,0).round(4).tolist()])
 parts.sort(reverse=True)
 info=dict(verts=len(m.vertices),tri=len(m.loop_triangles),uv=list(m.uv_layers.keys()),normals=m.has_custom_normals,nonmanifold=sum(not e.is_manifold for e in bm.edges),degenerate=sum(f.calc_area()<1e-12 for f in bm.faces),materials=[(a.name,[(n.image.name,n.image.size[:]) for n in a.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]) for a in m.materials],groups=parts)
 items[p.stem]=info
 print('stats',p.stem,info['tri'],len(parts),info['materials'],parts[:1],flush=True)
 bm.free()
(out/'survey.json').write_text(json.dumps(items))
