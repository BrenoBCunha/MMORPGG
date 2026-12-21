import prototype from '../data/prototype.json' with { type: 'json' };
import type { PlayerSnapshot } from '../simulation/game-session.ts';

const coordinateFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) {
    throw new Error(`Elemento #${id} ausente na interface.`);
  }
  return node as T;
}

export class Hud {
  #positionX = element('position-x');
  #positionZ = element('position-z');
  #coordinates = element('coordinates');
  #controls = element('controls');
  #status = element('status');
  #navigationStatus = element('navigation-status');
  #zoomOut = element<HTMLButtonElement>('zoom-out');
  #zoomIn = element<HTMLButtonElement>('zoom-in');
  #zoomValue = element('zoom-value');

  constructor(changeZoom: (direction: number) => void) {
    this.#zoomOut.addEventListener('click', () => changeZoom(-1));
    this.#zoomIn.addEventListener('click', () => changeZoom(1));
  }

  updatePosition(player: PlayerSnapshot): void {
    this.#positionX.textContent = formatCoordinate(player.x);
    this.#positionZ.textContent = formatCoordinate(player.z);
  }

  updateZoom(zoom: number): void {
    this.#zoomValue.textContent = `${Math.round(zoom * 100)}%`;
    this.#zoomOut.disabled = zoom <= prototype.camera.minZoom;
    this.#zoomIn.disabled = zoom >= prototype.camera.maxZoom;
  }

  setPaused(paused: boolean): void {
    this.#status.textContent = paused ? 'Em pausa. Volte à janela para continuar.' : '';
    this.#status.hidden = !paused;
  }

  setBlocked(blocked: boolean): void {
    this.#navigationStatus.toggleAttribute('hidden', !blocked);
  }

  showUnavailable(): void {
    this.#coordinates.hidden = true;
    this.#controls.hidden = true;
    this.#status.textContent = 'Não foi possível iniciar o WebGL no navegador.';
    this.#status.hidden = false;
  }
}

function formatCoordinate(value: number): string {
  return coordinateFormat.format(Math.round(value * 10) / 10 || 0);
}
