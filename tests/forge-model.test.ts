import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectGlb} from '../src/forge/glb.ts';
import {defaults,digest,metadata,register,unregister,type Metadata} from '../src/forge/models.ts';
import {createRegion,compileRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {placementError,footprint} from '../src/forge/placement.ts';

const bytes=Uint8Array.from(readFileSync('public/forge/props/Stone.glb')).buffer;
const meta:Metadata={section:'prop',name:'Teste',author:'Poly Haven',license:'CC0',origin:'Rochas',share:true,
  decorative:false,factor:2,pitch:0,roll:0,yaw:30};

test('R3.1a | GLB estático, integridade e isolamento de arquivos',()=>{
  const info=inspectGlb(bytes);
  assert.equal(info.triangles,2400);
  assert.equal(info.ranges.length,3);
  assert.throws(()=>inspectGlb(bytes.slice(0,-1)));
  const n=new DataView(bytes).getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+n)));
  for(const patch of [{animations:[]},{skins:[{}]},{extensionsUsed:['invalid']},
    {buffers:[{...json.buffers[0],uri:'other.bin'}]},{images:[{uri:'https://example.org/x.png'}]},
    {nodes:[{children:[0]}]},{bufferViews:[{buffer:0,byteLength:1e9}]},{materials:[{normalTexture:{index:99}}]}]){
    const raw=JSON.stringify({...json,...patch});
    const header=new TextEncoder().encode(raw.padEnd(Math.ceil(raw.length/4)*4));
    const blob=new Uint8Array(20+header.length+bytes.byteLength-20-n);
    blob.set(new Uint8Array(bytes,0,20));
    blob.set(header,20);
    blob.set(new Uint8Array(bytes,20+n),20+header.length);
    const data=new DataView(blob.buffer);
    data.setUint32(8,blob.length,true);
    data.setUint32(12,header.length,true);
    assert.throws(()=>inspectGlb(blob.buffer));
  }
  assert.throws(()=>metadata(meta,true));
  assert.throws(()=>metadata({...meta,license:''},false));
  assert.throws(()=>metadata({...meta,pitch:45},false));
});

test('R3.1a | regras por categoria, escala física e leitura por ID',async()=>{
  const id='glb-'+await digest(bytes);
  const item={bytes,id,meta,size:[1,1,1],restricted:false};
  const source=createRegion(32);
  const obj={asset:id,id:'obj',x:6,z:5,scale:1,yaw:0};
  try{
    register(item);
    const map=compileRegion(source);
    assert.equal(footprint(obj).area.width,2);
    assert.ok(placementError(map,{...obj,pitch:1}));
    assert.ok(placementError(map,{...obj,x:15.9}));
    assert.ok(placementError(map,{...obj,scale:5.1}));
    assert.equal(footprint({...obj,decorative:true}).boxes.length,0);
    register({...item,meta:{...meta,section:'rock',pitch:60}});
    const rock={...obj,...defaults(id),x:15.9};
    assert.ok(rock.pitch);
    assert.ok(!placementError(map,rock));
    assert.equal(footprint({...rock,offset:-10}).boxes.length,0);
    source.objects.push(rock);
    assert.deepEqual(parseRegion(serializeRegion(source)).source.objects,[rock]);
  }finally{unregister(id);}
});
