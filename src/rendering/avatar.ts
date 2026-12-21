import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';

type Triple = [number, number, number];

export function createAvatar() {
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
