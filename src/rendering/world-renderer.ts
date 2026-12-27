import { populate } from './environment.ts';
import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  DirectionalLight,
  HemisphereLight,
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
import { createAvatar } from './avatar.ts';

const settings = prototype.camera;
export const CAMERA_AZIMUTH = MathUtils.degToRad(settings.azimuthDegrees);

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  #renderer: WebGLRenderer;
  #scene = new Scene();
  #camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  #cameraOffset = new Vector3();
  #lookAt = new Vector3();
  #focus = new Vector3();
  #avatar = createAvatar();
  #clickSurfaces: Mesh[];
  #raycaster = new Raycaster();
  #pointer = new Vector2();
  #destinationMarker = new Mesh(
    new RingGeometry(0.28, 0.37, 32),
    new MeshBasicMaterial({ color: 0xffd79a }),
  );

  constructor(private readonly viewport: HTMLElement, spawn: PlayerSnapshot, region: RegionData) {
    this.#renderer = new WebGLRenderer({ antialias: true });
    this.#renderer.setClearColor(0x252d30);
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = PCFShadowMap;
    this.canvas = this.#renderer.domElement;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Campo com obstáculos e um avatar em perspectiva isométrica');

    const groundSize = region.halfSize * 2;
    const ground = new Mesh<import('three').BufferGeometry, MeshStandardMaterial>(
      new PlaneGeometry(groundSize, groundSize),
      new MeshStandardMaterial({ color: 0x697268, roughness: 1 }),
    );
    if (region.terrain) {
      const colors = new Map([['.', new Color(0x697268)], ['g', new Color(0x89a560)],
        ['f', new Color(0x426747)], ['r', new Color(0xbd965f)]]);
      const grid = new PlaneGeometry(groundSize, groundSize, groundSize, groundSize);
      ground.geometry.dispose();
      const geometry = grid.toNonIndexed();
      grid.dispose();
      const values: number[] = [];
      for (const row of region.terrain) {
        for (const cell of row) {
          const { r, g, b } = colors.get(cell)!;
          for (let i = 0; i < 6; i++) values.push(r, g, b);
        }
      }
      geometry.setAttribute('color', new Float32BufferAttribute(values, 3));
      ground.geometry = geometry;
      ground.material.color.set(0xffffff);
      ground.material.vertexColors = true;
    }
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const boxMaterial = new MeshStandardMaterial({ color: 0x947b62, roughness: 1 });
    const materials = new Map([['water', 0x468ca8], ['limit', 0x504e48],
      ['house', 0xb46d44], ['ruin', 0x898491]].map(([key, color]) =>
      [String(key), new MeshStandardMaterial({ color: Number(color) })]));
    const exitMaterial = new MeshStandardMaterial({ color: 0xc39246, roughness: 1 });
    const box = ({ width, height, depth, x, z }: RegionObject, material: MeshStandardMaterial) => {
      const obstacle = new Mesh(new BoxGeometry(width, height, depth), material);
      obstacle.position.set(x, height / 2, z);
      obstacle.castShadow = true;
      obstacle.receiveShadow = true;
      return obstacle;
    };
    this.#clickSurfaces = [
      ...region.objects.map(item => box(item, materials.get(item.kind ?? '') ?? boxMaterial)),
      ...region.exits.map(exit => box(exit, exitMaterial)),
      ground,
    ];
    this.#destinationMarker.rotation.x = -Math.PI / 2;
    this.#destinationMarker.visible = false;

    const sunlight = new DirectionalLight(0xffe6c4, 2);
    const lightScale = Math.max(1, region.halfSize / 16);
    sunlight.position.set(-9, 16, 11).multiplyScalar(lightScale);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(1024, 1024);
    const shadowExtent = region.halfSize * 1.6;
    Object.assign(sunlight.shadow.camera, {
      left: -shadowExtent,
      right: shadowExtent,
      top: shadowExtent,
      bottom: -shadowExtent,
      far: 60 * lightScale,
    });
    sunlight.shadow.camera.updateProjectionMatrix();
    sunlight.shadow.normalBias = 0.025;

    this.#scene.add(
      ...this.#clickSurfaces, sunlight, new HemisphereLight(0xe4eefc, 0x6b7168, 1.45),
      this.#avatar.model, this.#destinationMarker,
    );

    void populate(this.#scene, region.objects, this.#clickSurfaces, this.#focus, region.bridge).catch(console.warn);
    const elevation = MathUtils.degToRad(settings.elevationDegrees);
    const distance = 30;
    const horizontalDistance = Math.cos(elevation) * distance;
    this.#cameraOffset.set(
      Math.sin(CAMERA_AZIMUTH) * horizontalDistance,
      Math.sin(elevation) * distance,
      Math.cos(CAMERA_AZIMUTH) * horizontalDistance,
    );
    this.#lookAt.set(spawn.x, 0.7, spawn.z);
    this.#avatar.model.rotation.y = spawn.heading;

    this.viewport.append(this.canvas);
    this.resize();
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
    this.#renderer.setSize(width, height, false);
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
    const hit = this.#raycaster.intersectObjects(this.#clickSurfaces, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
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
    this.#focus.set(x, 0.7, z);
    avatar.position.set(x, 0, z);

    // Escolhe o giro curto quando o ângulo cruza -π ou π.
    const turn = current.heading - avatar.rotation.y;
    const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
    avatar.rotation.y += shortestTurn * (1 - Math.exp(-18 * elapsed));

    this.#avatar.update(current.moving, elapsed);

    this.#destinationMarker.visible = destination !== null;
    if (destination) {
      this.#destinationMarker.position.set(destination.x, 0.015, destination.z);
    }

    this.#lookAt.x = MathUtils.damp(this.#lookAt.x, x, 9, elapsed);
    this.#lookAt.z = MathUtils.damp(this.#lookAt.z, z, 9, elapsed);
    this.#camera.position.copy(this.#lookAt).add(this.#cameraOffset);
    this.#camera.lookAt(this.#lookAt);
    this.#renderer.render(this.#scene, this.#camera);
  }
}
