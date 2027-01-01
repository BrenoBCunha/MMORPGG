import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import village from '../src/data/regions/village.json' with {type:'json'};
import {catalog,forgeLiveProps,published} from '../src/forge/catalog.ts';
import {compileRegion,createRegion,parseRegion,serializeRegion} from '../src/forge/region.ts';
import {footprint,placeObject,placementError} from '../src/forge/placement.ts';

const CONVERTED=['Well','Stall','Wood','Bale','Cart','Log'] as const;
const ROCKS=['Stone','Moss'] as const;
const FIXED_IMPOSTORS=['Stump'] as const;

function parseGlb(buf:Buffer){
  assert.equal(buf.subarray(0,4).toString('ascii'),'glTF');
  const jsonLen=buf.readUInt32LE(12);
  const gltf=JSON.parse(buf.subarray(20,20+jsonLen).toString('utf8'));
  const bin=buf.subarray(20+jsonLen+8);
  let tris=0;
  for(const mesh of gltf.meshes??[]){
    for(const p of mesh.primitives??[]){
      const acc=gltf.accessors[p.indices??p.attributes.POSITION];
      tris+=acc.count/3;
    }
  }
  const images:{mime:string;width:number;height:number;bytes:number}[]=[];
  for(const img of gltf.images??[]){
    const bv=gltf.bufferViews[img.bufferView];
    const off=bv.byteOffset??0;
    const blob=bin.subarray(off,off+bv.byteLength);
    let width=0,height=0;
    if(img.mimeType==='image/png'){
      width=blob.readUInt32BE(16);
      height=blob.readUInt32BE(20);
    }else if(img.mimeType==='image/jpeg'){
      let i=2;
      while(i<blob.length && blob[i]===0xff){
        const mk=blob[i+1]!;
        if(mk===0xc0 || mk===0xc1 || mk===0xc2){
          height=blob.readUInt16BE(i+5);
          width=blob.readUInt16BE(i+7);
          break;
        }
        i+=2+blob.readUInt16BE(i+2);
      }
    }
    images.push({mime:img.mimeType,width,height,bytes:bv.byteLength});
  }
  return {bytes:buf.length,tris,materials:(gltf.materials??[]).length,images};
}

test('M2.7.3e-R2 | seis objetos convertidos para 3D instanciado com texturas <= 256x256 e rotação livre',()=>{
  assert.deepEqual([...forgeLiveProps].sort(),[...CONVERTED,...ROCKS].sort());
  for(const id of CONVERTED){
    const item=published.get(id)!;
    const meta=village.outdoors[id];
    assert.equal(item.render,'3D');
    assert.equal(item.rotation,'free');
    assert.equal(item.file,'forge/props/'+id+'.glb');
    assert.deepEqual(item.xyz,meta.xyz);
    const glbPath='public/'+item.file;
    assert.ok(existsSync(glbPath),glbPath);
    const info=parseGlb(readFileSync(glbPath));
    assert.equal(info.materials,1,id);
    assert.ok(info.tris>0 && info.tris<=5000,`${id}: ${info.tris} tris`);
    assert.ok(info.bytes<=320_000,`${id}: ${info.bytes} bytes`);
    assert.ok(info.images.length>=1,id);
    for(const img of info.images){
      assert.ok(img.width>0 && img.width<=256 && img.height>0 && img.height<=256,
        `${id}: textura ${img.width}x${img.height} excede 256x256`);
    }

    // Validação de rotação livre e colisor rotacionado em 360°.
    const base=compileRegion(createRegion(64));
    for(const deg of [0,45,90,135,270]){
      const yaw=deg*Math.PI/180;
      const p={id:'test-'+id,asset:id,x:-12,z:0,scale:1,yaw};
      assert.equal(placementError(base,p),'',`${id} a ${deg}°`);
      const compiled=compileRegion(placeObject(base.source,p));
      assert.equal(compiled.region.data.objects[0]!.width,footprint(p).area.width);
      assert.equal(compiled.region.data.objects[0]!.depth,footprint(p).area.depth);
      assert.ok(!compiled.region.navigation.isWalkable(p));
    }
  }
});

test('M2.7.3e-R2 | toco permanece Depth Impostor com orientação fixa',()=>{
  for(const id of FIXED_IMPOSTORS){
    const item=published.get(id)!;
    assert.equal(item.render,'Depth Impostor');
    assert.equal(item.rotation,'fixed');
    assert.equal(item.file,'pinavia/village.json#'+id);
    const base=compileRegion(createRegion(64));
    const err=placementError(base,{id:'fix-'+id,asset:id,x:-12,z:0,scale:1,yaw:Math.PI/4});
    assert.match(err,/Orientação fixa/);
  }
  const propItems=catalog.filter(m=>m.section==='prop');
  assert.equal(propItems.filter(m=>m.render==='3D').length,14); // 7 originais + Fence + 6 R2
  assert.equal(propItems.filter(m=>m.render==='Depth Impostor').length,1); // Stump
});

test('M2.7.3e-R2 | Pinávia padrão e alternativas Depth Impostor permanecem intactas',()=>{
  const pack=JSON.parse(readFileSync('public/pinavia/village.json','utf8'));
  for(const id of [...CONVERTED,...ROCKS,...FIXED_IMPOSTORS]){
    assert.equal('live' in village.outdoors[id],false,`${id} não deve alterar Pinávia padrão`);
    assert.ok(pack[id] && pack[id+'_depth'] && pack[id+'_sun'],`${id} impostor preservado`);
  }
});

test('M2.7.3e-R2 | compatibilidade com mapas anteriores e persistência de orientação livre',()=>{
  for(const file of ['public/regions/objetos-273e.json','public/regions/experimental.json']){
    const map=parseRegion(readFileSync(file,'utf8'));
    assert.deepEqual(parseRegion(serializeRegion(map.source)).source.objects,map.source.objects);
  }
  const demo=parseRegion(readFileSync('public/regions/objetos-273e.json','utf8'));
  const cart=demo.source.objects.find(o=>o.asset==='Cart')!;
  const rotated={...cart,yaw:Math.PI/6};
  const next=compileRegion(placeObject(demo.source,rotated));
  const reopened=parseRegion(serializeRegion(next.source));
  assert.equal(reopened.source.objects.find(o=>o.id===cart.id)!.yaw,Math.PI/6);
});
