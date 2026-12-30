// As quatro influências usam centros de texels vizinhos no plano XZ.
// A soma dos alcances é menor que meio metro, preservando o núcleo de 1 m.
export const maxFeather = 0.32;
export const maxWarp = 0.17;

export const blendFunctions = /* glsl */ `
  uniform vec2 edgeBlend;

  float neighborPaint(ivec2 pixel) {
    ivec2 bound=textureSize(mixMap,0)-ivec2(1);
    vec2 code=floor(texelFetch(mixMap,clamp(pixel,ivec2(0),bound),0).rb*255.+.5);
    return code.y>0. ? code.y-1. : code.x;
  }

  vec2 edgeInfluence(vec2 p,vec2 local,vec2 dir,float n){
    vec2 offset=vec2(0.);
    if(edgeBlend.y>0.){
      // Reusa as frequências da cor do terreno, sem deslocar as UV das texturas.
      vec2 broad=vec2(noiseLand(p*1.7),1.-noiseLand(p*2.7));
      vec2 fine=vec2(noiseLand(p*5.),1.-noiseLand(p*13.));
      vec2 shape=.6*broad+.3*fine+.1*vec2(n,1.-n);
      offset=clamp((shape-.5)*4.,-1.,1.)*(${maxWarp}*edgeBlend.y);
    }
    vec2 edge=abs(local)-.5+dir*offset;
    float radius=${maxFeather}*edgeBlend.x;
    if(radius==0.) return vec2(greaterThan(edge,vec2(0.)));
    return smoothstep(vec2(-radius),vec2(radius),edge);
  }
`;

// Executado antes da cobertura de rocha da R3. Não mistura os canais G/A
// (material e eixo da escarpa), nem usa o código de um material como peso.
export const blendSurface = /* glsl */ `
  vec2 localMeter=fract(p)-.5;
  vec2 toward=sign(localMeter);
  vec2 f=edgeInfluence(p,localMeter,toward,n);
  vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
  vec4 ids=vec4(floorId);
  ivec2 here=ivec2(floor(p+regionSize*.5));
  ivec2 shift=ivec2(toward);
  if(f.x>0.) ids.y=neighborPaint(here+ivec2(shift.x,0));
  if(f.y>0.) ids.z=neighborPaint(here+ivec2(0,shift.y));
  if(f.x>0. && f.y>0.) ids.w=neighborPaint(here+shift);

  // Reaproveita as três amostras originais de solo. Na pista, busca cada
  // rocha distinta uma única vez, com gradientes das UV originais.
  vec2 laneUV=p/3.6;
  vec2 gradX=dFdx(laneUV),gradY=dFdy(laneUV);
  vec3 floorWeights=vec3(dot(weights,vec4(equal(ids,vec4(0.)))),
                         dot(weights,vec4(equal(ids,vec4(1.)))),
                         dot(weights,vec4(equal(ids,vec4(2.)))));
  ground=(grass*floorWeights.x+dust*floorWeights.y+rocks*1.6*floorWeights.z)*variation;
  if(any(greaterThanEqual(ids,vec4(3.)))) {
    for(int k=0;k<4;k++){
      if(ids[k]<3. || weights[k]<=0.) continue;
      vec4 same=vec4(equal(ids,vec4(ids[k])));
      float w=dot(weights,same);
      vec3 tile=textureGrad(cliffMap,vec3(laneUV,ids[k]-3.),gradX,gradY).rgb;
      ground+=tile*((.92+.42*n)*w);
      weights*=1.-same;
    }
  }
`;
