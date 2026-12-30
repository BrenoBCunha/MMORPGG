import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Editor, Stroke } from '../src/forge/edit.ts';
import { compileRegion, createRegion, parseRegion, serializeRegion } from '../src/forge/region.ts';
import { defaultTransitions, surfacePixels, validTransitions } from '../src/forge/terrain.ts';
import { maxFeather, maxWarp } from '../src/rendering/terrain-blend.ts';

test('Transições preservam o centro de 1 m, os três canais de pintura e o histórico',()=>{
  assert.ok(maxFeather+maxWarp<.5);
  const s=createRegion(16);
  s.spawns[0]={...s.spawns[0]!,x:2,z:-2};
  s.levels.forEach(row=>row.fill(3,2));
  s.ramps=[{x:0,z:2,axis:'x',material:'stone'}];
  const ed=new Editor(compileRegion(s));
  for(const [x,z,mode,id] of [
    [-3,-2,'ground','earth'],[-3,-3,'ground','stone'],[1,1,'ramp','mud'],[0,-2,'cliff','dry']
  ] as const){
    const brush=new Stroke(ed.map.source);
    assert.ok(brush.color({x:x+.3,z:z+.3},mode,id,1));
    ed.commit(brush.draft);
  }
  const original=surfacePixels(ed.map.source);
  for(const softness of [0,25,50,75,100]){
    const before=serializeRegion(ed.map.source);
    const transitions={softness,irregularity:65};
    ed.commit({...ed.map.source,transitions});
    const file=serializeRegion(ed.map.source);
    const reopened=parseRegion(file).source;
    assert.deepEqual(reopened.transitions,transitions);
    assert.deepEqual(surfacePixels(reopened),original);
    ed.history(false);
    assert.equal(serializeRegion(ed.map.source),before);
    ed.history(true);
    assert.equal(serializeRegion(ed.map.source),file);
  }
});

test('Vale v1 continua sem metadados até o primeiro ajuste e aceita bordas rígidas',()=>{
  const ed=new Editor(parseRegion(readFileSync('public/regions/experimental.json','utf8')));
  assert.equal(ed.map.source.transitions,undefined);
  assert.ok(validTransitions(defaultTransitions));
  const transitions={softness:0,irregularity:0};
  ed.commit({...ed.map.source,transitions});
  assert.deepEqual(parseRegion(serializeRegion(ed.map.source)).source.transitions,transitions);
  ed.history(false);
  assert.equal(ed.dirty,false);
  assert.equal(JSON.parse(serializeRegion(ed.map.source)).transitions,undefined);
});

test('Importação exige dois percentuais inteiros de 0 a 100',()=>{
  const source=createRegion(8);
  for(const key of ['softness','irregularity']){
    for(const value of [null,undefined,-1,101,1.5,'50',false]){
      const transitions={...defaultTransitions,[key]:value};
      assert.throws(()=>parseRegion(JSON.stringify({...source,transitions})));
    }
  }
  assert.ok(validTransitions({softness:100,irregularity:100}));
});
