import { execFileSync } from 'node:child_process';
import { AnimationMixer, Box3, MathUtils, Quaternion, Vector3 } from 'three';

const rotation = (bone) => bone.getWorldQuaternion(new Quaternion());
const position = (bone) => bone.getWorldPosition(new Vector3());

function pairs(source, target) {
  const names = { hips: 'Hips', spine: 'Spine', chest: 'Spine2', head: 'Head' };
  for (const [suffix, side] of [['l', 'Left'], ['r', 'Right']]) {
    for (const [name, part] of Object.entries({
      upperarm: 'Arm', lowerarm: 'ForeArm', hand: 'Hand',
      upperleg: 'UpLeg', lowerleg: 'Leg', foot: 'Foot', toes: 'ToeBase',
    })) names[name + suffix] = side + part;
  }
  const links = [];
  target.scene.traverse((bone) => {
    const entry = Object.entries(names).find(([, name]) => bone.name === 'mixamorig' + name);
    if (!entry) return;
    const from = source.scene.getObjectByName(entry[0]);
    if (!from) throw Error('Missing source bone: ' + entry[0]);
    const offset = rotation(bone);
    if (/leg|foot/.test(entry[0])) {
      const slope = (a, b) => Math.atan2(a.y - b.y, b.z - a.z);
      const angle = slope(position(from), position(from.children[0]))
        - slope(position(bone), position(bone.children[0]));
      offset.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle));
    }
    // Align each arm chain to the reference T pose, including wrist and hand.
    if (/arm|hand/.test(entry[0])) {
      const side = entry[1].startsWith('Left') ? 'Left' : 'Right';
      const direction = (part) => position(target.scene.getObjectByName('mixamorig' + side + part));
      const axis = direction('Hand').sub(direction('Arm')).normalize();
      offset.premultiply(new Quaternion().setFromUnitVectors(axis, new Vector3(Math.sign(axis.x), 0, 0)));
    }
    links.push({ from, bone, offset: offset.premultiply(rotation(from).invert()) });
  });
  if (links.length !== Object.keys(names).length) throw Error('Incomplete Mixamo skeleton');
  return links;
}

