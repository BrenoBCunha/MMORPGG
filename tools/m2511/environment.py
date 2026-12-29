"""Executed by bake.py -- environment. Static details and high-poly groundcover."""
from runpy import run_path
import tempfile,zipfile
load=run_path(str(here/'library.py'))['load']
library=json.loads((root/'library.json').read_text())
# model, source, mesh index, final height, embed, yaw, pixels per metre
selection=[
 ('Well','Well',0,2.75,.035,0,96),('Stall','MarketStall',0,2.65,.03,0,96),
 ('Wood','Firewood',0,.87,.035,0,80),('Bale','HayBale',0,.95,.04,0,80),
 ('Cart','modular_wooden_carts',2,1.33,.03,0,96),
 ('Stone','rock_moss_set_01_2k',2,.76,.19,0,80),('Moss','rock_moss_set_01_2k',0,.83,.21,0,80),
 ('Log','dead_tree_trunk_2k',0,.29,.06,0,80),('Stump','tree_stump_01_2k',0,.45,.095,0,80),
 ('Fern','fern_02_2k',0,.45,.018,0,80),('Bush','shrub_02_2k',2,1.24,.035,0,80),
 ('Herb','shrub_01_2k',0,.69,.02,0,80),('Grass','grass_medium_02_2k',9,.36,.02,0,80)]
for key,name,num,height,sink,yaw,ppm in selection:
    if len(args)>1 and key not in args:continue
    data=library[name]
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        p=src/data['path']
        if 'license' in data:
            p=Path(tmp)/'object.glb'
            with zipfile.ZipFile(src/'props/Medieval_50_GLB.zip') as z:p.write_bytes(z.read(data['path']))
        objects=load(p,tmp)
        chosen=objects if num is None else [objects[num]]
        obs=[]
        if key in ('Grass','Bush','Herb','Fern'):
            # Preserve the supplied leaf colour and cutout without gallery node dependencies.
            images={i.name.split('_')[-1].split('.')[0]:i for i in bpy.data.images if i.source=='FILE'}
            mat=bpy.data.materials.new('Leaf')
            mat.use_nodes=True
            tree=mat.node_tree
            bsdf=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
            bsdf.inputs['Roughness'].default_value=.91
            for label,socket in [('diff','Base Color'),('alpha','Alpha')]:
                tex=tree.nodes.new('ShaderNodeTexImage')
                tex.image=images[label]
                tree.links.new(tex.outputs[0],bsdf.inputs[socket])
            for obj in chosen:
                obj.data.materials.clear()
                obj.data.materials.append(mat)
        if key=='Grass':chosen=chosen*6
        for j,origin in enumerate(chosen):
            o=origin.copy()
            matrix=origin.matrix_world.copy()
            o.parent=None
            o.matrix_world=Matrix.Rotation(math.radians(yaw),4,'Z')@matrix
            if key=='Grass':
                matrix.translation=Vector((.11*math.sin(j*2.4),.11*math.cos(j*2.4),0))
                o.matrix_world=Matrix.Rotation(j*.67,4,'Z')@matrix
            obs.append(o)
        def positions(o):
            a=np.empty(3*len(o.data.vertices),'f')
            o.data.vertices.foreach_get('co',a)
            m=np.array(o.matrix_world)
            return a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
        pts=np.concatenate([positions(o) for o in obs])
        size=np.ptp(pts,axis=0)
        k=height/size[2]
        pivot=pts.min(0)+size*[.5,.5,0]
        for o in obs:o.matrix_world=Matrix.Scale(k,4)@Matrix.Translation(-Vector(pivot))@o.matrix_world
        pts=(pts-pivot)*k
        meta=dict(id=key,source=name,index=num,height=height,xyz=(size*k)[[0,2,1]].tolist(),sink=sink,yaw=yaw,pivot=pivot.tolist(),scale=k)
        print('START',key,meta['xyz'],flush=True)
        capture(key,obs,pts,meta,ppm)
