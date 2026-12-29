"""Construct the Pinavia timber modules in Blender, in metres. Y up, Z towards street."""
import bpy,math,json,os
from pathlib import Path
from mathutils import Vector,Matrix
from collections import defaultdict
from itertools import product
from math import sin,cos,pi
out=Path('local-assets/m259').resolve()
src=out/'src'
os.chdir(out)
bpy.ops.wm.open_mainfile(filepath=str(next(src.glob('3D*/**/*.blend'))),use_scripts=False)
parts={}
for key in ('Door','Window Small','Beam Long','Post Long','Crate','Stairs Hollow','Wall A Plain','Logs'):
    o=bpy.data.objects[key]
    # Kit uses local Y for vertical.
    points=[Vector((v.co.x,v.co.y,v.co.z)) for v in o.data.vertices]
    bounds=[(min(p[i] for p in points),max(p[i] for p in points)) for i in range(3)]
    normalized=[Vector([(p[i]-a)/(b-a)-.5 for i,(a,b) in enumerate(bounds)]) for p in points]
    parts[key]=[[normalized[i] for i in f.vertices] for f in o.data.polygons]
bpy.ops.wm.read_factory_settings(use_empty=True)
mats={}
for k in ['lime','stone','oak','reed','tile','pave']:
    m=bpy.data.materials.new(k)
    m.use_nodes=True
    m.diffuse_color=(1,1,1,1)
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(1,1,1,1)
    bs.inputs['Roughness'].default_value=.89
    mats[k]=m
def face(points,material,tint=1):
    cells[material].append(([Vector(p) for p in points],tint))
def module(key,center,dims,mat='oak',shade=1,rot=None):
    for verts in parts[key]:
        pts=[Vector([v[i]*dims[i] for i in range(3)]) for v in verts]
        face([(rot@v if rot else v)+Vector(center) for v in pts],mat,shade)
def box(x,y,z,w,h,d,mat='oak',shade=1,angle=0):
    R=Matrix.Rotation(angle,3,'X')
    p=[Vector((x,y,z))+R@Vector((i*w,j*h,k*d)) for i,j,k in product([-.5,.5],repeat=3)]
    for idx in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(1,5,7,3),(0,2,6,4)]:
        face([p[i] for i in idx],mat,shade)
def beam(a,b,r=.16,shade=.72):
    a,b=Vector(a),Vector(b)
    module('Beam Long',(a+b)*.5,((a-b).length,r,r),'oak',shade,Vector((1,0,0)).rotation_difference(b-a).to_matrix())
def post(x,z,y,h,w=.2):
    module('Post Long',(x,y+h/2,z),(w,h,w),'oak',.75)
def window(x,z,y,side=False):
    turn=Matrix.Rotation(pi/2 if side else 0,3,'Y')
    def at(u,v,w):return Vector((x,y,z))+turn@Vector((u,v,w))
    module('Window Small',at(0,0,.07),(1.08,1.25,.18),'oak',.58,turn)
    module('Beam Long',at(0,0,.17),(.82,1,.035),'oak',.105,turn)
    for du in [-.48,0,.48]:
        beam(at(du,-.55,.21),at(du,.53,.21),.078,.94)
    for dv in [-.58,.12,.56]:
        beam(at(-.56,dv,.21),at(.56,dv,.21),.095,1.32)
    for d in [-1,1]:
        module('Beam Long',at(d*.72,0,.1),(.32,1.08,.09),'oak',1.3,turn)
        for v in [-.38,.38]:beam(at(d*.56,v,.16),at(d*.88,v,.16),.065)
    module('Beam Long',at(0,-.65,.18),(1.46,.13,.38),'oak',.77,turn)
def entrance(x,z,y):
    module('Door',(x,y+1.09,z+.09),(1.17,2.18,.15),'oak',1.24)
    for d in [-1,1]:post(x+d*.67,z+.12,y,2.33,.16)
    box(x,y+2.29,z+.13,1.57,.18,.24,'oak',.65)
    for h in [.33,1.75]:box(x,y+h,z+.19,1.14,.092,.05,'oak',.35)
    box(x+.39,y+1.03,z+.22,.11,.15,.1,'stone',.4)
    for i in range(2):box(x,(2-i)*y/4,z+.29+i*.32,1.72+i*.17,(2-i)*y/2,.6,'pave',.95)