export function retargetMixamo(source, target) {
  source.scene.updateMatrixWorld(true);
  target.scene.updateMatrixWorld(true);
  const links = pairs(source, target);
  const hips = links[0].bone;
  // The approved dwarf spans 58.1 cm from hip to ankle. Longer chains need
  // less swing to keep the same ground speed without a full sprint split.
  const joint = (part) => position(target.scene.getObjectByName('mixamorig' + part));
  const knee = joint('LeftLeg');
  const reach = joint('LeftUpLeg').distanceTo(knee) + knee.distanceTo(joint('LeftFoot'));
  const swing = Math.min(1, (0.581 / reach) ** 1.5);
  const lateral = new Vector3(1, 0, 0);

  function fitStride(bone, world, cycle) {
    const thigh = bone.name.endsWith('UpLeg');
    if (!thigh && !bone.name.endsWith('Leg')) return;
    // Correct pitch in model space without changing lateral stance or twist.
    const axis = bone.children[0].position.clone().applyQuaternion(world);
    const pitch = Math.atan2(axis.z, -axis.y);
    let correction = pitch * (1 - swing);
    if (!thigh) {
      // Left foot lands first. Keep the recovering toe clear of the floor.
      const phase = (cycle + (bone.name.includes('Right') ? 0.5 : 0)) % 1;
      const bend = MathUtils.smoothstep(phase, 0.35, 0.55);
      const extend = MathUtils.smoothstep(phase, 0.6, 0.83);
      correction += 0.4 * (1 - swing) * bend * (1 - extend);
    }
    world.premultiply(new Quaternion().setFromAxisAngle(lateral, correction));
  }

  const rest = hips.position.clone();
  const up = new Vector3(0, 1, 0).applyQuaternion(rotation(hips.parent).invert())
    .divide(hips.parent.getWorldScale(new Vector3()));
  const mixer = new AnimationMixer(source.scene);
  const { data, binary } = target;
  const chunks = [];
  let size = 0;
  const views = [];
  function append(bytes) {
    const index = views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length }) - 1;
    const padding = (4 - bytes.length % 4) % 4;
    chunks.push(bytes, Buffer.alloc(padding));
    size += bytes.length + padding;
    return index;
  }
  // Copy only geometry and inverse binds. Meshy clips may share accessors.
  const accessors = [];
  const copied = new Map();
  function copy(index) {
    if (!copied.has(index)) {
      const accessor = data.accessors[index];
      const view = data.bufferViews[accessor.bufferView];
      const start = view.byteOffset ?? 0;
      const bufferView = append(binary.subarray(start, start + view.byteLength));
      if (view.byteStride) views[bufferView].byteStride = view.byteStride;
      copied.set(index, accessors.push({ ...accessor, bufferView }) - 1);
    }
    return copied.get(index);
  }
  for (const mesh of data.meshes) for (const part of mesh.primitives) {
    for (const key in part.attributes) part.attributes[key] = copy(part.attributes[key]);
    if (part.indices !== undefined) part.indices = copy(part.indices);
  }
  for (const skin of data.skins) skin.inverseBindMatrices = copy(skin.inverseBindMatrices);
  for (const image of data.images) {
    const view = data.bufferViews[image.bufferView];
    const start = view.byteOffset ?? 0;
    const resize = `
import io, sys
from PIL import Image
image = Image.open(io.BytesIO(sys.stdin.buffer.read()))
image.resize((256, 256), Image.Resampling.LANCZOS).save(sys.stdout.buffer, "PNG", optimize=True)
`;
    const png = execFileSync(process.env.PYTHON ?? 'python', ['-c', resize], {
      input: binary.subarray(start, start + view.byteLength),
    });
    image.bufferView = append(png);
    image.mimeType = 'image/png';
  }

  // One sinusoidal time correction per step. At phase 0.15 the sole
  // carries weight; half a step later the legs are near maximum extension.
  function strideTime(time, duration) {
    const omega = 4 * Math.PI / duration;
    const support = 0.15 * 2 * Math.PI;
    return time + 0.45 * (Math.sin(omega * time - support) + Math.sin(support)) / omega;
  }

  data.animations = ['Idle', 'Run'].map((name) => {
    const clip = source.animations.find((a) => a.name === name);
    const action = mixer.clipAction(clip).play();
    const count = Math.round(clip.duration * (name === 'Run' ? 60 : 30)) + 1;
    const tracks = links.map(({ bone }) => ({ bone, path: 'rotation', values: [] }));
    tracks.push({ bone: hips, path: 'translation', values: [] });
    const times = [];
    const adjustStride = name === 'Run' && swing < 1;
    const sourceHips = links[0].from;
    const startHeight = position(sourceHips).y;
    for (let i = 0; i < count; i++) {
      const time = clip.duration * i / (count - 1);
      times.push(adjustStride ? strideTime(time, clip.duration) : time);
      mixer.setTime(time);
      source.scene.updateMatrixWorld(true);
      for (const { from, bone, offset } of links) {
        const world = rotation(from).multiply(offset);
        if (adjustStride) fitStride(bone, world, time / clip.duration);
        bone.quaternion.copy(rotation(bone.parent).invert().multiply(world));
      }
      hips.position.copy(rest);
      target.scene.updateMatrixWorld(true);
      const floor = new Box3().setFromObject(target.scene, true).min.y;
      // The airborne phase follows the source bounce, while contact uses the
      // skinned sole. Never transfer horizontal root motion to the game.
      let height = -floor;
      if (name === 'Run') {
        // Quaternius Run: two steps per cycle. Blend from sole contact to
        // free flight as the trailing boot rolls off its toe.
        const phase = (2 * time / clip.duration) % 1;
        const flight = MathUtils.smoothstep(Math.abs(phase - 0.24), 0.16, 0.28);
        const bounce = position(sourceHips).y - startHeight;
        // Follow the hip arc without clamping the soles to a constant clearance.
        const airborne = adjustStride
          ? -0.025 + 0.7 * bounce
          : Math.min(-0.06 + 0.7 * bounce, -floor + 0.08);
        height += Math.max(0, airborne - height) * flight;
      }
      hips.position.addScaledVector(up, height);
      for (const { bone, path, values } of tracks) {
        if (path === 'translation') hips.position.toArray(values, values.length);
        else {
          const q = bone.quaternion.clone();
          if (i && q.dot(new Quaternion().fromArray(values, values.length - 4)) < 0)
            q.set(-q.x, -q.y, -q.z, -q.w);
          q.toArray(values, values.length);
        }
      }
    }
    action.stop();
    function samples(values, type) {
      const bufferView = append(Buffer.from(new Float32Array(values).buffer));
      return accessors.push({ bufferView, componentType: 5126, count, type }) - 1;
    }
    const input = samples(times, 'SCALAR');
    Object.assign(accessors[input], { min: [0], max: [times.at(-1)] });
    const channels = [], samplers = [];
    for (const { bone, path, values } of tracks) {
      const output = samples(values, path === 'translation' ? 'VEC3' : 'VEC4');
      const sampler = samplers.push({ input, output }) - 1;
      channels.push({ sampler, target: { node: target.bones.indexOf(bone), path } });
    }
    return { name, channels, samplers };
  });
  data.accessors = accessors;
  data.bufferViews = views;
  data.buffers = [{ byteLength: size }];
  const json = Buffer.from(JSON.stringify(data));
  const aligned = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
  json.copy(aligned);
  const header = Buffer.alloc(20);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + aligned.length + size, 8);
  header.writeUInt32LE(aligned.length, 12);
  header.write('JSON', 16);
  const bin = Buffer.alloc(8);
  bin.writeUInt32LE(size);
  bin.write('BIN', 4);
  return Buffer.concat([header, aligned, bin, ...chunks]);
}
