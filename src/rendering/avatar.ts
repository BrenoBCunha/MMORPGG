import {
  AnimationMixer, Box3, BoxGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial,
} from 'three';
import knightUrl from '../assets/knight.glb?url';

type Triple = [number, number, number];

export function createAvatar() {
  const model = new Group();
  const fallback = createProceduralAvatar();
  model.add(fallback.model);

  let playback: Awaited<ReturnType<typeof loadAnimatedAvatar>> | undefined;
  let runWeight = 0;
  let gaitPhase = 0;
  let stride = 0;

  async function load(): Promise<void> {
    const avatars = [{ url: knightUrl, height: 1.75, rotation: 0 }];

    if (import.meta.env.DEV) {
      const selected = new URLSearchParams(window.location.search).get('avatar');
      if (selected === 'dwarf') {
        avatars.unshift({ url: '/local-assets/dwarf-local.glb', height: 1.55, rotation: Math.PI });
      } else if (selected === 'medieval') {
        avatars.unshift({ url: '/local-assets/medieval-local.glb', height: 1.75, rotation: 0 });
      } else if (selected === 'paladin' || (selected === null && import.meta.env.HAS_PALADIN)) {
        avatars.unshift({ url: '/local-assets/paladin-local.glb', height: 1.75, rotation: 0 });
      }
    }

    for (const avatar of avatars) {
      try {
        playback = await loadAnimatedAvatar(avatar.url, avatar.height, avatar.rotation);
        model.remove(fallback.model);
        model.add(playback.scene);
        return;
      } catch (error) {
        console.warn('Falha ao carregar o avatar.', avatar.url, error);
      }
    }
  }

  void load();

  return {
    model,
    update(moving: boolean, elapsed: number) {
      if (playback) {
        runWeight = MathUtils.damp(runWeight, Number(moving), 16, elapsed);
        playback.idle.setEffectiveWeight(1 - runWeight);
        playback.run.setEffectiveWeight(runWeight);
        playback.mixer.update(elapsed);
        return;
      }

      if (moving) gaitPhase += elapsed * 14;
      const targetStride = moving ? Math.sin(gaitPhase) * 0.60 : 0;
      stride = MathUtils.damp(stride, targetStride, 20, elapsed);
      fallback.setStride(stride);
    },
  };
}

async function loadAnimatedAvatar(url: string, height: number, rotation: number) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene, animations } = await new GLTFLoader().loadAsync(url);
  const idleClip = animations.find((clip) => clip.name === 'Idle');
  const runClip = animations.find((clip) => clip.name === 'Run')
    ?? animations.find((clip) => clip.name === 'Walk');
  if (!idleClip || !runClip) {
    throw new Error('O avatar precisa de clipes de repouso e locomoção.');
  }

  const mixer = new AnimationMixer(scene);
  const idle = mixer.clipAction(idleClip).play();
  const run = mixer.clipAction(runClip).setEffectiveWeight(0).play();
  mixer.update(0);

  scene.rotation.y = rotation;
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene, true);
  const modelHeight = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(modelHeight) || modelHeight <= 0) {
    throw new Error('O avatar não tem altura válida.');
  }
  const scale = height / modelHeight;
  scene.scale.multiplyScalar(scale);
  scene.position.y -= bounds.min.y * scale;
  scene.traverse((object) => {
    if (object instanceof Mesh) object.castShadow = true;
  });

  return { scene, mixer, idle, run };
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
