import * as THREE from "three";
import { CELL, CELL_H } from "@/game/core/content";
import { LOL_MESH, LOL_WALL_INFO, type LolMesh } from "@/game/building/lolData";
import lolTexUrl from "../models/lol-builds.png?url";
import woodTexUrl from "../models/build-wood.jpg?url";
import brickTexUrl from "../models/build-brick.jpg?url";
import metalTexUrl from "../models/build-metal.jpg?url";

/**
 * The 1v1.LOL build pieces (walls and their edits, floors, stairs and cones), placed on this game's grid.
 *
 * The original pieces are 5 m wide with 3.5 m tall walls; here a build cell is CELL wide and CELL_H tall,
 * so every piece is scaled by S across and Y up. Edits pick the matching 1v1.LOL piece and turn or mirror
 * it into place. Tile conventions follow edits.ts:
 *  - walls: bit = row * 3 + col (row 0 at the bottom, col 0 at -x), set bit = tile kept
 *  - floors / stairs: bit = row * 2 + col (row 0 at -z, col 0 at -x)
 *  - cones: corner q = qz * 2 + qx, set bit = corner kept low
 */
export const S = CELL / 5;
export const Y = CELL_H / 3.5;

const texs = new Map<string, THREE.Texture>();
const TEX_URL: Record<string, string> = { wood: woodTexUrl, brick: brickTexUrl, metal: metalTexUrl };
/**
 * The build colour map: one atlas for every piece, in the 1v1.LOL layout. Each material (wood, brick,
 * metal) has its own colours on the same layout; without a material it is the original 1v1.LOL atlas.
 */
export function lolTexture(mat?: string) {
  const url = (mat && TEX_URL[mat]) || lolTexUrl;
  let tex = texs.get(url);
  if (!tex) {
    tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    texs.set(url, tex);
  }
  return tex;
}

/** Atlas regions, for this game's own fallback shapes (edits 1v1.LOL has no piece for). */
export const ATLAS_WALL = { u0: 0.007, u1: 0.639, v0: 0.082, v1: 0.524 };
export const ATLAS_FLAT = { u0: 0.647, u1: 0.989, v0: 0.181, v1: 0.52 };
export function atlasUV(g: THREE.BufferGeometry, r: { u0: number; u1: number; v0: number; v1: number }) {
  const uv = g.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv) return g;
  for (let i = 0; i < uv.count; i++) {
    const u = THREE.MathUtils.clamp(uv.getX(i), 0, 1);
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1);
    uv.setXY(i, r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0));
  }
  uv.needsUpdate = true;
  return g;
}

type Xf = {
  mirror?: boolean;
  flipY?: boolean;
  /** quarter turns about +y (three.js convention: (x, z) -> (z, -x) per turn) */
  rot?: number;
  /** vertical mapping from 1v1.LOL units */
  y?: (y: number) => number;
  /** walls keep the original panel depth and centre it on z = dz */
  wall?: boolean;
  dz?: number;
};

function rotK(x: number, z: number, k: number): [number, number] {
  let a = x;
  let b = z;
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) {
    const t = a;
    a = b;
    b = -t;
  }
  return [a, b];
}

/**
 * The 1v1.LOL pieces have small see-through holes in their faces (missing bricks on walls, gaps in floors
 * and stairs). Builds should be solid like Fortnite's, so every hole is filled flush with its face: a hole
 * is a small four-cornered loop of open edges in one flat face with no triangle covering its middle. The
 * fill reuses the texture coordinates of the corners around it, so it looks like the bricks next to it.
 */
