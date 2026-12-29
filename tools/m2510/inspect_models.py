import bpy,numpy as np,json
from pathlib import Path
out=Path('local-assets/m2510').resolve()
def points(o):
    a=np.empty(len(o.data.vertices)*3,'f')
    o.data.vertices.foreach_get('co',a)
    m=np.array(o.matrix_world)
    return a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
for p in sorted((out/'sources').glob('*.blend')):
    bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False)
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    a=np.concatenate([points(o) for o in obs])
    lo=a.min(0);hi=a.max(0)
    report=dict(lo=lo.tolist(),hi=hi.tolist(),size=(hi-lo).tolist(),vertices=len(a),
        triangles=sum(len(o.data.loop_triangles) for o in obs),
        objects=[(o.name,list(o.matrix_world.translation),len(o.data.uv_layers),[m.name for m in o.data.materials]) for o in obs],
        images=[(i.name,list(i.size),bool(i.packed_file)) for i in bpy.data.images if i.source=='FILE'])
    print(p.stem,report,flush=True)
    (out/(p.stem+'.json')).write_text(json.dumps(report))
    # Front, right and near-ground sections
    img=np.ones((320,960,4),'f')
    img[:,:,:3]=.09
    for i,(x,y,z) in enumerate([(0,2,1),(1,2,0),(0,1,2)]):
        b=(a-lo)/max(hi-lo)
        if i==2:b=b[(b[:,2]<.20)&(b[:,2]>.025)]
        u,v=(b[:,[x,y]]*305).astype(int).T
        c=b[:,z] if i else 1-b[:,z]
        for k in range(3):np.maximum.at(img[:,:,k],(v+5,u+i*320+5),c)
    t=bpy.data.images.new('profile',960,320)
    t.pixels.foreach_set(img.ravel())
    t.filepath_raw=str(out/(p.stem+'.png'))
    t.file_format='PNG'
    t.save()