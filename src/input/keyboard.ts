import type { DirectionXZ } from '../simulation/game-session.ts';
import { toWorldDirection } from './movement.ts';

const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);

export class Keyboard {
  #pressed = new Set<string>();

  constructor(private readonly cameraAzimuth: number) {
    window.addEventListener('keydown', (event) => {
      if (
        !movementKeys.has(event.code) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.defaultPrevented ||
        document.hidden ||
        !document.hasFocus()
      ) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches('input, select, textarea'))
      ) {
        return;
      }

      this.#pressed.add(event.code);
    });

    window.addEventListener('keyup', (event) => {
      this.#pressed.delete(event.code);
    });
  }

  direction(): DirectionXZ {
    const right = Number(this.#pressed.has('KeyD')) - Number(this.#pressed.has('KeyA'));
    const forward = Number(this.#pressed.has('KeyW')) - Number(this.#pressed.has('KeyS'));
    return toWorldDirection(right, forward, this.cameraAzimuth);
  }

  reset(): void {
    this.#pressed.clear();
  }
}
