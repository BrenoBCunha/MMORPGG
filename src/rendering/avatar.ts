import {
  AnimationMixer, Box3, BoxGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial,
  NearestFilter, NearestMipmapNearestFilter, SkinnedMesh, Texture, Vector3,
} from 'three';

type Triple = [number, number, number];

// Alturas em metros e cadências para 4 unidades/s, medidas durante o apoio.
export const races = {
  dwarf: { label: 'Anão', height: 1.4, cadence: 1.14 },
  human: { label: 'Humano', height: 1.8, cadence: 1.14 },
  elf: { label: 'Elfo', height: 1.85, cadence: 1.14 },
};
export type Race = keyof typeof races;

function release(scene: Group) {
  const maps = new Set<Texture>();
  scene.traverse(object => {
    if (object instanceof SkinnedMesh) object.skeleton.dispose();
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) maps.add(value);
      }
      material.dispose();
    }
  });
  for (const map of maps) {
    map.dispose();
    if (map.image instanceof ImageBitmap) map.image.close();
  }
}

export function createAvatar() {
  const model = new Group();
  const fallback = createProceduralAvatar();
  model.add(fallback.model);

  let playback: Awaited<ReturnType<typeof loadAnimatedAvatar>> | undefined;
  let runWeight = 0;
  let running = false;
  let gaitPhase = 0;
  let stride = 0;
  // Só a escolha mais recente pode substituir a cena, inclusive após uma falha.
  let revision = 0;
  let race: Race | undefined;

  async function select(next: Race) {
    const request = ++revision;
    if (next === race) return race;
    try {
      const loaded = await loadAnimatedAvatar(next);
      if (request !== revision) {
        loaded.dispose();
        return race;
      }
      if (playback) {
        loaded.run.time = playback.run.time;
        loaded.idle.time = playback.idle.time;
        playback.dispose();
      } else {
        model.remove(fallback.model);
        release(fallback.model);
      }
      playback = loaded;
      race = next;
      model.add(loaded.scene);
      update(running, 0);
    } catch (error) {
      console.warn('Falha ao carregar ' + races[next].label, error);
    }
    return race;
  }

  function update(moving: boolean, elapsed: number) {
    const started = moving && !running && runWeight < 0.1;
    running = moving;
    runWeight = MathUtils.damp(runWeight, Number(moving), 16, elapsed);
    if (playback) {
      // O clipe do Quaternius começa no contato do pé esquerdo.
      if (started) playback.run.reset().play();
      playback.idle.setEffectiveWeight(1 - runWeight);
      playback.run.setEffectiveWeight(runWeight);
      playback.mixer.update(elapsed);
      playback.ground?.(runWeight);
      return;
    }

    if (moving) gaitPhase += elapsed * 14;
    const targetStride = moving ? Math.sin(gaitPhase) * 0.60 : 0;
    stride = MathUtils.damp(stride, targetStride, 20, elapsed);
    fallback.setStride(stride);
  }

  return {
    model,
    update,
    select,
    dispose() {
      revision++;
      if (playback) playback.dispose();
      else {
        model.remove(fallback.model);
        release(fallback.model);
      }
    },
  };
}

async function loadAnimatedAvatar(race: Race) {
  const { height, cadence } = races[race];
  const url = import.meta.env.BASE_URL + 'characters/' + race + '.glb';
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene, animations } = await new GLTFLoader().loadAsync(url);
  const idleClip = animations.find((clip) => clip.name === 'Idle');
  const runClip = animations.find((clip) => clip.name === 'Run');
  if (!idleClip || !runClip) {
    release(scene);
    throw new Error('O avatar precisa de clipes de repouso e locomoção.');
  }

  const mixer = new AnimationMixer(scene);
  const idle = mixer.clipAction(idleClip).play();
  const run = mixer.clipAction(runClip).setEffectiveWeight(0).play();
  run.setEffectiveTimeScale(cadence);
  mixer.update(0);

  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene, true);
  const modelHeight = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(modelHeight) || modelHeight <= 0) {
    release(scene);
    throw new Error('O avatar não tem altura válida.');
  }
  const scale = height / modelHeight;
  scene.scale.multiplyScalar(scale);
  scene.position.y -= bounds.min.y * scale;
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      const map = object.material.map;
      if (map) {
        map.generateMipmaps = true;
        map.magFilter = NearestFilter;
        map.minFilter = NearestMipmapNearestFilter;
      }
    }
  });

  return {
    scene, mixer, idle, run, ground: groundTransition(scene),
    dispose() {
      scene.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      release(scene);
    },
  };
}

