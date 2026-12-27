import { DataTexture, LinearFilter, RedFormat } from 'three';

// Máscara técnica de contato no plano XZ. Geração única por região.
// Preserva sombras curtas mesmo onde os tufos têm poucos pixels na tela.
export class ContactMap {
  readonly texture: DataTexture;
  readonly #size: number;
  readonly #data: Uint8Array;
  readonly #scale = 8;

  constructor(halfSize: number) {
    this.#size = Math.ceil(2 * halfSize * this.#scale);
    this.#data = new Uint8Array(this.#size ** 2).fill(255);
    this.texture = new DataTexture(this.#data, this.#size, this.#size, RedFormat);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.texture.needsUpdate = true;
  }

  shade(x: number, z: number, radius: number, strength: number, width = 0, depth = 0) {
    const size = this.#size;
    const cx = size / 2 + x * this.#scale - 0.5,
      cy = size / 2 - z * this.#scale - 0.5;
    const r = radius * this.#scale,
      w = (width * this.#scale) / 2,
      h = (depth * this.#scale) / 2;
    for (let j = Math.max(0, Math.floor(cy - r - h)); j <= Math.min(size - 1, cy + r + h); j++) {
      for (let i = Math.max(0, Math.floor(cx - r - w)); i <= Math.min(size - 1, cx + r + w); i++) {
        const dx = Math.max(0, Math.abs(i - cx) - w),
          dy = Math.max(0, Math.abs(j - cy) - h);
        const falloff = Math.max(0, 1 - (dx * dx + dy * dy) / (r * r));
        const index = j * size + i;
        // A amostra mais próxima domina, sem acumular manchas em áreas densas.
        this.#data[index] = Math.min(
          this.#data[index]!,
          Math.round(255 * (1 - strength * falloff * falloff)),
        );
      }
    }
  }
}
