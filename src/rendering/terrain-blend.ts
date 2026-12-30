import { tiles } from '../forge/catalog.ts';

import { capacity } from '../forge/custom.ts';
const layers=tiles.length+capacity;
// A máscara métrica usa quatro vizinhos. A fina integra a mesma curva em XZ.
// A soma dos alcances é menor que meio metro, preservando o núcleo de 1 m.
export const maxFeather = 0.32;
export const maxWarp = 0.17;

export const blendFunctions = /* glsl */ `
  uniform vec2 edgeBlend;
  uniform int activeTiles;
  uniform vec3 baseScale;
  uniform float tileScale[${layers}];

  vec3 wallSample(float layer,vec2 uv,vec2 dx,vec2 dy){
    if(layer==255.) return textureGrad(dirtMap,uv,dx,dy).rgb*vec3(2.32,2.18,1.80)+vec3(.043,.025,.007);
    return textureGrad(cliffMap,vec3(uv,layer),dx,dy).rgb;
  }

  vec3 sampleTile(int layer,vec2 uv,vec2 dx,vec2 dy){
    float size=tileScale[layer];
    return textureGrad(cliffMap,vec3(uv/size,float(layer)),dx/size,dy/size).rgb;
  }

  float neighborPaint(float current,bool lane,ivec2 pixel) {
    ivec2 bound=textureSize(mixMap,0)-ivec2(1);
    vec2 code=floor(texelFetch(mixMap,clamp(pixel,ivec2(0),bound),0).rb*255.+.5);
    if(lane!=(code.y>0.)) return current;
    return lane ? code.y-1. : code.x;
  }

  vec2 edgeOffset(vec2 p,float n){
    vec2 offset=vec2(0.);
    if(edgeBlend.y>0.){
      // Reusa as frequências da cor do terreno, sem deslocar as UV das texturas.
      vec2 broad=vec2(noiseLand(p*1.7),1.-noiseLand(p*2.7));
      vec2 fine=vec2(noiseLand(p*5.),1.-noiseLand(p*13.));
      vec2 shape=.6*broad+.3*fine+.1*vec2(n,1.-n);
      offset=clamp((shape-.5)*4.,-1.,1.)*(${maxWarp}*edgeBlend.y);
    }
    return offset;
  }

  // Integral do mesmo smoothstep entre as divisas de cada texel.
  // Um diâmetro de 64 cm intercepta no máximo quatro texels de 25 cm.
  vec4 coverage(float start,float radius){
    if(radius==0.) return vec4(1.,0.,0.,0.);
    vec3 ends=smoothstep(vec3(-radius),vec3(radius),vec3(1.,2.,3.)-start);
    return vec4(ends,1.)-vec4(0.,ends);
  }

  vec2 edgeInfluence(vec2 local,vec2 dir,vec2 offset){
    vec2 edge=abs(local)-.5+dir*offset;
    float radius=${maxFeather}*edgeBlend.x;
    if(radius==0.) return vec2(greaterThan(edge,vec2(0.)));
    return smoothstep(vec2(-radius),vec2(radius),edge);
  }
`;

// Executado antes da cobertura de rocha da R3. Não mistura os canais G/A
// (material e eixo da escarpa), nem usa o código de um material como peso.
export const blendSurface = /* glsl */ `
  vec2 offsetPaint=edgeOffset(p,n);
  vec2 laneUV=p/3.6;
  vec2 gradX=dFdx(laneUV),gradY=dFdy(laneUV);
  float density=float(textureSize(mixMap,0).x)/regionSize;
  if(density>1.){
    float radius=${maxFeather}*edgeBlend.x*density;
    vec2 pos=(p+offsetPaint+regionSize*.5)*density;
    ivec2 first=ivec2(floor(pos-radius));
    vec2 start=pos-vec2(first);
    vec4 wx=coverage(start.x,radius),wy=coverage(start.y,radius);
    vec3 soil=vec3(0.);
    float stoneWeights[${layers}];
    for(int k=0;k<activeTiles;k++) stoneWeights[k]=0.;
    bool hasRock=false;
    for(int j=0;j<4;j++){
      if(wy[j]<=0.) continue;
      for(int i=0;i<4;i++){
        if(wx[i]<=0.) continue;
        int id=int(neighborPaint(floorId,surface.b>0.,first+ivec2(i,j)));
        float weight=wx[i]*wy[j];
        if(id<3) soil[id]+=weight;
        else { stoneWeights[id-3]+=weight; hasRock=true; }
      }
    }
    ground=(grass*soil.x+dust*soil.y+rocks*1.6*soil.z)*variation;
    if(hasRock) for(int k=0;k<activeTiles;k++){
      if(stoneWeights[k]>0.)
        ground+=sampleTile(k,laneUV,gradX,gradY)*((.92+.42*n)*stoneWeights[k]);
    }
  } else {
    vec2 localMeter=fract(p)-.5;
    vec2 toward=sign(localMeter);
    vec2 f=edgeInfluence(localMeter,toward,offsetPaint);
    vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
    vec4 ids=vec4(floorId);
    ivec2 here=ivec2(floor(p+regionSize*.5));
    ivec2 shift=ivec2(toward);
    if(f.x>0.) ids.y=neighborPaint(floorId,surface.b>0.,here+ivec2(shift.x,0));
    if(f.y>0.) ids.z=neighborPaint(floorId,surface.b>0.,here+ivec2(0,shift.y));
    if(f.x>0. && f.y>0.) ids.w=neighborPaint(floorId,surface.b>0.,here+shift);

    // Reaproveita as três amostras originais de solo. Na pista, busca cada
    // rocha distinta uma única vez, com gradientes das UV originais.
    vec3 floorWeights=vec3(dot(weights,vec4(equal(ids,vec4(0.)))),
                           dot(weights,vec4(equal(ids,vec4(1.)))),
                           dot(weights,vec4(equal(ids,vec4(2.)))));
    ground=(grass*floorWeights.x+dust*floorWeights.y+rocks*1.6*floorWeights.z)*variation;
    if(any(greaterThanEqual(ids,vec4(3.)))) {
      for(int k=0;k<4;k++){
        if(ids[k]<3. || weights[k]<=0.) continue;
        vec4 same=vec4(equal(ids,vec4(ids[k])));
        float w=dot(weights,same);
        vec3 tile=sampleTile(int(ids[k])-3,laneUV,gradX,gradY);
        ground+=tile*((.92+.42*n)*w);
        weights*=1.-same;
      }
    }
  }
`;
