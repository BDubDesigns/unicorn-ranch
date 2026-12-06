import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { horseMaterials, unicorn as config } from './config';
import type { Materials } from './materials';

/** Quaternius's white horse (CC0), given a horn, the palette and (in the plush look) new proportions. */
export class Unicorn {
  readonly root = new THREE.Group();
  readonly #mixer: THREE.AnimationMixer;
  readonly #clips: THREE.AnimationClip[];
  /** The plush look lowers the body after every pose (its hooves stay put): the legs come out short. */
  #body: THREE.Bone | undefined;
  readonly #drop = new THREE.Vector3();
  #action: THREE.AnimationAction | undefined;
  #clipIndex = 0;

  private constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.add(model);
    this.#mixer = new THREE.AnimationMixer(model);
    this.#clips = clips;
  }

  static async load(materials: Materials): Promise<Unicorn> {
    const gltf = await new GLTFLoader().loadAsync(config.url);
    const model = gltf.scene;
    // The pack ships every clip twice (bare names and "AnimalArmature|" names): keep the bare ones.
    const clips = config.clips.map((name) => {
      const clip = gltf.animations.find((c) => c.name === name);
      if (!clip) throw new Error(`The horse has no clip ${name}`);
      return clip;
    });
    const unicorn = new Unicorn(model, clips);

    const bone = (name: string): THREE.Bone => {
      // The loader strips characters three.js reserves (the dot in "FrontUpperLeg.L").
      const found = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
      if (!(found instanceof THREE.Bone)) throw new Error(`The horse has no bone ${name}`);
      return found as THREE.Bone;
    };
    const meshes: THREE.SkinnedMesh[] = [];
    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) meshes.push(o as THREE.SkinnedMesh);
    });

    if (materials.look === 'plush') {
      const { plush } = config;
      bone('Body').scale.setScalar(plush.body);
      bone('Head').scale.setScalar(plush.head);
      for (const side of ['L', 'R']) {
        bone(`FrontUpperLeg.${side}`).scale.set(...plush.upperLegs);
        bone(`BackUpperLeg.${side}`).scale.set(...plush.upperLegs);
      }
      for (const name of ['IKFrontLeg.L', 'IKFrontLeg.R', 'IKBackLeg.L', 'IKBackLeg.R'])
        bone(name).scale.setScalar(plush.lowerLegs);
    }

    for (const mesh of meshes) {
      const source = mesh.material;
      const name = Array.isArray(source) ? '' : source.name;
      const key = horseMaterials[name];
      if (materials.look === 'pack') continue; // the pack's own colours and shading
      if (!key) throw new Error(`No palette colour for the horse's material ${name}`);
      mesh.material = materials.get(key, { rim: key !== 'eyeDark' && key !== 'eyeLight' });
      // Smooth the facets away (welding the pack's split normals): plush, not low-poly.
      const welded = mergeVertices(mesh.geometry.deleteAttribute('normal'), 1e-4);
      welded.computeVertexNormals();
      mesh.geometry = welded;
    }

    unicorn.#play(0);
    unicorn.#mixer.update(0);
    model.updateMatrixWorld(true);

    // Size and turn it from what it measures in its first pose, then stand it on the ground.
    const box = new THREE.Box3().setFromObject(model, true);
    model.scale.multiplyScalar(config.height / (box.max.y - box.min.y));
    const tail = bone('Tail1').getWorldPosition(new THREE.Vector3());
    const head = bone('Head').getWorldPosition(new THREE.Vector3());
    const facing = Math.atan2(-(head.z - tail.z), head.x - tail.x);
    model.rotation.y -= facing;
    model.updateMatrixWorld(true);
    if (materials.look === 'plush') {
      // The drop, in the body bone's parent's frame (the armature is scaled and turned).
      const body = bone('Body');
      const parent = body.parent;
      if (!parent) throw new Error('The body bone has no parent');
      const at = body.getWorldPosition(new THREE.Vector3());
      const lowered = parent.worldToLocal(
        at.clone().setY(at.y - config.plush.drop * config.height),
      );
      unicorn.#drop.copy(lowered).sub(parent.worldToLocal(at));
      unicorn.#body = body;
      unicorn.#settle();
      model.updateMatrixWorld(true);
    }
    box.setFromObject(model, true);
    model.position.y -= box.min.y;
    model.updateMatrixWorld(true);

    const points = skinPoints(meshes);
    const shape = measureHead(bone('Head'), points);
    const hornTip = addHorn(bone('Head'), shape, materials);
    if (materials.look === 'plush') {
      addFluff(bone, points, shape, materials);
      unicorn.#fitReach(model, bone, [...(points.get(bone('Head')) ?? []), hornTip]);
    }

    unicorn.root.position.set(...config.position);
    unicorn.root.rotation.y = config.yaw;
    return unicorn;
  }

  /** Plays a clip from the list by name (the page's ?clip=). Returns its name. */
  play(name: string): string {
    const index = this.#clips.findIndex((clip) => clip.name === name);
    if (index < 0) throw new Error(`No clip ${name} in the list`);
    return this.#play(index);
  }

  /** Plays the next clip in the list (a tap on the screen). Returns its name. */
  next(): string {
    return this.#play((this.#clipIndex + 1) % this.#clips.length);
  }

  update(dtS: number): void {
    this.#mixer.update(dtS);
    this.#settle();
  }

  /**
   * Bends the neck less in any clip that would put the head (`probes`: points on it, in world space
   * now) into the ground. Each clip gets one amount, found by halving: the largest share of its own
   * neck turn that keeps every probe above the ground in every sampled pose.
   */
  #fitReach(
    model: THREE.Object3D,
    bone: (name: string) => THREE.Bone,
    probes: THREE.Vector3[],
  ): void {
    const { reach } = config;
    const head = bone('Head');
    const local = probes.map((p) => head.worldToLocal(p.clone()));
    const idle = this.#clips[0];
    if (!idle) throw new Error('No clips');
    const trackOf = (clip: THREE.AnimationClip, name: string): THREE.KeyframeTrack | undefined =>
      clip.tracks.find(
        (t) => t.name === `${THREE.PropertyBinding.sanitizeNodeName(name)}.quaternion`,
      );
    this.#mixer.stopAllAction();
    this.#action = undefined;
    const at = new THREE.Vector3();
    for (const clip of this.#clips) {
      // Each neck track's keys, and the Idle pose's first key for that bone (where a share of 0 lands).
      const tracks = reach.bones.flatMap((name) => {
        const track = trackOf(clip, name);
        const rest = trackOf(idle, name);
        if (!track || !rest) return [];
        return [
          { values: track.values, keys: track.values.slice(), rest: rest.values.slice(0, 4) },
        ];
      });
      const q = new THREE.Quaternion();
      const from = new THREE.Quaternion();
      const bend = (share: number): void => {
        for (const { values, keys, rest } of tracks) {
          for (let i = 0; i < keys.length; i += 4) {
            q.fromArray(keys, i);
            from.fromArray(rest).slerp(q, share).toArray(values, i);
          }
        }
      };
      const action = this.#mixer.clipAction(clip);
      const lowest = (): number => {
        action.reset().play();
        let low = Infinity;
        for (let s = 0; s < reach.samples; s++) {
          action.time = (clip.duration * s) / reach.samples;
          this.#mixer.update(0);
          this.#settle();
          model.updateMatrixWorld(true);
          for (const p of local) low = Math.min(low, at.copy(p).applyMatrix4(head.matrixWorld).y);
        }
        action.stop();
        return low;
      };
      if (tracks.length === 0 || lowest() >= reach.clearance) continue;
      let ok = 0;
      let bad = 1;
      for (let i = 0; i < 12; i++) {
        const share = (ok + bad) / 2;
        bend(share);
        if (lowest() >= reach.clearance) ok = share;
        else bad = share;
      }
      bend(ok);
      console.info(`${clip.name}: neck bends ${(ok * 100).toFixed(0)}% as far (the plush legs)`);
    }
    this.#play(0);
    this.#mixer.update(0);
    this.#settle();
    model.updateMatrixWorld(true);
  }

  #settle(): void {
    this.#body?.position.add(this.#drop);
  }

  #play(index: number): string {
    const clip = this.#clips[index];
    if (!clip) throw new Error(`No clip ${String(index)}`);
    const next = this.#mixer.clipAction(clip);
    next.reset().play();
    if (this.#action && this.#action !== next) this.#action.crossFadeTo(next, 0.3, false);
    this.#action = next;
    this.#clipIndex = index;
    return clip.name;
  }
}

