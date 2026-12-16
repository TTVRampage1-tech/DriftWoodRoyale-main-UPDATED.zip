import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneScene } from "three/addons/utils/SkeletonUtils.js";
import sunnyUrl from "../models/skins/sunny.glb?url";
import cloverUrl from "../models/skins/clover.glb?url";
import cadetUrl from "../models/skins/cadet.glb?url";
import closerUrl from "../models/skins/closer.glb?url";
import weekendUrl from "../models/skins/weekend.glb?url";
import harvestUrl from "../models/skins/harvest.glb?url";
import crownUrl from "../models/skins/crown.glb?url";
import edUrl from "../models/skins/ed.glb?url";
import riotUrl from "../models/skins/riot.glb?url";
import mohawkUrl from "../models/skins/mohawk.glb?url";
import spikeUrl from "../models/skins/spike.glb?url";
import novaUrl from "../models/skins/nova.glb?url";
import bonesUrl from "../models/skins/bones.glb?url";
import hexUrl from "../models/skins/hex.glb?url";
import shamblerUrl from "../models/skins/shambler.glb?url";
import ghoulUrl from "../models/skins/ghoul.glb?url";

/**
 * Outfits with their own 3D model (the player's uploaded characters).
 *
 * Most are Quaternius characters built on exactly the same skeleton as the default worker, so they drop
 * straight in and play the worker's animations. The rest (a low-poly man, the punk girl, two zombies and the
 * skeleton costume) have a different skeleton or none at all: when one loads, its mesh is moved onto a copy
 * of the worker skeleton (the skeleton's arms and legs are first fitted to the model's own joints, then each
 * vertex follows its nearest bone), so every outfit runs, builds, emotes and holds guns the same way.
 *
 * Models are only downloaded when needed (the outfit you wear, outfits shown in the shop, and the Halloween
 * ones the bots wear).
 */
type J = "UpperArmL" | "LowerArmL" | "WristL" | "UpperArmR" | "LowerArmR" | "WristR" | "UpperLegL" | "LowerLegL" | "AnkleL" | "UpperLegR" | "LowerLegR" | "AnkleR" | "Neck" | "Head";
type V3 = [number, number, number];
type Fit = {
  /** Turn the model to face +z like the worker. */
  yaw?: number;
  /** Final height (m); the model's own height when left out. */
  height?: number;
  /**
   * Keep the model's own skin weights (each of its bones is matched to a worker bone by name, through `map`,
   * else to its nearest matched parent). Without it every vertex follows its nearest worker bone.
   */
  keepWeights?: boolean;
  /** The model's bone name -> the worker bone it moves with. */
  map?: Record<string, string>;
  /** Measure the mesh in its skeleton's bind pose (else in the file's default pose). */
  bindPose?: boolean;
  /** The model's own bone for each joint... */
  bones?: Partial<Record<J, string>>;
  /** ...or joints placed by hand, measured with the model 1.8 m tall, feet on the ground, centred, turned by yaw. */
  joints?: Partial<Record<J, V3>>;
};

const SIDES = (l: (s: "L" | "R") => Partial<Record<J, string>>) => ({ ...l("L"), ...l("R") });
/**
 * Quaternius characters on the worker's skeleton (same bone names). Their files are bound in different rest
 * poses, though (some had their arms come out behind their backs under the worker's animations), so they are
 * moved onto the worker skeleton too, keeping their own skin weights.
 */
const SAME: Fit = {
  bindPose: true,
  keepWeights: true,
  bones: {
    ...SIDES((s) => ({ [`UpperArm${s}`]: `UpperArm${s}`, [`LowerArm${s}`]: `LowerArm${s}`, [`Wrist${s}`]: `Wrist${s}`, [`UpperLeg${s}`]: `UpperLeg${s}`, [`LowerLeg${s}`]: `LowerLeg${s}`, [`Ankle${s}`]: `Foot${s}` })),
    Neck: "Neck",
    Head: "Head",
  },
};
const MIXAMO_MAP: Record<string, string> = {
  mixamorigHips: "Hips",
  mixamorigSpine: "Abdomen",
  mixamorigSpine1: "Torso",
  mixamorigSpine2: "Chest",
  mixamorigNeck: "Neck",
  mixamorigHead: "Head",
  ...Object.fromEntries(
    (["L", "R"] as const).flatMap((s) => {
      const w = s === "L" ? "Left" : "Right";
      return [
        [`mixamorig${w}Shoulder`, `Shoulder${s}`],
        [`mixamorig${w}Arm`, `UpperArm${s}`],
        [`mixamorig${w}ForeArm`, `LowerArm${s}`],
        [`mixamorig${w}Hand`, `Wrist${s}`],
        [`mixamorig${w}UpLeg`, `UpperLeg${s}`],
        [`mixamorig${w}Leg`, `LowerLeg${s}`],
        [`mixamorig${w}Foot`, `Foot${s}`],
      ];
    }),
  ),
};

