import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, Vector3 } from 'three';
import { Occlusion } from '../src/rendering/occlusion.ts';

test('apenas a estrutura em primeiro plano baixa e volta sem recortar sua sombra', () => {
  const occlusion = new Occlusion();
  const front = new MeshStandardMaterial();
  const back = new MeshStandardMaterial();
  const house = { id: 'casa', kind: 'house', x: 3, z: 3, width: 3, depth: 3, height: 6 };
  occlusion.register(house, new Set([front]));
  occlusion.register({ ...house, x: -3, z: -3 }, new Set([back]));
  const camera = new Vector3(1, 1, 1);
  const plane = front.clippingPlanes![0]!;
  const initial = plane.constant;
  occlusion.update(new Vector3(0, 0.7, 0), camera, 0.05);
  assert.ok(plane.constant < initial && plane.constant > 1);
  occlusion.update(new Vector3(0, 0.7, 0), camera, 0.25);
  assert.ok(plane.constant > 0 && plane.constant < 1);
  assert.equal(back.clippingPlanes![0]!.constant, initial);
  assert.equal(front.clipShadows, false);
  occlusion.update(new Vector3(8, 0.7, 0), camera, 0.25);
  assert.equal(plane.constant, initial);
});
