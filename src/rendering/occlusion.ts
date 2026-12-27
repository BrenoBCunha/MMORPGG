import { Box3, Plane, Ray, Vector3, type Material } from 'three';
import type { RegionObject } from '../world/region.ts';

// Cada estrutura mantém seu próprio plano de corte. Sombras e volumes de
// colisão continuam inteiros mesmo quando o telhado sai de vista.
export class Occlusion {
  readonly #items: { bounds: Box3; plane: Plane; height: number; base: number }[] = [];
  readonly #ray = new Ray();

  register(object: RegionObject, materials: Set<Material>) {
    const { x, z, width, depth, height } = object;
    // O poço inclui uma cobertura acima da altura da base no mapa.
    if (height <= 1.8 && object.kind !== 'well') return;
    const top = Math.max(height + 1.5, object.kind === 'well' ? 4.4 : 0);
    const base =
      object.kind === 'tower' ? 0.78 : object.kind === 'house' || object.kind === 'shed' ? 0.56 : 0.22;
    const bounds = new Box3(
      new Vector3(x - width / 2 - 0.8, 0, z - depth / 2 - 0.8),
      new Vector3(x + width / 2 + 0.8, top, z + depth / 2 + 0.8),
    );
    const plane = new Plane(new Vector3(0, -1, 0), top);
    for (const material of materials) material.clippingPlanes = [plane];
    this.#items.push({ bounds, plane, height: top, base });
  }

  update(focus: Vector3, cameraOffset: Vector3, elapsed: number) {
    this.#ray.direction.copy(cameraOffset).normalize();
    this.#ray.origin.copy(focus);
    this.#ray.origin.y = 0.15;
    for (const { bounds, plane, height, base } of this.#items) {
      // Evita baixar uma fachada quando o personagem já passou à frente.
      const obstructing =
        this.#ray.intersectsBox(bounds) &&
        !(
          (this.#ray.direction.x > 0 && focus.x >= bounds.max.x - 0.8) ||
          (this.#ray.direction.z > 0 && focus.z >= bounds.max.z - 0.8)
        );
      const target = obstructing ? base : height;
      const step = height * elapsed * 7;
      plane.constant += Math.max(-step, Math.min(step, target - plane.constant));
    }
  }
}