/** Where the mesh is, in world space, sorted by the bone that carries each vertex most. */
function skinPoints(meshes: THREE.SkinnedMesh[]): Map<THREE.Bone, THREE.Vector3[]> {
  const points = new Map<THREE.Bone, THREE.Vector3[]>();
  for (const mesh of meshes) {
    const joints = mesh.geometry.getAttribute('skinIndex');
    const weights = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < joints.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++)
        if (weights.getComponent(i, k) > weights.getComponent(i, best)) best = k;
      const bone = mesh.skeleton.bones[joints.getComponent(i, best)];
      if (!bone) continue;
      const list = points.get(bone) ?? [];
      list.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
      points.set(bone, list);
    }
  }
  return points;
}

/** The head's measurements: the muzzle's tip (farthest from the bone), the top, and forward. */
interface HeadShape {
  nose: THREE.Vector3;
  top: THREE.Vector3;
  length: number;
  forward: THREE.Vector3;
}

function measureHead(head: THREE.Bone, points: Map<THREE.Bone, THREE.Vector3[]>): HeadShape {
  const origin = head.getWorldPosition(new THREE.Vector3());
  let nose: THREE.Vector3 | undefined;
  let top: THREE.Vector3 | undefined;
  for (const v of points.get(head) ?? []) {
    if (!nose || v.distanceTo(origin) > nose.distanceTo(origin)) nose = v;
    if (!top || v.y > top.y) top = v;
  }
  if (!nose || !top) throw new Error('Found no head on the horse');
  const forward = nose.clone().sub(top).setY(0).normalize();
  return { nose, top, length: nose.distanceTo(top), forward };
}

