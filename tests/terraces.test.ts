import assert from 'node:assert/strict';
import test from 'node:test';
import { ramps, terraces } from '../src/data/regions/terraces.js';
import { villageData, villageNavigation, villageStart } from '../src/data/regions/village.js';
import placements from '../src/data/regions/village.json' with { type: 'json' };

const field = terraces();
const data = villageData();
const { nav } = villageNavigation(data, [], field.blocks);

test('Sete rampas de 6 × 4 m têm passagem contínua nos dois sentidos', () => {
  assert.equal(ramps.length, 7);
  assert.deepEqual(new Set(ramps.flatMap(r => [r.from, r.to])), new Set([-3, 0, 3, 6, 9]));
  for (const { x, z, dx, dz, from, to } of ramps) {
    assert.equal(2*Math.hypot(dx,dz), 6);
    assert.ok(Math.abs(field.slope(x,z)-Math.atan(.5)*180/Math.PI)<1e-6);
    assert.equal(Math.abs(to-from), 3);
    const a = { x:x-dx, z:z-dz }, b = { x:x+dx, z:z+dz };
    assert.deepEqual(nav.move(a,b), b);
    assert.deepEqual(nav.move(b,a), a);
    for (let i=-16; i<=16; i++) {
      for (const side of [-2,0,2]) {
        const u = x+dx*i/16+dz*side/3, v = z+dz*i/16+dx*side/3;
        assert.equal(field.height(u,v), from+(to-from)*(i+16)/32);
      }
    }
    const end = nav.route(villageStart,b)?.at(-1);
    assert.deepEqual(end,b);
  }
});

test('Escarpas e ombros impedem atalhos frontais e diagonais', () => {
  for (const b of field.blocks) assert.ok(!nav.isWalkable(b));
  for (const { x,z,dx,dz } of ramps) {
    const across = { x:x+dz, z:z+dx };
    assert.notDeepEqual(nav.move({x,z},across), across);
    const corner = { x:x+dx+dz, z:z+dz+dx };
    assert.notDeepEqual(nav.move({x,z},corner),corner);
  }
  for (let x=-64; x<64; x++) for (let z=-64; z<64; z++) {
    if (!nav.isWalkable({x:x+.5,z:z+.5})) continue;
    assert.ok(Math.max(field.slope(x,z),field.slope(x+.75,z+.75)) <= 35);
  }
});

test('Implantação plana, portas acessíveis e hidrografia preservada', () => {
  for (const { id, x,z,width,depth } of data.objects) {
    const h = field.height(x,z);
    for (const u of [-.5,0,.5]) for (const v of [-.5,0,.5])
      assert.equal(field.height(x+u*width,z+v*depth),h,id);
  }
  for (const p of [...placements.access,data.bridge,{ x:34,z:10 }]) {
    assert.ok(nav.isWalkable(p));
    const end = nav.route(villageStart,p)?.at(-1);
    assert.ok(end && Math.hypot(end.x-p.x,end.z-p.z)<1e-5);
  }
  for (let z=-63; z<=63; z++) {
    assert.equal(field.height(29.5,z),0);
    if (Math.abs(z-10)>3) assert.ok(!nav.isWalkable({x:29.5,z}));
  }
});

test('Escarpa junto à capela interpola as duas cotas e bloqueia a travessia', () => {
  assert.equal(field.height(-25,6),3);
  assert.equal(field.height(-23,6),0);
  const middle = field.height(-24,6);
  assert.ok(middle>0 && middle<3);
  assert.equal(field.height(-24.5,6),(3+middle)/2);
  assert.equal(field.height(-23.5,6),middle/2);
  const end = { x:-22,z:6 };
  assert.notDeepEqual(nav.move({x:-26,z:6},end),end);
});

test('Máscara contínua protege a pista e suaviza os dois ombros de cada rampa', () => {
  for (const {x,z,dx,dz} of ramps) {
    for (const side of [-1,1]) {
      for (let along=-3; along<=3; along++) {
        const mask = (width:number) => field.rampMask(
          x+(along*dx+side*width*dz)/3, z+(along*dz+side*width*dx)/3,
        );
        for (const width of [0,1,2]) assert.equal(mask(width),1);
        assert.equal(mask(3),Math.min(1,Math.abs(along)/2));
        assert.equal(mask(4),0);
      }
    }
  }
  // Os cantos longe da pista não recebem o material da rampa.
  for (const [x,z] of [[-8,-12],[-24,24],[-32,-32],[20,44]]) assert.equal(field.rampMask(x,z),0);
});