export const SKIN_MODELS: Record<string, { url: string; fit?: Fit }> = {
  sunny: { url: sunnyUrl, fit: SAME },
  clover: { url: cloverUrl, fit: SAME },
  cadet: { url: cadetUrl, fit: SAME },
  closer: { url: closerUrl, fit: SAME },
  weekend: { url: weekendUrl, fit: SAME },
  harvest: { url: harvestUrl, fit: SAME },
  crown: { url: crownUrl, fit: SAME },
  mohawk: { url: mohawkUrl, fit: SAME },
  spike: { url: spikeUrl, fit: SAME },
  nova: { url: novaUrl, fit: SAME },
  hex: { url: hexUrl, fit: SAME },
  ed: {
    url: edUrl,
    fit: {
      height: 1.8,
      bindPose: true,
      keepWeights: true,
      map: { Torso: "Chest", Abdomen: "Torso", PalmL: "WristL", PalmR: "WristR", Bone: "Hips" },
      bones: {
        ...SIDES((s) => ({ [`UpperArm${s}`]: `UpperArm${s}`, [`LowerArm${s}`]: `LowerArm${s}`, [`Wrist${s}`]: `Palm${s}`, [`UpperLeg${s}`]: `UpperLeg${s}`, [`LowerLeg${s}`]: `LowerLeg${s}`, [`Ankle${s}`]: `Foot${s}` })),
        Neck: "Neck",
        Head: "Head",
      },
    },
  },
  riot: {
    url: riotUrl,
    fit: {
      height: 1.76,
      bindPose: true,
      keepWeights: true,
      map: {
        Spine1: "Hips",
        Spine2: "Torso",
        Spine3: "Chest",
        Neck: "Neck",
        Head: "Head",
        ...Object.fromEntries((["L", "R"] as const).flatMap((s) => [[`Clavicle${s}`, `Shoulder${s}`], [`Arm1${s}`, `UpperArm${s}`], [`Arm2${s}`, `LowerArm${s}`], [`Hand${s}`, `Wrist${s}`], [`Leg1${s}`, `UpperLeg${s}`], [`Leg2${s}`, `LowerLeg${s}`], [`Foot${s}`, `Foot${s}`], [`IK${s}`, `Foot${s}`], [`Pull${s}`, `LowerLeg${s}`]])),
        Bone_1: "Hips",
      },
      bones: {
        ...SIDES((s) => ({ [`UpperArm${s}`]: `Arm1${s}`, [`LowerArm${s}`]: `Arm2${s}`, [`Wrist${s}`]: `Hand${s}`, [`UpperLeg${s}`]: `Leg1${s}`, [`LowerLeg${s}`]: `Leg2${s}`, [`Ankle${s}`]: `Foot${s}` })),
        Neck: "Neck",
        Head: "Head",
      },
    },
  },
  shambler: {
    url: shamblerUrl,
    fit: {
      height: 1.8,
      bindPose: true,
      keepWeights: true,
      map: MIXAMO_MAP,
      bones: {
        ...SIDES((s) => {
          const w = s === "L" ? "Left" : "Right";
          return { [`UpperArm${s}`]: `mixamorig${w}Arm`, [`LowerArm${s}`]: `mixamorig${w}ForeArm`, [`Wrist${s}`]: `mixamorig${w}Hand`, [`UpperLeg${s}`]: `mixamorig${w}UpLeg`, [`LowerLeg${s}`]: `mixamorig${w}Leg`, [`Ankle${s}`]: `mixamorig${w}Foot` };
        }),
        Neck: "mixamorigNeck",
        Head: "mixamorigHead",
      },
    },
  },
  bones: {
    url: bonesUrl,
    fit: {
      yaw: -Math.PI / 2,
      height: 1.95,
      joints: {
        Neck: [0, 1.4, 0],
        Head: [0, 1.47, 0],
        UpperArmL: [0.19, 1.37, 0],
        LowerArmL: [0.48, 1.19, 0],
        WristL: [0.66, 1.08, 0],
        UpperArmR: [-0.19, 1.37, 0],
        LowerArmR: [-0.48, 1.19, 0],
        WristR: [-0.66, 1.08, 0],
        UpperLegL: [0.1, 0.82, 0],
        LowerLegL: [0.13, 0.39, 0],
        AnkleL: [0.13, 0.03, 0],
        UpperLegR: [-0.1, 0.82, 0],
        LowerLegR: [-0.13, 0.39, 0],
        AnkleR: [-0.13, 0.03, 0],
      },
    },
  },
  ghoul: {
    url: ghoulUrl,
    fit: {
      height: 1.85,
      joints: {
        Neck: [-0.16, 1.5, 0.15],
        Head: [-0.18, 1.6, 0.16],
        UpperArmR: [-0.29, 1.45, 0.06],
        LowerArmR: [-0.41, 1.15, 0.1],
        WristR: [-0.48, 0.89, 0.17],
        UpperArmL: [0.11, 1.5, 0.04],
        LowerArmL: [0.31, 1.31, 0.05],
        WristL: [0.45, 1.19, 0.31],
        UpperLegR: [-0.145, 0.92, -0.17],
        LowerLegR: [-0.25, 0.52, -0.03],
        AnkleR: [-0.31, 0.03, -0.05],
        UpperLegL: [0.03, 0.92, -0.17],
        LowerLegL: [0.07, 0.53, -0.06],
        AnkleL: [0.1, 0.03, -0.05],
      },
    },
  },
};

