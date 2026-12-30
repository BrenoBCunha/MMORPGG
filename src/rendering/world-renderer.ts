import { landscape } from './landscape.ts';
import { vegetation } from './vegetation.ts';
import { Occlusion } from './occlusion.ts';
import { terrainMesh, grain } from './terrain.ts';
import { populate } from './environment.ts';
import {
  Matrix4,
  Quaternion,
  BoxGeometry,
  Plane,
  DirectionalLight,
  HemisphereLight,
  Fog,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import prototype from '../data/prototype.json' with { type: 'json' };
import type { PlayerSnapshot } from '../simulation/game-session.ts';
import type { PositionXZ } from '../simulation/navigation.ts';
import type { RegionData, RegionObject } from '../world/region.ts';
import { createAvatar, type Race } from './avatar.ts';

const settings = prototype.camera;
export const CAMERA_AZIMUTH = MathUtils.degToRad(settings.azimuthDegrees);

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  #renderer: WebGLRenderer;
  #scene = new Scene();
  #camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  #cameraOffset = new Vector3();
  #sun = new DirectionalLight(0xffe6c4, 2.22);
  #lightOffset = new Vector3(-24, 31, 18);
  #lightRotation = new Quaternion().setFromRotationMatrix(
    new Matrix4().lookAt(this.#lightOffset, new Vector3(), new Vector3(0, 1, 0)),
  );
  #inverseLight = this.#lightRotation.clone().invert();
  #lookAt = new Vector3();
  #focus = new Vector3();
  #avatar: ReturnType<typeof createAvatar>;
  #floor = new Plane(new Vector3(0, 1, 0), 0);
  #occlusion = new Occlusion();
  #raycaster = new Raycaster();
  #pointer = new Vector2();
  #destinationMarker = new Mesh(
    new RingGeometry(0.28, 0.37, 32),
    new MeshBasicMaterial({ color: 0xffd79a }),
  );

  private tickScenery?: (seconds: number) => void;

  constructor(
    private readonly viewport: HTMLElement,
    spawn: PlayerSnapshot,
    region: RegionData,
    trees: RegionObject[],
    private readonly layer?: Awaited<ReturnType<typeof import('./hybrid.ts').createHybrid>>,
    private readonly village?: Awaited<ReturnType<typeof import('./pinavia.js').createPinavia>>,
  ) {
    this.#avatar = createAvatar();
    this.#renderer = new WebGLRenderer({ antialias: !village });
    this.#renderer.setClearColor(0x252d30);
    this.#renderer.setPixelRatio(village ? 1 : Math.min(window.devicePixelRatio, 2));
    this.#renderer.localClippingEnabled = true;
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.#renderer.domElement;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Campo com obstáculos e um avatar em perspectiva isométrica');

    if (village) {
      this.#camera.far = 200;
      this.#sun.intensity = 2.94;
      this.#sun.color.setHex(0xffe9c7);
      this.tickScenery = village.mount(this.#scene, region, trees);
    } else {
      const { ground, objects, pines } = landscape(region);
      const terrain = terrainMesh(ground);
      if (pines.length) this.#scene.fog = new Fog(0x94a798, 31, 82);
      this.#scene.add(terrain);
      const addBox = (object: RegionObject, color: number) => {
        const { width, depth, height, x, z } = object;
        const material = new MeshStandardMaterial({ color });
        const mesh = new Mesh(new BoxGeometry(width, height, depth), material);
        mesh.position.set(x, height / 2, z);
        mesh.castShadow = mesh.receiveShadow = true;
        this.#occlusion.register(object, new Set([material]));
        this.#scene.add(mesh);
      };
      for (const item of objects) {
        if (item.kind === 'water') {
          const water = new Mesh(
            new PlaneGeometry(item.width, item.depth),
            new MeshStandardMaterial({ color: 0x426e71, map: grain(item.width, item.depth, true) }),
          );
          water.rotation.x = -Math.PI / 2;
          water.position.set(item.x, item.height, item.z);
          water.receiveShadow = true;
          this.#scene.add(water);
        } else if (
          !['tree', 'house', 'shed', 'limit', 'tower', 'well', 'barrel'].includes(item.kind ?? '')
        ) {
          addBox(item, item.kind === 'ruin' ? 0x898491 : 0x947b62);
        }
      }
      for (const exit of region.exits) {
        if (!pines.length || exit.enabled) {
          addBox(exit, 0xc39246);
          continue;
        }
        // Cerca de madeira na passagem fechada, dentro do volume já reservado.
        const horizontal = exit.width > exit.depth;
        for (const sign of [-1, 1]) {
          const x = exit.x + (horizontal ? sign * (exit.width / 2 - 0.28) : 0);
          const z = exit.z + (horizontal ? 0 : sign * (exit.depth / 2 - 0.28));
          addBox({ ...exit, x, z, width: 0.24, depth: 0.24 }, 0x563b29);
        }
        for (const y of [0.39, 0.9]) {
          const beam = new Mesh(
            new BoxGeometry(horizontal ? exit.width : 0.16, 0.2, horizontal ? 0.16 : exit.depth),
            new MeshStandardMaterial({ color: 0x8d633e }),
          );
          beam.position.set(exit.x, y, exit.z);
          beam.castShadow = beam.receiveShadow = true;
          this.#scene.add(beam);
        }
      }
      if (layer) {
        // As partes abaixo do pivô do plano não devem desaparecer sob o solo.
        terrain.renderOrder = -2;
        terrain.material.depthWrite = false;
        this.#scene.add(layer.group, layer.shadow);
      } else terrain.material.aoMap = vegetation(
        this.#scene,
        region,
        [...region.objects.filter((o) => o.kind === 'tree'), ...trees, ...pines],
        this.#focus,
        ground.halfSize,
      );
    }
    this.#destinationMarker.rotation.x = -Math.PI / 2;
    this.#destinationMarker.visible = false;

    const sunlight = this.#sun;
    sunlight.castShadow = true;
    const resolution = village ? 2048 : 1024;
    sunlight.shadow.mapSize.set(resolution, resolution);
    const shadowExtent = 32;
    Object.assign(sunlight.shadow.camera, {
      left: -shadowExtent,
      right: shadowExtent,
      top: shadowExtent,
      bottom: -shadowExtent,
      far: 96,
    });
    sunlight.shadow.camera.updateProjectionMatrix();
    sunlight.shadow.normalBias = village ? 0.021 : 0.035;
    sunlight.shadow.bias = village ? -0.00008 : -0.00018;

    this.#scene.add(
      sunlight,
      sunlight.target,
      new HemisphereLight(0xe4eefc, 0x877556, village ? 1.06 : 1.58),
      this.#avatar.model,
      this.#destinationMarker,
    );

    if (!layer && !village) void populate(this.#scene, region.objects, this.#occlusion, region.bridge).catch(console.warn);
    const elevation = MathUtils.degToRad(settings.elevationDegrees);
    const distance = village ? 84 : 30;
    const horizontalDistance = Math.cos(elevation) * distance;
    this.#cameraOffset.set(
      Math.sin(CAMERA_AZIMUTH) * horizontalDistance,
      Math.sin(elevation) * distance,
      Math.cos(CAMERA_AZIMUTH) * horizontalDistance,
    );
    layer?.mount(this.#cameraOffset);
    this.#lookAt.set(spawn.x, 0.7, spawn.z);
    this.#avatar.model.rotation.y = spawn.heading;

    this.viewport.append(this.canvas);
    this.resize();
  }

  selectRace(race: Race) {
    return this.#avatar.select(race);
  }

  stats() {
    const { render, memory } = this.#renderer.info;
    return { calls: render.calls, triangles: render.triangles, textures: memory.textures,
      geometries: memory.geometries, batches: this.layer?.group.children.length };
  }

  dispose() {
    this.#avatar.dispose();
    this.layer?.dispose();
    this.#sun.shadow.dispose();
    this.#scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
        mat.map?.dispose();
        mat.aoMap?.dispose();
        mat.dispose();
      }
    });
    this.#renderer.dispose();
    this.canvas.remove();
  }

  resize(): void {
    const width = Math.max(1, this.viewport.clientWidth);
    const height = Math.max(1, this.viewport.clientHeight);
    const halfHeight = settings.viewHeight / 2;
    const halfWidth = halfHeight * (width / height);

    this.#camera.left = -halfWidth;
    this.#camera.right = halfWidth;
    this.#camera.top = halfHeight;
    this.#camera.bottom = -halfHeight;
    this.#camera.updateProjectionMatrix();
    const dpr = this.village ? window.devicePixelRatio : 1;
    this.#renderer.setSize(Math.round(width*dpr), Math.round(height*dpr), false);
  }

  setZoom(zoom: number): void {
    this.#camera.zoom = zoom;
    this.#camera.updateProjectionMatrix();
  }

  pointAt(clientX: number, clientY: number): PositionXZ | null {
    const bounds = this.canvas.getBoundingClientRect();
    this.#pointer.set(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      -((clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    this.#camera.updateMatrixWorld();
    this.#raycaster.setFromCamera(this.#pointer, this.#camera);
    // Projeta inclusive além da borda e por trás de telhados e copas.
    const relief = this.village?.relief;
    if (relief) {
      const point = relief.pick(this.#raycaster);
      if (point) return { x: point.x, z: point.z };
    }
    const hit = this.#raycaster.ray.intersectPlane(this.#floor, new Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  render(
    previous: PlayerSnapshot,
    current: PlayerSnapshot,
    alpha: number,
    elapsed: number,
    destination: PositionXZ | null,
  ): void {
    const x = MathUtils.lerp(previous.x, current.x, alpha);
    const z = MathUtils.lerp(previous.z, current.z, alpha);
    const avatar = this.#avatar.model;
    const relief = this.village?.relief;
    const y = relief?.height(x, z) ?? 0;
    this.#focus.set(x, y + 0.7, z);
    avatar.position.set(x, y + (relief?.plank(x, z) ?? 0), z);

    // Escolhe o giro curto quando o ângulo cruza -π ou π.
    const turn = current.heading - avatar.rotation.y;
    const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
    avatar.rotation.y += shortestTurn * (1 - Math.exp(-18 * elapsed));

    this.#avatar.update(current.moving, elapsed);
    this.tickScenery?.(elapsed);

    this.#destinationMarker.visible = destination !== null;
    if (destination) {
      this.#destinationMarker.position.set(destination.x, (relief?.height(destination.x, destination.z) ?? 0) + 0.015, destination.z);
    }

    this.#lookAt.x = MathUtils.damp(this.#lookAt.x, x, 9, elapsed);
    if (relief) this.#lookAt.y = MathUtils.damp(this.#lookAt.y, y + 0.7, 9, elapsed);
    this.#lookAt.z = MathUtils.damp(this.#lookAt.z, z, 9, elapsed);
    const focus = relief?.fixed ?? this.#lookAt;
    this.#camera.position.copy(focus).add(this.#cameraOffset);
    if (relief?.side) this.#camera.position.set(focus.x, focus.y + 17, focus.z + 82);
    this.#camera.lookAt(focus);
    // Centro quantizado no espaço da luz para não deslocar a grade de sombras.
    const shadow = this.#sun.shadow;
    const texel = (2 * shadow.camera.right) / shadow.mapSize.x;
    const target = this.#sun.target.position;
    target.set(x, y, z).applyQuaternion(this.#inverseLight);
    target.x = Math.round(target.x / texel) * texel;
    target.y = Math.round(target.y / texel) * texel;
    target.applyQuaternion(this.#lightRotation);
    this.#sun.position.copy(target).add(this.#lightOffset);
    if (this.village) {
      this.village.draw(this.#renderer, this.#scene, this.#camera, this.#sun, avatar);
      return;
    }
    this.#occlusion.update(this.#focus, this.#cameraOffset, elapsed);
    this.#renderer.render(this.#scene, this.#camera);
  }
}
