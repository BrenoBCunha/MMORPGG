import { villageData, villageStart } from './data/regions/village.js';
import { attachMap } from './ui/minimap.js';
import './style.css';
import prototype from './data/prototype.json' with { type: 'json' };
import field from './data/regions/campo-teste.json' with { type: 'json' };
import { loadRegion, nearbyExit } from './world/region.ts';
import { Keyboard } from './input/keyboard.ts';
import { CAMERA_AZIMUTH, WorldRenderer } from './rendering/world-renderer.ts';
import { GameSession, STEP_SECONDS } from './simulation/game-session.ts';
import { races, type Race } from './rendering/avatar.ts';
import { element, Hud } from './ui/hud.ts';

export async function start(loadForge?: () => Promise<import('./forge/region.ts').CompiledRegion>): Promise<void> {
  const hud = new Hud(changeZoom);
  let region: import('./world/region.ts').Region;
  const query = new URLSearchParams(loadForge ? '' : location.search);
  const lab = import.meta.env.DEV && query.get('mapa') === 'hybrid';
  let forge: import('./forge/region.ts').CompiledRegion | undefined;
  let standard = false;
  try {
    const preview = import.meta.env.DEV && query.get('mapa') === 'previa'
      ? sessionStorage.getItem('region-preview') : null;
    standard = !lab && !preview && query.get('mapa') !== 'campo';
    if (standard && !import.meta.env.HAS_PINAVIA) {
      hud.showUnavailable('Pinávia M2.5.11 exige os pacotes privados descritos em PIPELINE_3D. ');
      const link = document.createElement('a');
      link.href = './?mapa=campo';
      link.textContent = 'Abrir campo de testes';
      link.style.color = 'inherit';
      element('status').append(link);
      return;
    }
    if (loadForge) {
      forge = await loadForge();
      region = forge.region;
    } else {
      const data = lab ? (await import('./data/regions/hybrid.ts')).hybrid
        : preview ? JSON.parse(preview) : query.get('mapa') === 'campo' ? field : villageData();
      region = loadRegion(data, prototype.player.radius);
      if (standard) region.spawn = villageStart;
    }
  } catch (error) {
    hud.showUnavailable(error instanceof Error ? error.message : 'Dados de região inválidos.');
    return;
  }
  hud.setRegion(region.data.name);
  let session = new GameSession(region);
  let current = session.snapshot();
  let previous = current;
  const viewport = element('viewport');
  const { minZoom, maxZoom, zoomStep } = prototype.camera;
  let zoom = 1;
  let world: WorldRenderer;

  let map: ReturnType<typeof attachMap> | undefined;
  try {
    const village = standard ? await (await import('./rendering/pinavia.js')).createPinavia(forge) : undefined;
    const layer = lab ? await (await import('./rendering/hybrid.ts')).createHybrid(p => session.moveTo(p)) : undefined;
    world = new WorldRenderer(viewport, current, region.data, region.trees, layer, village);
    world.render(current, current, 0, 0, null);
    hud.attachRaceSelector(
      (Object.keys(races) as Race[]).map(id => ({ id, label: races[id].label })),
      id => world.selectRace(id),
    );
    if (village) {
      if (!forge) map = attachMap(region, (p: { x: number; z: number }) => hud.setBlocked(!session.moveTo(p)), village);
      await village.init(region, (navigation: typeof region.navigation, spawn: typeof region.spawn) => {
        session = new GameSession({ navigation, spawn });
        previous = current = session.snapshot();
        updatePosition();
      }, (value: number) => changeZoom(Math.round((value - zoom) / zoomStep)));
    }
  } catch (error) {
    console.error(error);
    hud.showUnavailable(forge ? 'Falha ao renderizar a região experimental. Confira os pacotes de Pinávia e o WebGL.' : standard ? 'Pinávia M2.5.11 indisponível. Confira os pacotes privados e WebGL. Campo de teste disponível em ?mapa=campo.' : lab ? 'Laboratório indisponível. Confira local-assets/sprites e o WebGL.' : undefined);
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
      const found = session.moveTo(destination);
      const end = session.destination();
      // O A* pode escolher a borda acessível mais próxima de uma área isolada.
      const projected = forge && end && Math.hypot(end.x-destination.x,end.z-destination.z) > .001;
      hud.setBlocked(!found || !!projected);
    }
  });

  world.canvas.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.deltaY === 0) {
      return;
    }

    event.preventDefault();
    changeZoom(-Math.sign(event.deltaY));
  }, { passive: false });

  const resize = new ResizeObserver(() => world.resize());
  resize.observe(viewport);
  function updatePosition(): void {
    map?.(current, session.destination());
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
    animation = requestAnimationFrame(frame);
  }

  let animation = requestAnimationFrame(frame);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(animation);
    resize.disconnect();
    world.dispose();
  });
  if (import.meta.env.DEV && query.has('profile')) {
    Object.assign(window, { labStats: () => ({ ...world.stats(), ...current, zoom, destination: session.destination() }) });
  }
}