const loaded = new Map<string, Promise<THREE.Object3D | null>>();
const ready = new Map<string, THREE.Object3D>();

/** The model's scene, ready to clone (null while it's still loading, or for colour-only outfits). */
export function skinTemplate(id: string | undefined) {
  return id ? (ready.get(id) ?? null) : null;
}

/** Download (and for re-rigged models, rig) an outfit's model; resolves to null for colour-only outfits. */
export function loadSkinModel(id: string | undefined, worker: Promise<GLTF>): Promise<THREE.Object3D | null> {
  const def = id ? SKIN_MODELS[id] : undefined;
  if (!id || !def) return Promise.resolve(null);
  let p = loaded.get(id);
  if (!p) {
    p = Promise.all([new GLTFLoader().loadAsync(def.url), worker])
      .then(([g, w]) => {
        const tpl = def.fit ? rerig(g, w, def.fit) : g.scene;
        ready.set(id, tpl);
        return tpl;
      })
      .catch((e) => {
        console.warn("outfit model failed to load", id, e);
        loaded.delete(id);
        return null;
      });
    loaded.set(id, p);
  }
  return p;
}

/* ---------- moving a model onto the worker skeleton ---------- */

type Part = {
  pos: Float32Array;
  nrm: Float32Array;
  uv?: THREE.BufferAttribute;
  color?: THREE.BufferAttribute;
  index: THREE.BufferAttribute | null;
  groups: { start: number; count: number; materialIndex?: number }[];
  material: THREE.Material | THREE.Material[];
  /** The model's own skinning (skinned meshes), or the bone a rigid mesh hangs from. */
  skin?: { index: THREE.BufferAttribute; weight: THREE.BufferAttribute; bones: THREE.Object3D[] };
  holder?: THREE.Object3D;
};

const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

/** A mesh's vertices (and normals, as tiny offsets) in world space, in the pose its bones are in now. */
function vertsOf(m: THREE.Mesh) {
  const g = m.geometry;
  const pa = g.attributes.position as THREE.BufferAttribute;
  const na = g.attributes.normal as THREE.BufferAttribute | undefined;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const eps = Math.max(1e-6, (g.boundingSphere?.radius ?? 1) * 0.004);
  const sm = m as THREE.SkinnedMesh;
  const skinned = !!sm.isSkinnedMesh && !!g.attributes.skinIndex;
  const n = pa.count;
  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    _v.fromBufferAttribute(pa, i);
    if (na) _n.fromBufferAttribute(na, i).multiplyScalar(eps).add(_v);
    else _n.copy(_v);
    if (skinned) {
      sm.applyBoneTransform(i, _v);
      if (na) sm.applyBoneTransform(i, _n);
    }
    _v.applyMatrix4(m.matrixWorld);
    _n.applyMatrix4(m.matrixWorld);
    pos.set([_v.x, _v.y, _v.z], i * 3);
    // (the normal goes through the same moves as a point just off the surface)
    nrm.set([_n.x - _v.x, _n.y - _v.y, _n.z - _v.z], i * 3);
  }
  return { pos, nrm };
}