def roof(w,d,y,rise,mat='tile',closed=True):
    far=d/2+.48
    angle=math.atan(rise/far)
    for sign in [-1,1]:
        box(0,y+rise/2,sign*far/2,w+1,.17,math.hypot(far,rise),mat,1,angle*sign)
        box(0,y-.03,sign*far,w+1,.18,.19,'oak',.57)
        for side in [-1,1]:
            a=side*(w/2+.5)
            beam((a,y,sign*far),(a,y+rise,0),.2)
        if closed:
            x=sign*w/2
            face([(x,y-.12,-d/2),(x,y-.12,d/2),(x,y+rise,0)],'lime',.88)
            for z in [-d*.22,0,d*.22]:post(x,z,y,(1-abs(z)/far)*rise,.14)
            box(x,y,0,.22,.2,d)
    box(0,y+rise+.08,0,w+1.25,.23,.28,'oak',.72)
def chimney(x,z,y):
    box(x,y/2,z,.81,y,.78,'stone',.91)
    for i in [0,.32]:box(x,y-i,z,1,.15,.93,'stone',.7)
    box(x,y+.08,z,.68,.06,.65,'stone',.18)
def dwelling(w,d,levels,work=False):
    box(0,.25,0,w+.12,.5,d+.12,'stone')
    for i in range(levels):
        y=.44+2.94*i
        a=w+i*.55
        b=d+i*.54
        module('Wall A Plain',(0,y+1.47,0),(a,2.94,b),'lime' if i or not work else 'stone')
        for s in [-1,1]:
            x=s*a/2
            z=s*b/2
            for h in (y,y+2.91):
                box(0,h,z,a+.32,.23,.22,'oak',.62)
                box(x,h,0,.22,.23,b+.22,'oak',.65)
            for t in [-1,-.33,.33,1]:post(t*a*.5,z,y,2.92,.17)
            for t in [-.5,0,.5]:post(x,t*b/2,y,2.92,.16)
            for t in [-1,1]:
                beam((x,y+.13,t*b*.49),(x,y+1.09,t*(b*.49-.94)))
                beam((x,y+.13,z),(x-s*.84,y+.97,z))
            if not work or i:window(x*.67,b/2,y+1.56)
        for t in [-1,1]:window(a/2,t*b*.245,y+1.6,True)
        if i:
            window(0,b/2,y+1.55)
            for x in range(-3,4):beam((x,y-.63,b/2-.39),(x,y-.1,b/2+.09),.15)
        else:entrance(0,b/2,y)
    top=.44+levels*2.94
    roof(a,b,top,2.05 if levels==1 else 2.85,'reed' if levels==1 and not work else 'tile')
    chimney(-w*.32,-d*.19,top+(3.55 if work else 2.9))
    if levels==2:
        # Projecting attic window with paired rafters and a separate tile cap.
        z=b/2-.44
        box(0,top+.64,z-.49,1.56,1.48,1.26,'lime',.97)
        window(0,z+.17,top+.78)
        face([(-.78,top+1.38,z+.16),(.78,top+1.38,z+.16),(0,top+2.04,z+.16)],'lime')
        for side in (-1,1):
            module('Beam Long',(side*.49,top+1.65,z-.55),(1.27,.13,2.17),'tile',1,Matrix.Rotation(-side*.69,3,'Z'))
            beam((side*.96,top+1.25,z+.56),(0,top+2.08,z+.56),.13)
            post(side*.76,z+.16,top,1.42,.14)
        beam((0,top+2.06,z+.63),(0,top+2.06,z-1.6),.14)
    if work:
        z=d/2
        box(0,2.96,z+.87,w+.25,.16,2.08,'reed',1,.26)
        for x in [-w/2+.14,w/2-.14]:
            post(x,z+1.66,0,2.76)
            beam((x,1.98,z+1.66),(x,2.95,z+.78))
        box(2.24,.84,z+.87,2.64,.17,.84)
        for x in [1.24,3.24]:
            post(x,z+.86,0,.84,.24)
        for i in range(3):
            module('Crate',(-2.38+(i%2)*.83,.42+(i//2)*.84,z+.78),(.8,.83,.8))
            module('Logs',(1.5+i*.69,1.12,z+.9),(.63,.42,.66))
def market():
    box(0,.1,0,4.8,.2,3.3,'pave')
    for x in [-2.17,2.17]:
        for z in [-1.48,1.48]:
            post(x,z,0,2.73)
            beam((x,1.93,z),(.73*x,2.65,z))
        box(x,2.67,0,.21,.18,3.67)
    box(0,.6,1.09,4.32,.88,.83)
    box(0,1.08,1.09,4.56,.11,1.19,'oak',1.46)
    for i in range(4):
        module('Crate',(-1.59+i*1.05,1.32,1.13),(.95,.39,.83))
        for j in range(5):
            box(-1.91+i*1.05+j*.16,1.53,1.14,.16,.14+(j%2)*.09,.42,['tile','reed','lime','tile'][i])
    roof(4.68,3.6,2.71,1.19,'reed',False)
    for i in range(12):
        box(-2.53+i*.46,2.44,2.31,.45,.5+.04*(i%2),.05,'tile' if i%2 else 'lime')
def tower():
    for s in [-1,1]:
        for t in [-1,1]:
            x,z=1.5*s,1.5*t
            box(x,.38,z,.58,.76,.58,'stone')
            post(x,z,.52,6.94,.29)
            for y in [.69,2.67]:
                beam((x,y,z),(-x,y+2,z),.2)
                beam((x,y,z),(x,y+2,-z),.2)
        for y in [.7,2.69,4.64,5.64,7.41]:
            box(0,y,s*1.55,3.45,.17,.18)
            box(s*1.55,y,0,.18,.17,3.45)
        for i in range(12):
            box(i*.31-1.705,5.18,s*1.82,.29,.96,.11,'oak',1.33)
            box(s*1.82,5.18,i*.31-1.705,.11,.96,.29,'oak',1.33)
    box(0,4.67,0,3.94,.26,3.94)
    for i in range(4):module('Stairs Hollow',(0,.59+i*1.16,1.05-i*.74),(1.15,1.18,.8))
    pts=[(-2.23,7.4,2.23),(2.23,7.4,2.23),(2.23,7.4,-2.23),(-2.23,7.4,-2.23)]
    for i,p in enumerate(pts):
        face([p,pts[(i+1)%4],(0,9.67,0)],'tile')
        beam(p,(0,9.73,0),.14)
    post(0,0,9.56,1.34,.096)
    face([(0,10.86,0),(1.29,10.46,0),(0,10.11,0)],'tile',1.4)
def export(key):
    vertices=[];faces=[];uv=[];shades=[];indices=[]
    for k,polys in cells.items():
        for vs,shade in polys:
            normal=(vs[1]-vs[0]).cross(vs[2]-vs[0]).normalized()
            axis=max(range(3),key=lambda i:abs(normal[i]))
            # Planar metres. Roof slopes use surface length to avoid compression.
            indices.append(list(mats).index(k))
            faces.append(list(range(len(vertices),len(vertices)+len(vs))))
            for x,y,z in vs:
                vertices.append((x,-z,y))
                u,v=[(z,y),(x,z/max(.4,abs(normal.y))),(x,y)][axis]
                uv.append((u/2,v/2))
                shades.append((shade,shade,shade,1))
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    for m in mats.values():mesh.materials.append(m)
    for p,i in zip(mesh.polygons,indices):p.material_index=i
    layer=mesh.uv_layers.new()
    col=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for i,v in enumerate(uv):
        layer.data[i].uv=v
        col.data[i].color=shades[i]
    obj=bpy.data.objects.new(key,mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.context.view_layer.update()
    stats[key]=dict(triangles=len(mesh.loop_triangles),dimensions=list(obj.dimensions),materials=list(cells))
    bpy.ops.export_scene.gltf(filepath=str(out/(key+'.glb')),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_animations=False)
stats={}
for key,create in [('Hut',lambda:dwelling(6.68,4.45,1)),('Hall',lambda:dwelling(8.44,6.35,2)),('Workshop',lambda:dwelling(8.84,5.77,1,True)),('Stall',market),('Watch',tower)]:
    cells=defaultdict(list)
    create()
    export(key)
(out/'buildings.json').write_text(json.dumps(stats,indent=2))
for i,obj in enumerate(bpy.context.scene.objects):obj.location.x=i*13
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Modulos.blend'))
