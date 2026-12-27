import { Vector2, type Material } from 'three';

// Medidas da peça modular antes de normalizá-la em environment.ts.
// O atlas de 256 px reserva uma faixa de 1/11 da largura para cada cobertura.
const tileWidth = 23;
const density = 24;

export function roofRepeats(width: number, height: number, depth: number) {
  const slope = Math.hypot((depth * 2.02) / 4.764, (height * 2.02) / 2.559);
  return new Vector2((width * density) / tileWidth, (slope * density) / (tileWidth * 2));
}

export function tileRoof(
  material: Material,
  straw: boolean,
  width: number,
  height: number,
  depth: number,
) {
  const repeats = roofRepeats(width, height, depth);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.repeats = { value: repeats };
    shader.uniforms.tileStart = { value: new Vector2(straw ? 116 : 140, straw ? 99 : 102) };
    shader.vertexShader =
      'uniform vec2 repeats; varying vec3 slopeUv;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      // A cumeeira está em z=-2 e a peça mede 4 unidades no eixo X.
      slopeUv = vec3(vec2(position.x/4.0,abs(position.z+2.0)/2.02)*repeats,normal.y);
      `,
      );
    shader.fragmentShader =
      'uniform vec2 tileStart; varying vec3 slopeUv;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      if(slopeUv.z>0.45) {
        vec2 span=vec2(23.0,46.0)/256.0;
        vec2 start=tileStart/256.0;
        // Derivadas contínuas evitam linhas borradas na emenda entre telhas.
        diffuseColor *= textureGrad(map,start+fract(slopeUv.xy)*span,
          dFdx(slopeUv.xy)*span,dFdy(slopeUv.xy)*span);
      } else {
        #include <map_fragment>
      }
      `,
      );
  };
}