/** Every mesh's vertices in world space, in the pose they're drawn in (or the skeleton's bind pose). */
function bake(scene: THREE.Object3D, bindPose: boolean): Part[] {
  scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const skinnedOf = (m: THREE.Mesh) => ((m as THREE.SkinnedMesh).isSkinnedMesh && m.geometry.attributes.skinIndex ? (m as THREE.SkinnedMesh) : null);
  // meshes on a little skeleton of their own (hair on its own bone) can't be put in the body's bind pose:
  // measured as they are, they then move with the nearest body bone
  const orphans = new Map<THREE.Mesh, { pos: Float32Array; nrm: Float32Array; bone: THREE.Object3D; before: THREE.Matrix4 }>();
  if (bindPose) {
    const sk: THREE.Skeleton[] = [];
    for (const m of meshes) {
      const sm = skinnedOf(m);
      if (sm && !sk.includes(sm.skeleton)) sk.push(sm.skeleton);
    }
    sk.sort((x, y) => x.bones.length - y.bones.length);
    const main = sk[sk.length - 1];
    if (main) {
      for (const m of meshes) {
        const sm = skinnedOf(m);
        if (!sm || sm.skeleton === main || sm.skeleton.bones.some((b) => main.bones.includes(b))) continue;
        const v = vertsOf(m);
        const c = new THREE.Vector3();
        for (let i = 0; i < v.pos.length; i += 3) c.x += v.pos[i]!, c.y += v.pos[i + 1]!, c.z += v.pos[i + 2]!;
        c.multiplyScalar(3 / Math.max(3, v.pos.length));
        let bone = main.bones[0]!;
        let bd = Infinity;
        for (const b of main.bones) {
          const d = b.getWorldPosition(_v).distanceToSquared(c);
          if (d < bd) {
            bd = d;
            bone = b;
          }
        }
        orphans.set(m, { ...v, bone, before: bone.matrixWorld.clone() });
      }
      // the body's skeleton goes last, so its bind pose is the one every mesh is measured in
      for (const k of sk) k.pose();
    }
  }
  scene.updateMatrixWorld(true);
  const parts: Part[] = [];
  for (const m of meshes) {
    const g = m.geometry;
    const orphan = orphans.get(m);
    let pos: Float32Array, nrm: Float32Array;
    if (orphan) {
      const T = orphan.bone.matrixWorld.clone().multiply(orphan.before.clone().invert());
      pos = orphan.pos;
      nrm = orphan.nrm;
      for (let i = 0; i < pos.length; i += 3) {
        _v.set(pos[i]!, pos[i + 1]!, pos[i + 2]!);
        _n.set(nrm[i]!, nrm[i + 1]!, nrm[i + 2]!).add(_v);
        _v.applyMatrix4(T);
        _n.applyMatrix4(T).sub(_v);
        pos.set([_v.x, _v.y, _v.z], i);
        nrm.set([_n.x, _n.y, _n.z], i);
      }
    } else ({ pos, nrm } = vertsOf(m));
    const sm = skinnedOf(m);
    parts.push({
      pos,
      nrm,
      uv: g.attributes.uv as THREE.BufferAttribute | undefined,
      color: g.attributes.color as THREE.BufferAttribute | undefined,
      index: g.index,
      groups: g.groups.map((x) => ({ ...x })),
      material: m.material,
      skin: sm && !orphan ? { index: g.attributes.skinIndex as THREE.BufferAttribute, weight: g.attributes.skinWeight as THREE.BufferAttribute, bones: sm.skeleton.bones } : undefined,
      holder: orphan ? orphan.bone : sm ? undefined : boneAbove(m),
    });
  }
  return parts;
}


