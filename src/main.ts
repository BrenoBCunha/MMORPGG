import pinavia from './data/regions/pinavia.json' with { type: 'json' };
import './style.css';
import prototype from './data/prototype.json' with { type: 'json' };
import field from './data/regions/campo-teste.json' with { type: 'json' };
import { loadRegion, nearbyExit } from './world/region.ts';
import { Keyboard } from './input/keyboard.ts';
import { CAMERA_AZIMUTH, WorldRenderer } from './rendering/world-renderer.ts';
import { GameSession, STEP_SECONDS } from './simulation/game-session.ts';
import { element, Hud } from './ui/hud.ts';

start();

function start(): void {
  const hud = new Hud(changeZoom);
  let region: import('./world/region.ts').Region;
  try {
    const preview = import.meta.env.DEV && new URLSearchParams(location.search).get('mapa') === 'previa'
      ? sessionStorage.getItem('region-preview') : null;
    region = loadRegion(preview ? JSON.parse(preview) : new URLSearchParams(location.search).get('mapa') === 'campo' ? field : pinavia, prototype.player.radius);
  } catch (error) {
    hud.showUnavailable(error instanceof Error ? error.message : 'Dados de região inválidos.');
    return;
  }
  hud.setRegion(region.data.name);
  const session = new GameSession(region);
  let current = session.snapshot();
  let previous = current;
  const viewport = element('viewport');
  const { minZoom, maxZoom, zoomStep } = prototype.camera;
  let zoom = 1;
  let world: WorldRenderer;

  try {
    world = new WorldRenderer(viewport, current, region.data, region.trees);
    world.render(current, current, 0, 0, null);
  } catch (error) {
    console.error(error);
    hud.showUnavailable();
    return;
  }

  function changeZoom(direction: number): void {
    const nextZoom = Number((zoom + direction * zoomStep).toFixed(2));
    zoom = Math.max(minZoom, Math.min(maxZoom, nextZoom));
    world.setZoom(zoom);
    hud.updateZoom(zoom);
  }

  const keyboard = new Keyboard(CAMERA_AZIMUTH);
  let previousTime: number | undefined;
  let accumulator = 0;
  let active = false;

  function setActive(value: boolean): void {
    active = value;
    previousTime = undefined;
    accumulator = 0;
    previous = current;
    keyboard.reset();
    session.cancelDestination();
    hud.setBlocked(false);
    hud.setPaused(!active);
  }

  function refreshFocus(): void {
    setActive(!document.hidden && document.hasFocus());
  }

  window.addEventListener('blur', () => setActive(false));
  window.addEventListener('focus', refreshFocus);
  document.addEventListener('visibilitychange', refreshFocus);

  world.canvas.addEventListener('click', (event) => {
    if (!active || event.button !== 0) {
      return;
    }

    const destination = world.pointAt(event.clientX, event.clientY);
    if (destination) {
      hud.setBlocked(!session.moveTo(destination));
    }
  });

  world.canvas.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.deltaY === 0) {
      return;
    }

    event.preventDefault();
    changeZoom(-Math.sign(event.deltaY));
  }, { passive: false });

  new ResizeObserver(() => world.resize()).observe(viewport);
  function updatePosition(): void {
    hud.updatePosition(current, nearbyExit(region.data.exits, current)?.name);
  }
  updatePosition();
  hud.updateZoom(zoom);
  refreshFocus();

  function frame(time: number): void {
    // Limita a recuperação a 250 ms após uma interrupção de renderização.
    const elapsed = active && previousTime !== undefined
      ? Math.min((time - previousTime) / 1000, 0.25)
      : 0;
    previousTime = time;
    accumulator += elapsed;

    const beforeFrame = current;
    while (accumulator >= STEP_SECONDS) {
      previous = current;
      const direction = keyboard.direction();
      if (direction.x !== 0 || direction.z !== 0) {
        hud.setBlocked(false);
      }
      current = session.step(direction);
      accumulator -= STEP_SECONDS;
    }

    if (current.x !== beforeFrame.x || current.z !== beforeFrame.z) {
      updatePosition();
    }
    world.render(previous, current, accumulator / STEP_SECONDS, elapsed, session.destination());
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
