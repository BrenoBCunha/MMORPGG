"""Local XZ distance field. Rasterize horizontal mesh sections, not the roof."""
import numpy as np

def contact(mesh,pts,sink):
    # 16 m tile, +Z down in the PNG. The shader samples pixel centres.
    size=512
    ppm=size//16
    seeds=np.zeros((size,size),bool)
    indices=np.empty(3*len(mesh.loop_triangles),'i')
    mesh.loop_triangles.foreach_get('vertices',indices)
    for faces in np.array_split(indices.reshape(-1,3),32):
        heights=pts[faces,2]
        low,high=heights.min(1),heights.max(1)
        for level in [sink-.035,sink,sink+.05,sink+.13]:
            tri=pts[faces[(low<=level)&(high>level)]]
            if not len(tri):continue
            other=np.roll(tri,-1,axis=1)
            hit=(tri[:,:,2]>level)!=(other[:,:,2]>level)
            a,b=tri[hit],other[hit]
            t=(level-a[:,2])/(b[:,2]-a[:,2])
            ends=(a[:,:2]+(b[:,:2]-a[:,:2])*t[:,None]).reshape(-1,2,2)
            start=ends[:,0]
            delta=ends[:,1]-start
            count=np.ceil(np.linalg.norm(delta,axis=1)*ppm*2).astype(int)+1
            for i in range(count.max()):
                ok=count>i
                xy=start[ok]+delta[ok]*(i/count[ok])[:,None]
                x,y=np.floor(xy*ppm+size/2).astype(int).T
                seeds[y,x]=True
    assert seeds.any()
    # L2 distance transform clipped at 1 m. Seeds never approach tile borders.
    assert not any(s.any() for s in [seeds[:ppm],seeds[-ppm:],seeds[:,:ppm],seeds[:,-ppm:]])
    dist=np.where(seeds,0,ppm**2).astype('i')
    for axis in [0,1]:
        base=dist.copy()
        for i in range(1,ppm):
            for sign in (-1,1):
                np.minimum(dist,np.roll(base,sign*i,axis)+i*i,out=dist)
    encoded=np.rint(255*np.sqrt(dist)/ppm).astype('uint8')
    return np.repeat(encoded[:,:,None],3,axis=2)
