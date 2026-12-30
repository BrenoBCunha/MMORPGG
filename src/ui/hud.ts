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
  #regionName = element('region-name');
  #exitHint = element('exit-hint');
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

  attachRaceSelector<T extends string>(
    choices: { id: T; label: string }[],
    change: (id: T) => Promise<T | undefined>,
  ) {
    const select = document.createElement('select');
    select.className = 'race';
    select.setAttribute('aria-label', 'Raça');
    for (const { id, label } of choices) select.add(new Option(label, id));
    if (choices.length > 1) this.#zoomOut.before(select);
    let revision = 0;
    const switchRace = async () => {
      const request = ++revision;
      const choice = choices[select.selectedIndex]!;
      select.blur();
      const active = await change(choice.id);
      if (request !== revision) return;
      select.value = active ?? choices[0]!.id;
      select.title = active === choice.id ? 'Raça' : 'Falha ao carregar ' + choice.label;
    };
    select.addEventListener('change', switchRace);
    void switchRace();
  }

  setRegion(name: string): void {
    this.#regionName.textContent = name;
    document.title = name + ' · MMORPG';
  }

  updatePosition(player: PlayerSnapshot, exitName?: string): void {
    const hint = exitName ? exitName + ' · Passagem bloqueada' : '';
    if (this.#exitHint.textContent !== hint) {
      this.#exitHint.textContent = hint;
      this.#exitHint.hidden = !hint;
    }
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

  showUnavailable(message = 'Não foi possível iniciar o WebGL no navegador.'): void {
    this.#coordinates.hidden = true;
    this.#controls.hidden = true;
    this.#status.textContent = message;
    this.#status.hidden = false;
  }
}

function formatCoordinate(value: number): string {
  return coordinateFormat.format(Math.round(value * 10) / 10 || 0);
}