/**
 * Puts a twisted horn on the forehead: just in front of the top of the head, leaning toward the
 * muzzle. Where that is comes from the mesh itself, so it fits any proportions. Returns its tip.
 */
function addHorn(head: THREE.Bone, shape: HeadShape, materials: Materials): THREE.Vector3 {
  const { nose, top, forward } = shape;
  const headLength = shape.length;
  const { horn } = config;
  const length = headLength * horn.length;
  const radius = headLength * horn.radius;
  const axis = new THREE.Vector3(0, 1, 0).addScaledVector(forward, horn.tilt).normalize();
  const base = top
    .clone()
    .lerp(nose, horn.back)
    .setY(top.y - radius * 0.5);

  const cone = new THREE.ConeGeometry(radius, length, horn.sides, 10);
  // Unshared vertices, so each face keeps its own normal: the spiral's facets show in any shader.
  const geometry = cone.toNonIndexed();
  cone.dispose();
  geometry.translate(0, length / 2, 0);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const turn = (y / length) * horn.turns * Math.PI * 2;
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setXYZ(
      i,
      x * Math.cos(turn) - z * Math.sin(turn),
      y,
      x * Math.sin(turn) + z * Math.cos(turn),
    );
  }
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, materials.get('horn'));
  mesh.position.copy(base);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  // Keep where it is in the world now, and follow the head from here on.
  head.attach(mesh);
  return base.clone().addScaledVector(axis, length);
}

/**
 * A fluffy mane and tail from round puffs, each fixed to the bone it sits on so it moves with every
 * clip: along the crest of the neck (each neck bone's highest point, dropped into the neck a little
 * and pushed back) and down the tail (the middle of each tail bone's part of the mesh).
 */
function addFluff(
  bone: (name: string) => THREE.Bone,
  points: Map<THREE.Bone, THREE.Vector3[]>,
  shape: HeadShape,
  materials: Materials,
): void {
  const { mane, tail } = config;
  const puff = (b: THREE.Bone, at: THREE.Vector3, radius: number): void => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), materials.get('mane'));
    mesh.position.copy(at);
    b.attach(mesh);
  };
  // Each neck bone's crest: its highest point, dropped into the neck a little and pushed back.
  const crests = mane.bones.map((name, index) => {
    const b = bone(name);
    let top: THREE.Vector3 | undefined;
    for (const v of points.get(b) ?? []) if (!top || v.y > top.y) top = v;
    if (!top) throw new Error(`No mesh on ${name}`);
    const radius = shape.length * (mane.radius[index] ?? 0.25);
    const at = top
      .clone()
      .addScaledVector(shape.forward, -radius * mane.back)
      .setY(top.y - radius * mane.drop);
    return { bone: b, at, radius };
  });
  // A puff on each crest and one between each pair, so the mane reads as one fluffy ridge.
  for (const [index, crest] of crests.entries()) {
    puff(crest.bone, crest.at, crest.radius);
    const next = crests[index + 1];
    if (next)
      puff(crest.bone, crest.at.clone().lerp(next.at, 0.5), (crest.radius + next.radius) / 2);
  }
  for (const [index, name] of tail.bones.entries()) {
    const b = bone(name);
    const list = points.get(b) ?? [];
    if (list.length === 0) throw new Error(`No mesh on ${name}`);
    const middle = list
      .reduce((sum, v) => sum.add(v), new THREE.Vector3())
      .divideScalar(list.length);
    puff(b, middle, shape.length * (tail.radius[index] ?? 0.25));
  }
}
