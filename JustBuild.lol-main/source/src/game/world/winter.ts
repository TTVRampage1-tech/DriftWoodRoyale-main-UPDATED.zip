import * as THREE from "three";

/**
 * Christmas on every map: snow on the ground, snow settled on the tops of trees, rocks and roofs, falling
 * snow, and Christmas decorations from Kenney's "Holiday Kit" (CC0, kenney.nl), baked into xmas.glb.
 * Set CHRISTMAS to false to bring the summer maps back (the Halloween props come back with it).
 */
export const CHRISTMAS = true;

/** Snow on the ground: a few whites, a touch of blue in the shade. */
export const SNOW = { a: "#f3f7fb", b: "#e3ebf3", shade: "#d5e1ec", path: "#c9d3dc" };

/**
 * Settles snow on whatever faces up: the shader whitens the parts of a material whose world normal points
 * up (`lo` is how steep a face still holds snow: lower = steeper slopes too). Works with instanced meshes
 * and keeps any shader changes the material already has (the trees' wind sway).
 */
export function snowify<T extends THREE.Material>(mat: T, lo = 0.55, amount = 1): T {
  const m = mat as T & { __snow?: boolean };
  if (!CHRISTMAS || m.__snow) return mat;
  m.__snow = true;
  const prev = mat.onBeforeCompile.bind(mat);
  const prevKey = mat.customProgramCacheKey.bind(mat);
  const LO = lo.toFixed(3);
  const HI = (lo + 0.22).toFixed(3);
  const AMT = amount.toFixed(3);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSnowN;\nvarying vec3 vSnowP;")
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>
        {
          vec3 snN = objectNormal;
          #ifdef USE_INSTANCING
            snN = mat3(instanceMatrix) * snN;
          #endif
          vSnowN = normalize(mat3(modelMatrix) * snN);
        }`,
      )
      .replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
        {
          vec4 snP = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            snP = instanceMatrix * snP;
          #endif
          vSnowP = (modelMatrix * snP).xyz;
        }`,
      );
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSnowN;\nvarying vec3 vSnowP;").replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      {
        float snJ = fract(sin(dot(floor(vSnowP.xz * 1.7 + vSnowP.y * 0.9), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        float snK = smoothstep(${LO}, ${HI}, normalize(vSnowN).y + snJ * 0.14);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), snK * ${AMT});
      }`,
    );
  };
  mat.customProgramCacheKey = () => `${prevKey()}|snow${LO}${AMT}`;
  mat.needsUpdate = true;
  return mat;
}

/** A Kenney Holiday Kit model, merged into one shape (position, normal, uv) with its shared colour map. */
export type XmasModel = { geo: THREE.BufferGeometry; mat: THREE.MeshLambertMaterial; height: number; radius: number };

let xmasScene: THREE.Object3D | null = null;
let xmasMat: THREE.MeshLambertMaterial | null = null;
const xmasCache = new Map<string, XmasModel | null>();

/** Called by the asset loader once xmas.glb is in. */
export function setXmasScene(root: THREE.Object3D) {
  xmasScene = root;
  root.updateMatrixWorld(true);
}

/** Model names in xmas.glb (the Kenney file names). */
export type XmasName =
  | "tree-decorated-snow"
  | "tree-decorated"
  | "tree-snow-a"
  | "tree-snow-b"
  | "tree-snow-c"
  | "snowman"
  | "snowman-hat"
  | "present-a-cube"
  | "present-a-rectangle"
  | "present-a-round"
  | "present-b-cube"
  | "present-b-rectangle"
  | "present-b-round"
  | "candy-cane-red"
  | "candy-cane-green"
  | "reindeer"
  | "sled"
  | "sled-long"
  | "lantern"
  | "lights-colored"
  | "wreath-decorated"
  | "snow-pile"
  | "snow-flat-large"
  | "rocks-large"
  | "rocks-medium"
  | "nutcracker"
  | "gingerbread-man"
  | "bench";

export function xmasModel(name: XmasName): XmasModel | null {
  if (xmasCache.has(name)) return xmasCache.get(name)!;
  const node = xmasScene?.children.find((c) => c.name === `xm_${name.replace(/-/g, "_")}`);
  if (!node) {
    xmasCache.set(name, null);
    return null;
  }
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  let map: THREE.Texture | null = null;
  node.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld));
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const t = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i));
      else nor.push(0, 1, 0);
      if (t) uv.push(t.getX(i), t.getY(i));
      else uv.push(0, 0);
    }
    const mm = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    if (!map && mm?.map) map = mm.map;
  });
  if (!pos.length) {
    xmasCache.set(name, null);
    return null;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const bb = geo.boundingBox!;
  if (!xmasMat) {
    if (map) {
      const tex = map as THREE.Texture;
      tex.colorSpace = THREE.SRGBColorSpace;
      // (the file's sampler already asks for nearest filtering: the colour map is flat swatches)
      tex.needsUpdate = true;
    }
    xmasMat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  }
  const model: XmasModel = { geo, mat: xmasMat, height: bb.max.y - bb.min.y, radius: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 };
  xmasCache.set(name, model);
  return model;
}

/** Whether xmas.glb loaded (the decorations are left out without it). */
export function hasXmas() {
  return !!xmasScene?.children.some((c) => c.name === "xm_snowman");
}

/**
 * Snow falling round the camera: flakes in a box that moves with you (they wrap round its edges), drifting a
 * little as they fall. `count` flakes in a box `size` wide and `tall` high.
 */
export function makeSnowfall(count: number, size: number, tall: number) {
  let seed = 4242;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = new Float32Array(count * 3);
  const ph = new Float32Array(count);
  const sp = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() - 0.5) * size;
    pos[i * 3 + 1] = rnd() * tall;
    pos[i * 3 + 2] = (rnd() - 0.5) * size;
    ph[i] = rnd() * Math.PI * 2;
    sp[i] = 1.1 + rnd() * 0.9;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.5, "rgba(255,255,255,0.7)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.PointsMaterial({ size: 0.22, map: tex, transparent: true, depthWrite: false, color: 0xffffff, fog: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  let t = 0;
  const half = size / 2;
  return {
    points,
    /** Moves the flakes; the box follows the camera at (cx, cy, cz). */
    update(dt: number, cx: number, cy: number, cz: number) {
      t += dt;
      const bottom = cy - tall * 0.45;
      for (let i = 0; i < count; i++) {
        let x = pos[i * 3]! + Math.sin(t * 0.7 + ph[i]!) * dt * 0.5;
        let y = pos[i * 3 + 1]! - dt * sp[i]!;
        let z = pos[i * 3 + 2]! + Math.cos(t * 0.5 + ph[i]!) * dt * 0.35;
        // wrap round the box centred on the camera
        if (x < cx - half) x += size;
        else if (x > cx + half) x -= size;
        if (z < cz - half) z += size;
        else if (z > cz + half) z -= size;
        if (y < bottom) y += tall;
        else if (y > bottom + tall) y -= tall;
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;
      }
      geo.attributes.position!.needsUpdate = true;
    },
  };
}