const solidCache = new Map<string, LolMesh>();
export function solidMesh(name: string): LolMesh | undefined {
  const hit = solidCache.get(name);
  if (hit) return hit;
  const m = LOL_MESH[name];
  if (!m) return undefined;
  const P = (k: number): [number, number, number] => [m.p[k * 3]!, m.p[k * 3 + 1]!, m.p[k * 3 + 2]!];
  type Tri = { ids: [number, number, number]; n: [number, number, number] };
  const planes = new Map<string, Tri[]>();
  for (let i = 0; i < m.i.length; i += 3) {
    const ids: [number, number, number] = [m.i[i]!, m.i[i + 1]!, m.i[i + 2]!];
    const [a, b, c] = ids.map(P) as [number, number, number][];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = u[1]! * w[2]! - u[2]! * w[1]!;
    const ny = u[2]! * w[0]! - u[0]! * w[2]!;
    const nz = u[0]! * w[1]! - u[1]! * w[0]!;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) continue;
    const n: [number, number, number] = [nx / l, ny / l, nz / l];
    const d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
    const key = `${n.map((v) => v.toFixed(3)).join(",")}|${d.toFixed(3)}`;
    const arr = planes.get(key);
    if (arr) arr.push({ ids, n });
    else planes.set(key, [{ ids, n }]);
  }
  const pk = (k: number) => P(k).map((v) => v.toFixed(4)).join(",");
  const addP: number[] = [];
  const addN: number[] = [];
  const addT: number[] = [];
  const addI: number[] = [];
  let next = m.p.length / 3;
  for (const tris of planes.values()) {
    const n = tris[0]!.n;
    // 2D frame in the plane
    const ax = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = [n[1] * ax[2]! - n[2] * ax[1]!, n[2] * ax[0]! - n[0] * ax[2]!, n[0] * ax[1]! - n[1] * ax[0]!];
    const l1 = Math.hypot(e1[0]!, e1[1]!, e1[2]!);
    const E1 = e1.map((v) => v / l1);
    const E2 = [n[1] * E1[2]! - n[2] * E1[1]!, n[2] * E1[0]! - n[0] * E1[2]!, n[0] * E1[1]! - n[1] * E1[0]!];
    const to2 = (p: number[]): [number, number] => [p[0]! * E1[0]! + p[1]! * E1[1]! + p[2]! * E1[2]!, p[0]! * E2[0]! + p[1]! * E2[1]! + p[2]! * E2[2]!];
    // open edges (used by one triangle of this face), kept in their triangle's direction
    const count = new Map<string, number>();
    const dir: [number, number][] = [];
    for (const t of tris)
      for (let e = 0; e < 3; e++) {
        const a = t.ids[e]!;
        const b = t.ids[(e + 1) % 3]!;
        const ka = pk(a);
        const kb = pk(b);
        const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        dir.push([a, b]);
      }
    // a hole's open edges run round it clockwise: walk them backwards to go round it counter-clockwise
    const back = new Map<string, number[]>();
    const idOf = new Map<string, number>();
    for (const [a, b] of dir) {
      const ka = pk(a);
      const kb = pk(b);
      if (count.get(ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`) !== 1) continue;
      const arr = back.get(kb);
      if (arr) arr.push(a);
      else back.set(kb, [a]);
      idOf.set(kb, b);
      idOf.set(ka, a);
    }
    // the shortest loop of open edges back to `start` (corners shared by two holes branch the walk)
    const shortestLoop = (start: string): string[] | null => {
      let best: string[] | null = null;
      const walk = (cur: string, path: string[]) => {
        if (path.length > 8 || (best && path.length >= best.length)) return;
        for (const nx of back.get(cur) ?? []) {
          const kn = pk(nx);
          if (kn === start) {
            if (path.length >= 3 && (!best || path.length < best.length)) best = [...path];
          } else if (!path.includes(kn)) walk(kn, [...path, kn]);
        }
      };
      walk(start, [start]);
      return best;
    };
    const used = new Set<string>();
    for (const start of back.keys()) {
      if (used.has(start)) continue;
      const keys = shortestLoop(start);
      if (!keys) continue;
      const loop = keys.map((k) => idOf.get(k)!);
      const L = loop.length;
      const pts = loop.map((k) => to2(P(k)));
      let area = 0;
      for (let i = 0; i < L; i++) area += pts[i]![0] * pts[(i + 1) % L]![1] - pts[(i + 1) % L]![0] * pts[i]![1];
      area /= 2;
      if (area <= 1e-5 || area > 0.3) continue;
      // holes are convex (rectangles, sometimes with extra points along an edge): fan-fill only those
      let convex = true;
      for (let i = 0; i < L && convex; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % L]!;
        const c = pts[(i + 2) % L]!;
        if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6) convex = false;
      }
      if (!convex) continue;
      // nothing of the face may cover the middle of a hole
      const cx = pts.reduce((sum, q) => sum + q[0], 0) / L;
      const cy = pts.reduce((sum, q) => sum + q[1], 0) / L;
      const covered = tris.some((t) => {
        const [a, b, c] = t.ids.map((k) => to2(P(k))) as [number, number][];
        const s1 = (b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0]);
        const s2 = (c[0] - b[0]) * (cy - b[1]) - (c[1] - b[1]) * (cx - b[0]);
        const s3 = (a[0] - c[0]) * (cy - c[1]) - (a[1] - c[1]) * (cx - c[0]);
        return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
      });
      if (covered) continue;
      for (const k of keys) used.add(k);
      const base = next;
      for (const k of loop) {
        addP.push(...P(k));
        addN.push(...n);
        addT.push(m.t[k * 2]!, m.t[k * 2 + 1]!);
        next++;
      }
      for (let i = 1; i < L - 1; i++) addI.push(base, base + i, base + i + 1);
    }
  }
  let out: LolMesh = addI.length ? { p: [...m.p, ...addP], n: [...m.n, ...addN], t: [...m.t, ...addT], i: [...m.i, ...addI] } : m;
  out = backFillWallFaces(out);
  solidCache.set(name, out);
  return out;
}

/**
 * Gaps a hole fill can't close (slits cut into a wall's edge, holes running into an opening): sample both
 * big faces of a wall panel (z = 0 and z = 0.0991), and back every small uncovered patch with a quad set
 * 2 cm into the wall, textured like the face next to it. Openings (doors, windows, arches) are far bigger
 * than the patch limit and stay open.
 */
function backFillWallFaces(m: LolMesh): LolMesh {
  const FACES: [number, number][] = [
    [0.0991, 1],
    [0, -1],
  ];
  const STEP = 0.02;
  const MAX_SAMPLES = 400;
  const INSET = 0.02;
  const addP: number[] = [];
  const addN: number[] = [];
  const addT: number[] = [];
  const addI: number[] = [];
  let next = m.p.length / 3;
  for (const [zf, sign] of FACES) {
    type T2 = { a: number[]; b: number[]; c: number[]; ua: number[]; ub: number[]; uc: number[] };
    const tris: T2[] = [];
    for (let i = 0; i < m.i.length; i += 3) {
      const ids = [m.i[i]!, m.i[i + 1]!, m.i[i + 2]!];
      const P = ids.map((k) => [m.p[k * 3]!, m.p[k * 3 + 1]!, m.p[k * 3 + 2]!]);
      if (!P.every((q) => Math.abs(q[2]! - zf) < 1e-4)) continue;
      const nz = (P[1]![0]! - P[0]![0]!) * (P[2]![1]! - P[0]![1]!) - (P[1]![1]! - P[0]![1]!) * (P[2]![0]! - P[0]![0]!);
      if (Math.sign(nz) !== sign) continue;
      const U = ids.map((k) => [m.t[k * 2]!, m.t[k * 2 + 1]!]);
      tris.push({ a: P[0]!, b: P[1]!, c: P[2]!, ua: U[0]!, ub: U[1]!, uc: U[2]! });
    }
    if (tris.length < 4) continue;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const t of tris)
      for (const q of [t.a, t.b, t.c]) {
        x0 = Math.min(x0, q[0]!);
        x1 = Math.max(x1, q[0]!);
        y0 = Math.min(y0, q[1]!);
        y1 = Math.max(y1, q[1]!);
      }
    const inTri = (x: number, y: number, t: T2) => {
      const s1 = (t.b[0]! - t.a[0]!) * (y - t.a[1]!) - (t.b[1]! - t.a[1]!) * (x - t.a[0]!);
      const s2 = (t.c[0]! - t.b[0]!) * (y - t.b[1]!) - (t.c[1]! - t.b[1]!) * (x - t.b[0]!);
      const s3 = (t.a[0]! - t.c[0]!) * (y - t.c[1]!) - (t.a[1]! - t.c[1]!) * (x - t.c[0]!);
      return (s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9);
    };
    const nx = Math.max(1, Math.floor((x1 - x0) / STEP));
    const ny = Math.max(1, Math.floor((y1 - y0) / STEP));
    const open = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = x0 + (i + 0.5) * STEP;
        const y = y0 + (j + 0.5) * STEP;
        if (!tris.some((t) => inTri(x, y, t))) open[j * nx + i] = 1;
      }
    const seen = new Uint8Array(nx * ny);
    for (let s0 = 0; s0 < open.length; s0++) {
      if (!open[s0] || seen[s0]) continue;
      // one patch of open samples (4-connected)
      const stack = [s0];
      seen[s0] = 1;
      let n = 0;
      let i0 = nx;
      let i1 = -1;
      let j0 = ny;
      let j1 = -1;
      while (stack.length) {
        const c = stack.pop()!;
        n++;
        const i = c % nx;
        const j = (c - i) / nx;
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
        for (const [di, dj] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const ii = i + di;
          const jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const k = jj * nx + ii;
          if (open[k] && !seen[k]) {
            seen[k] = 1;
            stack.push(k);
          }
        }
      }
      if (n > MAX_SAMPLES) continue;
      const qx0 = x0 + i0 * STEP - STEP * 0.5;
      const qx1 = x0 + (i1 + 1) * STEP + STEP * 0.5;
      const qy0 = y0 + j0 * STEP - STEP * 0.5;
      const qy1 = y0 + (j1 + 1) * STEP + STEP * 0.5;
      // texture: carry on the mapping of the face triangle nearest the patch
      const cx = (qx0 + qx1) / 2;
      const cy = (qy0 + qy1) / 2;
      let tBest: T2 | null = null;
      let dBest = Infinity;
      for (const t of tris) {
        const det = (t.b[0]! - t.a[0]!) * (t.c[1]! - t.a[1]!) - (t.c[0]! - t.a[0]!) * (t.b[1]! - t.a[1]!);
        if (Math.abs(det) < 1e-6) continue;
        const d = Math.hypot((t.a[0]! + t.b[0]! + t.c[0]!) / 3 - cx, (t.a[1]! + t.b[1]! + t.c[1]!) / 3 - cy);
        if (d < dBest) {
          dBest = d;
          tBest = t;
        }
      }
      if (!tBest) continue;
      const t = tBest;
      const det = (t.b[0]! - t.a[0]!) * (t.c[1]! - t.a[1]!) - (t.c[0]! - t.a[0]!) * (t.b[1]! - t.a[1]!);
      const uvAt = (x: number, y: number) => {
        const l1 = ((x - t.a[0]!) * (t.c[1]! - t.a[1]!) - (t.c[0]! - t.a[0]!) * (y - t.a[1]!)) / det;
        const l2 = ((t.b[0]! - t.a[0]!) * (y - t.a[1]!) - (x - t.a[0]!) * (t.b[1]! - t.a[1]!)) / det;
        const l0 = 1 - l1 - l2;
        return [t.ua[0]! * l0 + t.ub[0]! * l1 + t.uc[0]! * l2, t.ua[1]! * l0 + t.ub[1]! * l1 + t.uc[1]! * l2];
      };
      const z = zf - sign * INSET;
      const corners = [
        [qx0, qy0],
        [qx1, qy0],
        [qx1, qy1],
        [qx0, qy1],
      ];
      const base = next;
      for (const [x, y] of corners) {
        addP.push(x!, y!, z);
        addN.push(0, 0, sign);
        addT.push(...uvAt(x!, y!));
        next++;
      }
      // counter-clockwise seen from the face's side
      if (sign > 0) addI.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else addI.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  return addI.length ? { p: [...m.p, ...addP], n: [...m.n, ...addN], t: [...m.t, ...addT], i: [...m.i, ...addI] } : m;
}

/** Build a BufferGeometry in piece space from one 1v1.LOL mesh. */
export function lolGeo(name: string, xf: Xf = {}) {
  const m = solidMesh(name);
  if (!m) throw new Error(`missing 1v1.LOL piece ${name}`);
  const n = m.p.length / 3;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const yMap = xf.y ?? ((y: number) => y * Y);
  const dzz = xf.dz ?? 0;
  const zs = xf.wall ? 1 : S;
  const k = xf.rot ?? 0;
  const mx = xf.mirror ? -1 : 1;
  for (let i = 0; i < n; i++) {
    let x = m.p[i * 3]! * mx;
    let y = m.p[i * 3 + 1]!;
    let z = m.p[i * 3 + 2]!;
    if (xf.flipY) y = 3.5 - y;
    y = yMap(y);
    [x, z] = rotK(x * S, z * zs + dzz, k);
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    // normals: scale by the inverse of the stretch, then turn the same way
    let nx = (m.n[i * 3]! * mx) / S;
    let ny = (m.n[i * 3 + 1]! * (xf.flipY ? -1 : 1)) / Y;
    let nz = m.n[i * 3 + 2]! / zs;
    [nx, nz] = rotK(nx, nz, k);
    const l = Math.hypot(nx, ny, nz) || 1;
    nor[i * 3] = nx / l;
    nor[i * 3 + 1] = ny / l;
    nor[i * 3 + 2] = nz / l;
  }
  // one mirror flips the triangles inside out: swap their winding back
  const flip = !!xf.mirror !== !!xf.flipY;
  const idx = m.i.slice();
  if (flip) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(m.t, 2));
  g.setIndex(idx);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/* ---------------------------------------------------------------- walls */

export type LolWall = { name: string; mirror?: boolean; flipY?: boolean; door?: number };
const W = (name: string, mirror = false, flipY = false, door?: number): LolWall => ({ name, mirror, flipY, door });
/** Wall edit (kept-tile mask) -> 1v1.LOL wall piece. */
export const LOL_WALLS: Record<number, LolWall> = {
  511: W("Wall_New"),
  493: W("Door_New", false, false, 1),
  475: W("Door_Side_New", false, false, 2),
  502: W("Door_Side_New", true, false, 0),
  495: W("Window_New"),
  479: W("Window_Side_New"),
  503: W("Window_Side_New", true),
  471: W("Double_Window_New"),
  448: W("Arch_New"),
  484: W("Half_Arch_New"),
  457: W("Half_Arch_New", true),
  95: W("Triangle_New"),
  311: W("Triangle_New", true),
  473: W("Triangle_New", false, true),
  500: W("Triangle_New", true, true),
  7: W("Low_Wall_New"),
  63: W("Half_Wall_New"),
  292: W("Side_Wall_New"),
  73: W("Side_Wall_New", true),
  3: W("Small_Low_Wall_New"),
  6: W("Small_Low_Wall_New", true),
  9: W("Small_Side_Wall_New"),
  36: W("Small_Side_Wall_New", true),
  45: W("Half_Wall_Door_New", false, false, 1),
  27: W("Half_Wall_Door_Side_New", false, false, 2),
  54: W("Half_Wall_Door_Side_New", true, false, 0),
  467: W("Door_Window", false, false, 2),
  470: W("Door_Window", true, false, 0),
};

/** The wall panel's centre plane sits at z = lz in piece space. */
export function lolWallGeo(w: LolWall, lz: number) {
  return lolGeo(w.name, { mirror: w.mirror, flipY: w.flipY, wall: true, dz: lz - 0.0495 });
}

/** Collision rectangles in wall space (x across -CELL/2..CELL/2, y up 0..CELL). */
export function lolWallRects(w: LolWall) {
  const info = LOL_WALL_INFO[w.name]!;
  return info.rects.map(([a, b, c, d]) => {
    let x0 = a! * S;
    let x1 = b! * S;
    if (w.mirror) [x0, x1] = [-x1, -x0];
    let y0 = c! * Y;
    let y1 = d! * Y;
    if (w.flipY) [y0, y1] = [CELL_H - y1, CELL_H - y0];
    return { x0, x1, y0, y1 };
  });
}

/** The door opening of a 1v1.LOL door wall, in wall space. */
export function lolDoorRect(w: LolWall) {
  const d = LOL_WALL_INFO[w.name]?.door;
  if (!d) return null;
  let x0 = d[0]! * S;
  let x1 = d[1]! * S;
  if (w.mirror) [x0, x1] = [-x1, -x0];
  return { x0, x1, y0: 0, y1: d[2]! * Y };
}

/** The door leaf, hinged at its left edge (origin at the bottom of the hinge), sized to `width`. */
export function lolDoorLeafGeo(width: number) {
  // mirrored so the handle ends up on the free edge, away from the hinge at x = 0 (the mesh has it at -x)
  const g = lolGeo("Door_Only", { mirror: true });
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-b.min.x, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(width / (b.max.x - b.min.x), 1, 1);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/* ---------------------------------------------------------------- floors */

const tileOf = (x: number, z: number) => (z < 0 ? 0 : 2) + (x < 0 ? 0 : 1);
const TILE_C: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
function rotTiles(tiles: number[], k: number, mirror = false) {
  return tiles.map((t) => {
    const [cx, cz] = TILE_C[t]!;
    const [x, z] = rotK(mirror ? -cx : cx, cz, k);
    return tileOf(x, z);
  });
}
const maskOf = (tiles: number[]) => tiles.reduce((m, t) => m | (1 << t), 0);

const FLOOR_BASE: [string, number[]][] = [
  ["Floor_New", [0, 1, 2, 3]],
  ["Floor_Half_New", [0, 2]],
  ["Floor_3_4_New", [0, 1, 2]],
  ["Floor_Corner_New", [3]],
  ["Floor_Bridge_New", [0, 3]],
];
/** Floor edit (kept-tile mask) -> 1v1.LOL floor piece and its turn. */
export function lolFloorFor(mask: number): { name: string; rot: number } | null {
  for (const [name, tiles] of FLOOR_BASE)
    for (let k = 0; k < 4; k++) if (maskOf(rotTiles(tiles, k)) === mask) return { name, rot: k };
  return null;
}

/** Floor slab from 0 to th (the walking height); lips and rails keep their height above it. */
export function lolFloorGeo(f: { name: string; rot: number }, th: number) {
  const T = 0.0991;
  return lolGeo(f.name, { rot: f.rot, y: (y) => (y <= T + 1e-3 ? (Math.max(0, y) / T) * th : th + (y - T) * Y) });
}

/* ---------------------------------------------------------------- stairs */

const STAIR_BASE: [string, number[]][] = [
  ["Ramp_Half_New", [3, 1]],
  ["Ramp_L_shaped_New", [3, 1, 0]],
  ["Ramp_U_shaped_New", [3, 1, 0, 2]],
];
/** A dragged stair path (tiles in climbing order) -> 1v1.LOL stair piece, turn and mirror. */
export function lolStairFor(path: number[]): { name: string; rot: number; mirror: boolean } | null {
  for (const [name, tiles] of STAIR_BASE) {
    if (tiles.length !== path.length) continue;
    for (const mirror of [false, true])
      for (let k = 0; k < 4; k++) {
        const t = rotTiles(tiles, k, mirror);
        if (t.every((v, i) => v === path[i])) return { name, rot: k, mirror };
      }
  }
  return null;
}
/** Plain stairs climb toward +z here; the 1v1.LOL ramp climbs toward -z, so it is turned round. */
export const LOL_RAMP = { name: "Ramp_New", rot: 2, mirror: false };
export function lolStairGeo(s: { name: string; rot: number; mirror: boolean }) {
  return lolGeo(s.name, { rot: s.rot, mirror: s.mirror, y: (y) => y * Y - 0.06 });
}

/* ---------------------------------------------------------------- cones */

const CORNER_C: [number, number][] = TILE_C;
const CONE_BASE: [string, number][] = [
  ["Pyramid_New", 0b1111],
  ["Pyramid_025_New", 0b1101],
  ["Pyramid_075_New", 0b1000],
  ["Pyramid_Half_New", 0b0110],
  ["Pyramid_Ramp_New", 0b1010],
];
/** Cone edit (low-corner mask) -> 1v1.LOL cone piece and its turn. */
export function lolConeFor(mask: number): { name: string; rot: number } | null {
  for (const [name, base] of CONE_BASE) {
    const low = [0, 1, 2, 3].filter((q) => base & (1 << q));
    for (let k = 0; k < 4; k++) {
      const m = low.reduce((acc, q) => {
        const [x, z] = rotK(CORNER_C[q]![0], CORNER_C[q]![1], k);
        return acc | (1 << tileOf(x, z));
      }, 0);
      if (m === mask) return { name, rot: k };
    }
  }
  return null;
}
export function lolConeGeo(c: { name: string; rot: number }) {
  return lolGeo(c.name, { rot: c.rot, y: (y) => Math.max(0, y * Y - 0.08) });
}

/* ---------------------------------------------------------------- rails and lips */

export type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

/**
 * Collision for the raised edges of 1v1.LOL floors and stairs (the lips and side rails): sample the
 * upright faces, bin the points into small columns, and keep columns taller than a plain slab edge.
 */
export function railBoxes(g: THREE.BufferGeometry): Box[] {
  const cached = g.userData.rails as Box[] | undefined;
  if (cached) return cached;
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  const idx = g.getIndex()!;
  const C = 0.25;
  const cols = new Map<string, { lo: number; hi: number; ix: number; iz: number }>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < idx.count; t += 3) {
    const i0 = idx.getX(t);
    const i1 = idx.getX(t + 1);
    const i2 = idx.getX(t + 2);
    if (Math.abs(nor.getY(i0)) > 0.35) continue;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    const span = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const N = Math.max(2, Math.ceil(span / 0.1));
    for (let u = 0; u <= N; u++)
      for (let v = 0; v <= N - u; v++) {
        const wu = u / N;
        const wv = v / N;
        const ww = 1 - wu - wv;
        const x = a.x * wu + b.x * wv + c.x * ww;
        const y = a.y * wu + b.y * wv + c.y * ww;
        const z = a.z * wu + b.z * wv + c.z * ww;
        const ix = Math.floor(x / C);
        const iz = Math.floor(z / C);
        const key = `${ix},${iz}`;
        const col = cols.get(key);
        if (col) {
          col.lo = Math.min(col.lo, y);
          col.hi = Math.max(col.hi, y);
        } else cols.set(key, { lo: y, hi: y, ix, iz });
      }
  }
  const boxes: Box[] = [];
  for (const col of cols.values()) {
    if (col.hi - col.lo < 0.8) continue;
    boxes.push({ x0: col.ix * C, x1: (col.ix + 1) * C, y0: col.lo, y1: col.hi, z0: col.iz * C, z1: (col.iz + 1) * C });
  }
  g.userData.rails = boxes;
  return boxes;
}

/** Walkable shape of edited 1v1.LOL floors: the corner piece is a quarter disc, the bridge a diagonal. */
export function lolFloorSolid(mask: number, lx: number, lz: number) {
  const H = CELL / 2;
  if (Math.abs(lx) > H || Math.abs(lz) > H) return false;
  const bit = tileOf(lx, lz);
  if (mask === 0b1001) return Math.abs(lx - lz) < H;
  if (mask === 0b0110) return Math.abs(lx + lz) < H;
  if (!(mask & (1 << bit))) return false;
  if (mask === 1 || mask === 2 || mask === 4 || mask === 8) {
    const [cx, cz] = TILE_C[bit]!;
    return Math.hypot(lx - cx * H, lz - cz * H) < H;
  }
  return true;
}
