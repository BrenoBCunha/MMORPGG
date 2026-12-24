import { Box3, Mesh, Vector3, type Scene } from 'three';
import houseA from '../assets/environment/lowpoly_medieval_house.glb?url';
import houseB from '../assets/environment/medieval_house_1.glb?url';
import houseC from '../assets/environment/medieval_house_3.glb?url';
import trees from '../assets/environment/free_pack_-_tree.glb?url';
import rocks from '../assets/environment/free_pack_-_rocks_stylized.glb?url';
import type { RegionObject } from '../world/region.ts';

const catalogue = new Map([['house', [houseA, houseB, houseC]], ['tree', [trees]], ['limit', [rocks]]]);

export async function populate(scene: Scene, objects: RegionObject[], proxies: Mesh[]) {
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();
  const cache = new Map<string, Promise<Mesh[]>>();
  async function place(item: RegionObject, index: number) {
    const urls = catalogue.get(item.kind ?? '');
    if (!urls) return;
    const variant = item.variant ?? index;
    const url = urls[variant % urls.length]!;
    if (!cache.has(url)) {
      cache.set(url, loader.loadAsync(url).then(({ scene }) => {
        scene.updateMatrixWorld(true);
        const pieces: Mesh[] = [];
        scene.traverse(node => {
          if (!(node instanceof Mesh)) return;
          const piece = new Mesh(node.geometry.clone().applyMatrix4(node.matrixWorld), node.material);
          piece.geometry.center();
          pieces.push(piece);
        });
        return pieces;
      }));
    }
    const pieces = await cache.get(url)!;
    const mesh = pieces[variant % pieces.length]!.clone();
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    const scale = item.kind === 'tree' ? item.height / size.y
      : Math.min(item.width / size.x, item.depth / size.z);
    mesh.scale.setScalar(scale);
    mesh.position.set(item.x, size.y * scale / 2, item.z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    // O volume original continua disponível para cliques e colisão.
    proxies[index]!.visible = false;
  }
  objects.forEach((item, index) => void place(item, index).catch(error =>
    console.warn('Mantido bloco provisório', item.id, error)));
}
