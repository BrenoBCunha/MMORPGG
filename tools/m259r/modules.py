"""Blender 5.3. Keep complete spatial sets and shared source materials."""
import bpy,bmesh,bisect,json,os,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
out=Path('local-assets/m259r').resolve()
os.chdir(out)
glb=out/'glb'
glb.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
manifest={}
specs={
'A01':('stone window entry corner',[],[(3,.4,3)]*3+[(1.5,1.5,3)]),
'A02':('half sill pilaster gable',[-.38,-.046,.05],[(1.5,.4,3),(3,.46,.38),(.45,.46,3),(6,.35,3)]),
'B01':('frame window entry corner',[],[(3,.2,3)]*3+[(1.5,1.5,3)]),
'B02':('half gable bay brace',[-.38,.019,.28],[(1.5,.2,3),(6,.2,3),(3,.65,3),(3,.21,3)]),
'D01':('tile ridge verge dormer',[-.21,0,.2],[(3.33,3.46,3.56),(.54,3.33,.44),(.23,3.46,3.55),(3.33,3.46,3.56)]),
'D02':('reed ridge verge dormer',[-.2,0,.2],[(3.33,3.46,3.56),(.6,3.33,.4),(.24,3.46,3.55),(3.33,3.46,3.56)]),
'E01':('gate door window shutters',[-.28,-.02,.21],[(1.25,.21,2.31),(1.25,.22,2.31),(1.06,.19,1.14),(1.83,.26,1.14)]),
'F01':('chimney stairs step plinth',[-.34,-.061,.223],[(.77,.77,4),(1.5,1.1,.58),(1.55,.42,.16),(3,3,.85)]),
'F02':('stairs rail support fence',[-.333,-.04,.26],[(3,1.14,3),(3,.16,1.13),(3,.22,2.86),(3,.17,1.32)]),
'F03':('awning stall bench sign',[-.23,.042,.307],[(3,1.8,2.78),(3,1.88,2.95),(2.43,.92,1.07),(1.45,.38,1.87)])}
def export(p):
    bpy.ops.export_scene.gltf(filepath=str(p),use_selection=True,export_animations=False,export_format='GLB',export_image_format='AUTO')
def split(bm,key,cuts):
    groups=[[] for _ in range(4)]
    for v in bm.verts:
        if v.tag:continue
        stack=[v];v.tag=True
        island=[]
        while stack:
            p=stack.pop();island.append(p.index)
            for e in p.link_edges:
                w=e.other_vert(p)
                if not w.tag:w.tag=True;stack.append(w)
        axis=1 if not cuts else 0
        coord=[bm.verts[i].co[axis] for i in island]
        center=(min(coord)+max(coord))/2
        index=bisect.bisect(cuts,center) if cuts else bisect.bisect([-.235,-.055,.11],-center)
        groups[index].append(island)
    return groups
def opening(o):
    # Trace an orthographic grid through the reveal, bounded by the lintel and jambs.
    free=lambda x,z:not o.ray_cast((x,-1,z),(0,1,0))[0]
    xs=[i*.01 for i in range(-90,91) if free(i*.01,1.45)]
    zs=[]
    for step in (-1,1):
        for i in range(145,0 if step<0 else 296,step):
            if not free(0,i*.01):break
            zs.append(i*.01)
    if not xs or not zs:return None
    return [min(xs),max(xs),min(zs),max(zs)]
for row,(key,(labels,cuts,targets)) in enumerate(specs.items()):
    path=out/'architecture'/(key+'.blend')
    with bpy.data.libraries.load(str(path),link=False) as (src,dest):
        dest.objects=src.objects
    original,=[o for o in dest.objects if o.type=='MESH']
    scene.collection.objects.link(original)
    bpy.context.view_layer.update()
    mat=original.active_material
    mat.name=key
    im=next(n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE')
    assert tuple(im.size)==(2048,2048) and im.packed_file
    im.name=key+'_original'
    bm=bmesh.new()
    bm.from_mesh(original.data)
    bm.transform(original.matrix_world)
    bm.verts.ensure_lookup_table()
    groups=split(bm,key,cuts)
    chunks=[]
    for i,islands in enumerate(groups):
        id=key+'_'+labels.split()[i]
        selected={k for island in islands for k in island}
        sub=bm.copy()
        bmesh.ops.delete(sub,geom=[v for v in sub.verts if v.index not in selected],context='VERTS')
        a=np.array([v.co[:] for v in sub.verts])
        lo=a.min(0);size=np.ptp(a,axis=0)
        w,d,h=targets[i]
        for v in sub.verts:
            x,y,z=(np.array(v.co[:])-lo)/size
            x,y,z=(x-.5)*w,(y-.5)*d,z*h
            # Fit reveal edges while keeping the outside grid and the original UVs.
            if id=='A01_window':
                x=np.interp(x,[-1.5,-.405,.425,1.5],[-1.5,-.455,.455,1.5])
                z=np.interp(z,[0,1.18,2.295,3],[0,1.13,2.14,3])
            if id=='A01_entry':
                x=np.interp(x,[-1.5,-.445,.595,1.5],[-1.5,-.555,.555,1.5])
                z=np.interp(z,[0,2.255,3],[0,2.185,3])
            if id=='B01_entry':
                x=np.interp(x,[-1.5,-.42,.51,1.5],[-1.5,-.55,.55,1.5])
                z=np.interp(z,[0,.125,2.31,3],[0,.05,2.23,3])
            if id=='B01_window':
                z=np.interp(z,[0,1.14,2.3,3],[0,1.13,2.13,3])
            v.co=(x,y,z)
        sub.normal_update()
        mesh=bpy.data.meshes.new(id)
        mesh.materials.append(mat)
        sub.to_mesh(mesh)
        obj=bpy.data.objects.new(id,mesh)
        scene.collection.objects.link(obj)
        bpy.context.view_layer.update()
        aperture=opening(obj) if key in ('A01','B01') and i in (1,2) else None
        print('PART',id,len(mesh.loop_triangles),size.round(3),round(np.corrcoef(a[:,1],a[:,2])[0,1],2),aperture,flush=True)
        manifest[id]=dict(source=path.name,pieces=len(islands),tri=len(mesh.loop_triangles),v=len(mesh.vertices),size=[w,d,h],original=size.tolist(),open=aperture,nonmanifold=sum(not e.is_manifold for e in sub.edges),degenerate=sum(f.calc_area()<1e-12 for f in sub.faces),uv=list(mesh.uv_layers.keys()))
        chunks.append(obj)
        sub.free()
    assert sum(len(o.data.loop_triangles) for o in chunks)==len(original.data.loop_triangles)
    bm.free()
    bpy.data.objects.remove(original,do_unlink=True)
    for i,obj in enumerate(chunks):
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        obj.asset_mark()
        obj.asset_data.description=f'{key} · {labels.split()[i]} · Pinávia'
        export(glb/(obj.name+'.glb'))
        obj.location=(i*7,row*6,0)
bpy.ops.object.select_all(action='SELECT')
export(out/'Kit.glb')
(out/'catalog.json').write_text(json.dumps(manifest,indent=1))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Pinavia-M259r-Biblioteca.blend'))
