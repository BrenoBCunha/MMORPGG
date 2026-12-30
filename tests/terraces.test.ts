import assert from 'node:assert/strict';
import test from 'node:test';
import { Triangle, Vector3 } from 'three';
import { ramps, runLength, terraces } from '../src/data/regions/terraces.js';
import { villageData, villageNavigation, villageStart } from '../src/data/regions/village.js';
import placements from '../src/data/regions/village.json' with { type: 'json' };

const data = villageData();
const near = (a:number, b:number) => assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b);

test('Comprimento horizontal sem arredondamento à grade', () => {
  assert.deepEqual([3,6,9].map(h => runLength(h).toFixed(2)), ['3.58','7.15','10.73']);
});

for (const angle of [90,80]) {
  const field = terraces(angle);
  const { nav } = villageNavigation(data, [], field.blocks);

  test(angle+'° · sete rampas de 40° terminam na crista e preservam o topo', () => {
    assert.equal(ramps.length,7);
    assert.deepEqual(new Set(ramps.flatMap(r => [r.high,r.low])),new Set([-3,0,3,6,9]));
    for (const {x,z,dx,dz,endX,endZ,length,high,low} of ramps) {
      const a = {x:x-dx,z:z-dz}, b = {x:endX+dx,z:endZ+dz};
      assert.deepEqual(nav.move(a,b),b);
      assert.deepEqual(nav.move(b,a),a);
      assert.deepEqual(nav.route(villageStart,b)?.at(-1),b);
      near(Math.atan2(high-low,length)*180/Math.PI,40);
      for (const side of [-2,0,2]) {
        near(field.height(a.x+side*dz,a.z+side*dx), high);
        for (let i=0; i<=16; i++) {
          const u=x+dx*length*i/16+dz*side, v=z+dz*length*i/16+dx*side;
          near(field.height(u,v),high-(high-low)*i/16);
        }
      }
      const mid = {x:(x+endX)/2,z:(z+endZ)/2};
      for (const sign of [-1,1]) {
        const corner = {x:endX+dx+3*sign*dz,z:endZ+dz+3*sign*dx};
        assert.notDeepEqual(nav.move(mid,corner),corner);
        const side = {x:mid.x+3*sign*dz,z:mid.z+3*sign*dx};
        assert.notDeepEqual(nav.move(mid,side),side);
      }
    }
    for (const b of field.blocks) assert.ok(!nav.isWalkable(b));
  });

  test(angle+'° · sem frestas, faces degeneradas ou sobreposição no piso', () => {
    const edges = new Map<string,number>();
    const slopes = new Set<number>();
    let area = 0;
    for (const face of field.triangles) {
      const [a,b,c] = face.map((p:number[]) => new Vector3().fromArray(p));
      const tri = new Triangle(a,b,c), normal = tri.getNormal(new Vector3());
      assert.ok(tri.getArea()>1e-9 && normal.y>=0);
      area += tri.getArea()*normal.y;
      const slope = Math.acos(normal.y)*180/Math.PI;
      near(slope,Math.round(slope));
      slopes.add(Math.round(slope));
      const p = tri.getMidpoint(new Vector3());
      if (normal.y>0) near(field.height(p.x,p.z),p.y);
      if (slope>40.00001) assert.ok(!nav.isWalkable(p));
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        if ((u.x===v.x && Math.abs(u.x)===112) || (u.z===v.z && Math.abs(u.z)===112)) continue;
        const from = u.toArray().join(), to = v.toArray().join();
        const key = [from,to].sort().join('/');
        const sign = from<to ? 1 : -1;
        if (edges.has(key)) assert.equal(edges.get(key),-sign);
        edges.set(key,(edges.get(key)??0)+sign);
      }
    }
    near(area,224*224);
    assert.deepEqual(slopes,new Set([0,40,angle,90]));
    assert.ok([...edges.values()].every(n=>n===0));
  });

  test(angle+'° · implantação plana, acesso às portas e hidrografia preservada', () => {
    for (const {id,x,z,width,depth} of data.objects) {
      const h = field.height(x,z);
      for (const u of [-.5,0,.5]) for (const v of [-.5,0,.5])
        assert.equal(field.height(x+u*width,z+v*depth),h,id);
    }
    for (const p of [...placements.access,data.bridge,{x:34,z:10}]) {
      assert.ok(nav.isWalkable(p));
      const end = nav.route(villageStart,p)?.at(-1);
      assert.ok(end && Math.hypot(end.x-p.x,end.z-p.z)<1e-5);
    }
    for (let z=-63; z<=63; z++) {
      assert.equal(field.height(29.5,z),0);
      if (Math.abs(z-10)>3) assert.ok(!nav.isWalkable({x:29.5,z}));
    }
  });
}