// A mistura das rotações pode enterrar a sola mesmo com ambos os clipes apoiados.
function groundTransition(scene: Group) {
  const mesh = scene.getObjectByProperty('isSkinnedMesh', true);
  if (!(mesh instanceof SkinnedMesh)) return;
  const positions = mesh.geometry.getAttribute('position');
  const boots: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0.2) boots.push(i);
  }
  const point = new Vector3();
  const base = scene.position.y;
  return (weight: number) => {
    scene.position.y = base;
    if (weight < 0.001 || weight > 0.999) return;
    scene.updateMatrixWorld(true);
    let floor = 0;
    for (const i of boots) floor = Math.min(floor, mesh.getVertexPosition(i, point).y);
    scene.position.y -= floor * scene.scale.y;
  };
}

function createProceduralAvatar() {
  const model = new Group();
  const geometry = new BoxGeometry();
  const cloth = new MeshStandardMaterial({ color: 0x2b6271 });
  const trim = new MeshStandardMaterial({ color: 0xc19758 });
  const leather = new MeshStandardMaterial({ color: 0x41312d });
  const boots = new MeshStandardMaterial({ color: 0x282b34 });
  const steel = new MeshStandardMaterial({ color: 0x8496a5, roughness: 0.65 });
  const visor = new MeshStandardMaterial({ color: 0x26333d });

  function box(parent: Group, material: MeshStandardMaterial, size: Triple, offset: Triple) {
    const mesh = new Mesh(geometry, material);
    mesh.scale.set(...size);
    mesh.position.set(...offset);
    mesh.castShadow = true;
    parent.add(mesh);
  }

  box(model, cloth, [0.53, 0.56, 0.33], [0, 1.14, 0]);
  box(model, cloth, [0.51, 0.18, 0.37], [0, 0.78, 0]);
  box(model, leather, [0.54, 0.12, 0.37], [0, 0.91, 0]);
  box(model, trim, [0.1, 0.09, 0.04], [0, 0.91, 0.197]);
  box(model, trim, [0.07, 0.23, 0.02], [0, 1.21, 0.17]);

  const helmet = new Mesh(new CylinderGeometry(0.17, 0.22, 0.39, 8), steel);
  helmet.position.y = 1.6;
  helmet.castShadow = true;
  model.add(helmet);
  box(model, visor, [0.28, 0.065, 0.06], [0, 1.59, 0.177]);
  box(model, steel, [0.045, 0.16, 0.05], [0, 1.59, 0.222]);

  const legs: Group[] = [];
  const arms: Group[] = [];

  for (const side of [-1, 1]) {
    const leg = new Group();
    leg.position.set(side * 0.14, 0.74, 0);
    box(leg, leather, [0.22, 0.48, 0.24], [0, -0.23, 0]);
    box(leg, boots, [0.23, 0.27, 0.25], [0, -0.56, 0]);
    box(leg, boots, [0.23, 0.13, 0.32], [0, -0.675, 0.045]);
    legs.push(leg);

    const arm = new Group();
    arm.position.set(side * 0.325, 1.34, 0);
    box(arm, cloth, [0.15, 0.48, 0.19], [0, -0.25, 0]);
    box(arm, steel, [0.2, 0.19, 0.25], [0, -0.07, 0]);
    box(arm, leather, [0.16, 0.19, 0.2], [0, -0.47, 0]);
    arms.push(arm);

    model.add(leg, arm);
  }

  return {
    model,
    setStride(stride: number) {
      for (const [index, leg] of legs.entries()) {
        leg.rotation.x = index === 0 ? stride : -stride;
      }
      for (const [index, arm] of arms.entries()) {
        arm.rotation.x = index === 0 ? -stride * 0.7 : stride * 0.7;
      }
    },
  };
}
