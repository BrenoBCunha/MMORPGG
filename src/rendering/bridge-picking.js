import { Vector3 } from 'three';

export function bridgePicking(getFloor, deckHeight) {
  return {
    plank: (x, z) => (Math.abs(x - 29.5) < 2.5 && Math.abs(z - 10) < 3 ? 0.096 : 0),
    pick(ray) {
      const hit = ray.intersectObject(getFloor(), false)[0]?.point;
      const r = ray.ray;
      const deck = r.at((deckHeight + 0.096 - r.origin.y) / r.direction.y, new Vector3());
      return this.plank(deck.x, deck.z) && (!hit || hit.y < deck.y) ? deck : hit;
    },
  };
}