const SEGMENTS: [string, string][] = [
  ["Hips", "Abdomen"],
  ["Abdomen", "Torso"],
  ["Torso", "Chest"],
  ["Chest", "Neck"],
  ["Neck", "Head"],
  ["Head", "Head_end"],
  ...(["L", "R"] as const).flatMap((s): [string, string][] => [
    [`Shoulder${s}`, `UpperArm${s}`],
    [`UpperArm${s}`, `LowerArm${s}`],
    [`LowerArm${s}`, `Wrist${s}`],
    [`Wrist${s}`, `hand`],
    [`UpperLeg${s}`, `LowerLeg${s}`],
    [`LowerLeg${s}`, `LowerLeg${s}_end`],
    [`Foot${s}`, `Foot${s}_end`],
  ]),
];
const LINKS: [string, string][] = [
  ["Hips", "Abdomen"],
  ["Abdomen", "Torso"],
  ["Torso", "Chest"],
  ["Chest", "Neck"],
  ["Neck", "Head"],
  ...(["L", "R"] as const).flatMap((s): [string, string][] => [
    ["Chest", `Shoulder${s}`],
    [`Shoulder${s}`, `UpperArm${s}`],
    [`UpperArm${s}`, `LowerArm${s}`],
    [`LowerArm${s}`, `Wrist${s}`],
    ["Hips", `UpperLeg${s}`],
    [`UpperLeg${s}`, `LowerLeg${s}`],
    [`LowerLeg${s}`, `Foot${s}`],
  ]),
];

/** The nearest bone a rigid (unskinned) mesh is attached under, if any. */
function boneAbove(o: THREE.Object3D) {
  for (let p = o.parent; p; p = p.parent) if ((p as THREE.Bone).isBone) return p;
  return undefined;
}

function segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const l2 = abx * abx + aby * aby + abz * abz || 1e-9;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2));
  const dx = p.x - a.x - abx * t, dy = p.y - a.y - aby * t, dz = p.z - a.z - abz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function rerig(g: GLTF, worker: GLTF, fit: Fit): THREE.Object3D {
  // 1. the model, measured and normalised like the hand-placed joints (1.8 m tall, feet at 0, centred, turned)
  const parts = bake(g.scene, !!fit.bindPose);
  const box = new THREE.Box3();
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) box.expandByPoint(_v.set(p.pos[i]!, p.pos[i + 1]!, p.pos[i + 2]!));
  const k = 1.8 / Math.max(1e-6, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y0 = box.min.y;
  const up = new THREE.Vector3(0, 1, 0);
  const norm1 = (v: THREE.Vector3) => v.set((v.x - cx) * k, (v.y - y0) * k, (v.z - cz) * k).applyAxisAngle(up, fit.yaw ?? 0);
  const joints = {} as Record<J, THREE.Vector3>;
  for (const key of ["UpperArmL", "LowerArmL", "WristL", "UpperArmR", "LowerArmR", "WristR", "UpperLegL", "LowerLegL", "AnkleL", "UpperLegR", "LowerLegR", "AnkleR", "Neck", "Head"] as J[]) {
    const hand = fit.joints?.[key];
    if (hand) joints[key] = new THREE.Vector3(...hand);
    else {
      const b = g.scene.getObjectByName(fit.bones?.[key] ?? "");
      joints[key] = b ? norm1(b.getWorldPosition(new THREE.Vector3())) : new THREE.Vector3();
    }
  }
  // feet sit on the ground under the ankle
  joints.AnkleL.y = joints.AnkleR.y = 0.03;

  // 2. the worker skeleton in its bind pose (a T-pose)
  const tpl = cloneScene(worker.scene);
  const base = findSkinned(tpl);
  const skel = base.skeleton;
  const saved = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>();
  tpl.traverse((o) => saved.set(o, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
  skel.pose();
  tpl.updateMatrixWorld(true);
  const bone = (n: string) => tpl.getObjectByName(n)!;
  const wp = (n: string) => bone(n).getWorldPosition(new THREE.Vector3());

  // 3. stretch the model's legs to the worker's leg length (the run cycles move the hips at that height), and
  // size the rest of it to the outfit's height
  const wHip = wp("UpperLegL").add(wp("UpperLegR")).multiplyScalar(0.5);
  const hip = joints.UpperLegL.clone().add(joints.UpperLegR).multiplyScalar(0.5);
  const a = wHip.y / Math.max(0.1, hip.y);
  const height = fit.height ?? box.max.y - box.min.y;
  const b = (height - wHip.y) / Math.max(0.1, 1.8 - hip.y);
  const norm2 = (v: THREE.Vector3) => v.set((v.x - hip.x) * b + wHip.x, v.y < hip.y ? v.y * a : wHip.y + (v.y - hip.y) * b, (v.z - hip.z) * b + wHip.z);
  for (const key of Object.keys(joints) as J[]) norm2(joints[key]);

  // 4. fit the worker's arms, legs and neck to the model's joints
  const touched = new Set<THREE.Object3D>();
  const place = (n: string, p: THREE.Vector3) => {
    const o = bone(n);
    o.parent!.updateWorldMatrix(true, false);
    o.position.copy(o.parent!.worldToLocal(p.clone()));
    o.updateMatrixWorld(true);
    touched.add(o);
  };
  const aim = (n: string, child: string, target: THREE.Vector3) => {
    const o = bone(n), c = bone(child);
    tpl.updateMatrixWorld(true);
    const ow = o.getWorldPosition(new THREE.Vector3());
    const from = c.getWorldPosition(new THREE.Vector3()).sub(ow);
    const to = target.clone().sub(ow);
    if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return;
    const dq = new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
    const wq = o.getWorldQuaternion(new THREE.Quaternion());
    const pq = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    o.quaternion.copy(pq.multiply(dq.multiply(wq)));
    o.updateMatrixWorld(true);
    c.position.multiplyScalar(to.length() / from.length());
    c.updateMatrixWorld(true);
    touched.add(c);
  };
  for (const s of ["L", "R"] as const) {
    place(`UpperArm${s}`, joints[`UpperArm${s}`]);
    aim(`UpperArm${s}`, `LowerArm${s}`, joints[`LowerArm${s}`]);
    aim(`LowerArm${s}`, `Wrist${s}`, joints[`Wrist${s}`]);
    place(`UpperLeg${s}`, joints[`UpperLeg${s}`]);
    aim(`UpperLeg${s}`, `LowerLeg${s}`, joints[`LowerLeg${s}`]);
    aim(`LowerLeg${s}`, `LowerLeg${s}_end`, joints[`Ankle${s}`]);
    place(`Foot${s}`, joints[`Ankle${s}`]);
  }
  place("Neck", joints.Neck);
  place("Head", joints.Head);
  tpl.updateMatrixWorld(true);

  // 5. bone segments to weigh the vertices by
  const segs = SEGMENTS.map(([from, to]) => {
    const a0 = wp(from);
    let a1: THREE.Vector3;
    if (to === "hand") {
      // the hand: on past the wrist, the way the forearm points
      const s = from.slice(-1);
      a1 = a0.clone().add(a0.clone().sub(wp(`LowerArm${s}`)).normalize().multiplyScalar(0.17));
    } else a1 = wp(to);
    if (to.endsWith("_end") && from.startsWith("LowerLeg")) {
      // the shin stops at the ankle, so the whole shoe goes with the foot
      const t = (a0.y - 0.12) / Math.max(1e-3, a0.y - a1.y);
      a1 = a0.clone().lerp(a1, Math.min(1, t));
    }
    if (from.startsWith("Foot")) {
      a0.y += 0.04;
      a1.y += 0.04;
    }
    return { name: from, a: a0, b: a1, index: skel.bones.indexOf(bone(from) as THREE.Bone) };
  }).filter((s) => s.index >= 0);
  const near = new Map<string, Set<string>>();
  for (const [x, y] of LINKS) {
    if (!near.has(x)) near.set(x, new Set());
    if (!near.has(y)) near.set(y, new Set());
    near.get(x)!.add(y);
    near.get(y)!.add(x);
  }

  // 6. the model's meshes, now skinned to the fitted skeleton (in the worker mesh's own space)
  const parent = base.parent!;
  const toLocal = base.matrixWorld.clone().invert();
  const meshes: THREE.SkinnedMesh[] = [];
  const BLEND = 0.05;
  // the model's bones -> worker bone indices (by name or map, else the nearest matched parent)
  const boneIdx = new Map<THREE.Object3D, number>();
  const workerIndex = (o: THREE.Object3D | undefined): number => {
    if (!o) return -1;
    const known = boneIdx.get(o);
    if (known !== undefined) return known;
    const name = fit.map?.[o.name] ?? o.name;
    const wb = tpl.getObjectByName(name);
    let k = wb ? skel.bones.indexOf(wb as THREE.Bone) : -1;
    if (k < 0 && o.parent && (o.parent as THREE.Bone).isBone) k = workerIndex(o.parent);
    boneIdx.set(o, k);
    return k;
  };
  const acc = new Map<number, number>();
  for (const part of parts) {
    const n = part.pos.length / 3;
    const pos = new Float32Array(n * 3);
    const nrm = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      _v.set(part.pos[i * 3]!, part.pos[i * 3 + 1]!, part.pos[i * 3 + 2]!);
      _n.set(part.nrm[i * 3]!, part.nrm[i * 3 + 1]!, part.nrm[i * 3 + 2]!).add(_v);
      norm2(norm1(_v));
      norm2(norm1(_n));
      if (fit.keepWeights && (part.skin || part.holder)) {
        acc.clear();
        if (part.skin) {
          for (let j = 0; j < 4; j++) {
            const w = part.skin.weight.getComponent(i, j);
            if (w <= 0) continue;
            const k = workerIndex(part.skin.bones[part.skin.index.getComponent(i, j)]);
            if (k >= 0) acc.set(k, (acc.get(k) ?? 0) + w);
          }
        } else {
          const k = workerIndex(part.holder);
          if (k >= 0) acc.set(k, 1);
        }
        if (acc.size) {
          const top = [...acc].sort((x, y) => y[1] - x[1]).slice(0, 4);
          const sum = top.reduce((t, x) => t + x[1], 0) || 1;
          for (let j = 0; j < 4; j++) {
            si[i * 4 + j] = top[j]?.[0] ?? 0;
            sw[i * 4 + j] = (top[j]?.[1] ?? 0) / sum;
          }
          _n.sub(_v);
          _v.applyMatrix4(toLocal);
          _n.transformDirection(toLocal);
          pos.set([_v.x, _v.y, _v.z], i * 3);
          nrm.set([_n.x, _n.y, _n.z], i * 3);
          continue;
        }
      }
      let best = segs[0]!, d1 = Infinity;
      for (const s of segs) {
        const d = segDist(_v, s.a, s.b);
        if (d < d1) {
          d1 = d;
          best = s;
        }
      }
      let second = null as (typeof segs)[number] | null, d2 = Infinity;
      const nb = near.get(best.name);
      for (const s of segs) {
        if (s === best || !nb?.has(s.name)) continue;
        const d = segDist(_v, s.a, s.b);
        if (d < d2) {
          d2 = d;
          second = s;
        }
      }
      const w2 = second && d2 - d1 < BLEND ? 0.5 * (1 - (d2 - d1) / BLEND) : 0;
      si[i * 4] = best.index;
      sw[i * 4] = 1 - w2;
      si[i * 4 + 1] = second ? second.index : 0;
      sw[i * 4 + 1] = w2;
      _n.sub(_v);
      _v.applyMatrix4(toLocal);
      _n.transformDirection(toLocal);
      pos.set([_v.x, _v.y, _v.z], i * 3);
      nrm.set([_n.x, _n.y, _n.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    if (part.uv) geo.setAttribute("uv", part.uv);
    if (part.color) geo.setAttribute("color", part.color);
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    if (part.index) geo.setIndex(part.index);
    for (const gr of part.groups) geo.addGroup(gr.start, gr.count, gr.materialIndex);
    geo.computeBoundingSphere();
    const m = base.clone() as THREE.SkinnedMesh;
    m.geometry = geo;
    m.material = part.material;
    m.name = "Outfit";
    meshes.push(m);
  }
  const Skel = skel.constructor as unknown as new (bones: THREE.Bone[]) => THREE.Skeleton;
  const fitted = new Skel(skel.bones.slice());
  for (const m of meshes) {
    parent.add(m);
    m.updateMatrixWorld(true);
    m.bind(fitted, m.matrixWorld.clone());
  }
  // the worker's own meshes go
  const old: THREE.Object3D[] = [];
  tpl.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name !== "Outfit") old.push(o);
  });
  for (const o of old) o.removeFromParent();

  // 7. back to the worker's rest pose: the fitted bone lengths stay, the rotations are the animations' to set
  for (const [o, t] of saved) {
    if (!touched.has(o)) o.position.copy(t.p);
    o.quaternion.copy(t.q);
    o.scale.copy(t.s);
  }
  tpl.updateMatrixWorld(true);
  return tpl;
}

function findSkinned(o: THREE.Object3D) {
  let found: THREE.SkinnedMesh | null = null;
  o.traverse((x) => {
    if (!found && (x as THREE.SkinnedMesh).isSkinnedMesh) found = x as THREE.SkinnedMesh;
  });
  if (!found) throw new Error("worker has no skinned mesh");
  return found as THREE.SkinnedMesh;
}
