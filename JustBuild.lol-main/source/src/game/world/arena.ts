import * as THREE from "three";
import { CELL } from "@/game/core/content";
import { treeModel } from "@/game/world/assets";
import { birchCanopyGeo, birchTrunkGeo, bushGeo, pineCanopyGeo, pineTrunkGeo } from "@/game/world/island";
import groundUrl from "../models/lol-ground.png?url";
import { CHRISTMAS, SNOW, hasXmas, snowify, xmasModel, type XmasName } from "@/game/world/winter";

/**
 * The build arena (1v1 Build Fights and Free Build). The 100 x 100 m deck is the 1v1.LOL build-fight floor
 * ("NormalMap", used with permission): its checkered "Ground08" grass repeats ten times each way (offset a
 * quarter tile) so every check lines up with a 5 m build square. Around it the deck now sits on a floating
 * sky island: a grassy rim with trees, bushes and rocks (outside the build area, behind the arena barrier),
 * a rocky underside, a few small floating islets, the sea far below and a ring of snowy mountains.
 */
export const ARENA_HALF = 50; // the original 100 m floor
export const ARENA_SPAWN = CELL * 7; // spawns 35 m from the middle, 70 m apart

const SEA_Y = -150;

/** Small seeded random numbers, so the scenery is the same every match. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const _c = new THREE.Color();
function paint(g: THREE.BufferGeometry, colorAt: (x: number, y: number, z: number) => THREE.Color) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = colorAt(p.getX(i), p.getY(i), p.getZ(i));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * A floating island chunk: a grassy top disc with a ragged edge at y = 0 and a rocky underside tapering to a
 * point `depth` below. Built flat-shaded for the low-poly look.
 */
function islandChunk(radius: number, depth: number, seed: number, grass = "#5fb043") {
  const rand = rng(seed);
  const SEG = 40;
  const RINGS = 9;
  const edge: number[] = [];
  for (let i = 0; i < SEG; i++) edge.push(radius * (0.93 + rand() * 0.12));
  const pos: number[] = [];
  const ring = (j: number, i: number): [number, number, number] => {
    const t = j / RINGS;
    const a = ((i % SEG) / SEG) * Math.PI * 2;
    // the cliff steps in fast below the lip, then narrows to a point
    const prof = j === 0 ? 1 : Math.pow(1 - t, 0.9) * (0.92 + 0.16 * Math.sin(i * 1.7 + j * 2.3 + seed));
    const r = edge[i % SEG]! * prof;
    const y = j === 0 ? 0 : -0.6 - t * depth * (0.9 + 0.2 * Math.sin(i * 0.9 + seed));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let j = 0; j < RINGS; j++)
    for (let i = 0; i < SEG; i++) {
      const a = ring(j, i);
      const b = ring(j, i + 1);
      const c = ring(j + 1, i + 1);
      const d = ring(j + 1, i);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  const under = new THREE.BufferGeometry();
  under.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  under.computeVertexNormals();
  const dirt = new THREE.Color("#8a6440");
  const rockA = new THREE.Color("#80838c");
  const rockB = new THREE.Color("#6a6d76");
  paint(under, (_x, y) => {
    const t = -y / depth;
    if (t < 0.05) return _c.copy(dirt).lerp(new THREE.Color(grass), 0.35);
    if (t < 0.16) return _c.copy(dirt);
    return _c.copy(rockA).lerp(rockB, (Math.sin(y * 0.9) + 1) / 2);
  });
  const top: number[] = [];
  for (let i = 0; i < SEG; i++) {
    const a = ring(0, i);
    const b = ring(0, i + 1);
    top.push(0, 0, 0, ...b, ...a);
  }
  const lid = new THREE.BufferGeometry();
  lid.setAttribute("position", new THREE.Float32BufferAttribute(top, 3));
  lid.computeVertexNormals();
  const g1 = new THREE.Color(grass);
  const g2 = new THREE.Color(grass).offsetHSL(0.02, 0.05, -0.06);
  paint(lid, (x, _y, z) => _c.copy(g1).lerp(g2, (Math.sin(x * 0.21) * Math.cos(z * 0.17) + 1) / 2));
  return { under, lid, edge };
}

const flatMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** `practice`: Free Build (its own island layout); `lite`: low graphics (simple low-poly trees). */
export function buildArena(opts: { practice?: boolean; lite?: boolean } = {}) {
  const group = new THREE.Group();
  const H = ARENA_HALF;
  const rand = rng(opts.practice ? 41 : 17);

  /* ---------- the build deck (gameplay floor, unchanged) ---------- */
  // (Christmas: packed snow in the same 5 m checks, a light and a slightly blue-shaded one)
  const tex = CHRISTMAS ? snowDeck() : new THREE.TextureLoader().load(groundUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  if (!CHRISTMAS) tex.offset.set(0.25, 0.25);
  tex.anisotropy = 8;
  // the original floor is a Unity cube 100 x 1 x 100 with its top at y = 0
  const top = new THREE.MeshLambertMaterial({ map: tex, emissive: new THREE.Color(CHRISTMAS ? 0.06 : 0.14, CHRISTMAS ? 0.06 : 0.14, CHRISTMAS ? 0.07 : 0.14), emissiveMap: tex });
  // the deck's edge: a clean stone kerb, like a Creative build platform
  const side = new THREE.MeshLambertMaterial({ color: "#d8dce4" });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(H * 2, 1, H * 2), [side, side, top, side, side, side]);
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  floor.name = "arena-floor";
  group.add(floor);
  // a slim kerb round the build area so its edge reads clearly
  const kerbMat = new THREE.MeshLambertMaterial({ color: "#eef1f6" });
  for (const [w, d, x, z] of [
    [H * 2 + 1.2, 0.6, 0, -H - 0.3],
    [H * 2 + 1.2, 0.6, 0, H + 0.3],
    [0.6, H * 2, -H - 0.3, 0],
    [0.6, H * 2, H + 0.3, 0],
  ] as const) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, d), kerbMat);
    k.position.set(x, -0.02, z);
    k.receiveShadow = true;
    group.add(k);
  }

  /* ---------- the floating island the deck sits on ---------- */
  const RIM = 84;
  const main = islandChunk(RIM, 95, opts.practice ? 7 : 3, CHRISTMAS ? SNOW.b : undefined);
  const rimTop = new THREE.Mesh(main.lid, flatMat());
  rimTop.position.y = -0.45;
  rimTop.receiveShadow = true;
  const rimUnder = new THREE.Mesh(main.under, flatMat());
  rimUnder.position.y = -0.45;
  group.add(rimTop, rimUnder);

  /* ---------- trees, bushes and rocks on the rim (outside the build area) ---------- */
  const spots: { x: number; z: number; s: number; kind: "tree" | "pine" | "bush" | "rock" }[] = [];
  for (let tries = 0; spots.length < 80 && tries < 4000; tries++) {
    const a = rand() * Math.PI * 2;
    const r = 56 + rand() * (RIM - 62);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    // keep clear of the deck and its kerb, and inside the island's ragged edge
    if (Math.max(Math.abs(x), Math.abs(z)) < H + 4) continue;
    const ei = Math.round((((a / (Math.PI * 2)) % 1) + 1) % 1 * main.edge.length) % main.edge.length;
    if (r > main.edge[ei]! * 0.9) continue;
    if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
    const k = rand();
    spots.push({ x, z, s: 0.9 + rand() * 0.7, kind: k < 0.38 ? "pine" : k < 0.68 ? "tree" : k < 0.86 ? "bush" : "rock" });
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const place = (x: number, y: number, z: number, s: number, yaw: number) => m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s));
  const LEAF = ["#5fae3f", "#6bb544", "#4f9e38", "#7cc24a", "#3f8f34"];
  const PINE_COL = ["#3f8a3a", "#4a9a45", "#357d38", "#55a34a"];
  const BIRCH_COL = CHRISTMAS ? ["#cfe0cc", "#dbe7d6", "#c2d6c0", "#e2ebdc"] : ["#a6d455", "#b8dc5a", "#93c94e", "#c8d860"];
  const LITE_PINE = ["#2f8a40", "#277a38", "#3a9a48", "#2c7f45"];
  const models: Record<string, string[]> = { tree: ["birch1"], pine: ["pine1", "pine2"], bush: ["bush1", "bush2"] };
  // model trees when trees.glb is loaded, simple low-poly ones otherwise
  const byModel = new Map<string, { x: number; z: number; s: number; yaw: number; col: string }[]>();
  const simple: { x: number; z: number; s: number; yaw: number; col: string; pine: boolean }[] = [];
  const rocks: { x: number; z: number; s: number; yaw: number }[] = [];
  for (const sp of spots) {
    const yaw = rand() * Math.PI * 2;
    const col = LEAF[Math.floor(rand() * LEAF.length)]!;
    if (sp.kind === "rock") {
      rocks.push({ x: sp.x, z: sp.z, s: sp.s, yaw });
      continue;
    }
    const names = models[sp.kind]!;
    const name = names[Math.floor(rand() * names.length)]!;
    // the same trees as the battle royale map (same models, sizes and leaf colours there; with low graphics
    // the same hand-made pines and bushes it uses)
    const tint = sp.kind === "pine" ? PINE_COL : sp.kind === "tree" ? BIRCH_COL : LEAF;
    const tc = tint[Math.floor(rand() * tint.length)]!;
    if ((!opts.lite || sp.kind === "bush") && treeModel(name)) {
      const arr = byModel.get(name) ?? [];
      arr.push({ x: sp.x, z: sp.z, s: sp.kind === "bush" ? sp.s * 1.2 : sp.kind === "tree" ? sp.s * 0.66 : sp.s * 0.95, yaw, col: tc });
      byModel.set(name, arr);
    } else simple.push({ x: sp.x, z: sp.z, s: sp.s, yaw, col: sp.kind === "bush" ? col : LITE_PINE[Math.floor(rand() * LITE_PINE.length)]!, pine: sp.kind !== "bush" });
  }
  for (const [name, list] of byModel) {
    const t = treeModel(name)!;
    for (const part of [t.bark, t.leaves]) {
      if (!part) continue;
      const leaves = part === t.leaves;
      const mat = new THREE.MeshLambertMaterial({ map: part.map, ...(leaves ? { alphaTest: 0.42, side: THREE.DoubleSide } : {}) });
      if (CHRISTMAS) snowify(mat, leaves ? 0.64 : 0.7, leaves ? 0.55 : 0.8);
      const im = new THREE.InstancedMesh(part.geo, mat, list.length);
      list.forEach((p, i) => {
        im.setMatrixAt(i, place(p.x, -0.5, p.z, p.s, p.yaw));
        if (leaves) im.setColorAt(i, _c.set(p.col));
      });
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  if (simple.length) {
    // low graphics: the battle royale map's own hand-made pines (layered tiers) and bushes
    const vc = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
    const leafM = snowify(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide }), 0.62, 0.6);
    const pines = simple.filter((t) => t.pine);
    const bushes = simple.filter((t) => !t.pine);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, list: typeof simple, tinted: boolean, scale = 1) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((t, i) => {
        im.setMatrixAt(i, place(t.x, -0.5, t.z, t.s * scale, t.yaw));
        if (tinted) im.setColorAt(i, _c.set(t.col));
      });
      im.computeBoundingSphere();
      group.add(im);
    };
    add(pineTrunkGeo(), vc, pines, false);
    add(pineCanopyGeo(), leafM, pines, true);
    add(bushGeo(), leafM, bushes, true, 1.1);
  }
  if (rocks.length) {
    const rockG = paint(new THREE.DodecahedronGeometry(1, 0).scale(1.3, 0.8, 1.1), (_x, y) => _c.set(y > 0.3 ? "#9a9da5" : "#7b7e86"));
    const rockIM = new THREE.InstancedMesh(rockG, snowify(flatMat(), 0.55), rocks.length);
    rocks.forEach((r, i) => rockIM.setMatrixAt(i, place(r.x, -0.2, r.z, r.s, r.yaw)));
    rockIM.computeBoundingSphere();
    group.add(rockIM);
  }

  /* ---------- small floating islets round about ---------- */
  const isletTrees: THREE.Matrix4[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5;
    const d = 165 + rand() * 120;
    const r = 7 + rand() * 11;
    const y = -38 + rand() * 62;
    const chunk = islandChunk(r, r * 1.8, 100 + i * 13, CHRISTMAS ? SNOW.a : undefined);
    const lid = new THREE.Mesh(chunk.lid, flatMat());
    const under = new THREE.Mesh(chunk.under, flatMat());
    for (const m of [lid, under]) {
      m.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
      group.add(m);
    }
    const n = 1 + Math.floor(r / 6);
    for (let k = 0; k < n; k++) {
      const ta = rand() * Math.PI * 2;
      const tr = rand() * r * 0.55;
      isletTrees.push(place(Math.cos(a) * d + Math.cos(ta) * tr, y, Math.sin(a) * d + Math.sin(ta) * tr, 1 + rand() * 0.8, rand() * 6).clone());
    }
  }
  if (isletTrees.length) {
    // the same pines as everywhere else
    const trunk = new THREE.InstancedMesh(pineTrunkGeo(), new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), isletTrees.length);
    const top = new THREE.InstancedMesh(pineCanopyGeo(), snowify(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide }), 0.62, 0.6), isletTrees.length);
    isletTrees.forEach((m, i) => {
      trunk.setMatrixAt(i, m);
      top.setMatrixAt(i, m);
      top.setColorAt(i, _c.set(LITE_PINE[i % LITE_PINE.length]!));
    });
    for (const im of [trunk, top]) {
      im.computeBoundingSphere();
      group.add(im);
    }
  }

  /* ---------- Christmas on the rim: big decorated trees, snowmen, presents, reindeer, lanterns ---------- */
  if (CHRISTMAS && hasXmas()) {
    const xr = rng(opts.practice ? 1225 : 2512);
    const lists = new Map<XmasName, THREE.Matrix4[]>();
    const put = (name: XmasName, x: number, z: number, s: number, yaw: number) => {
      const arr = lists.get(name) ?? [];
      arr.push(place(x, -0.5, z, s, yaw).clone());
      lists.set(name, arr);
    };
    const free = (x: number, z: number, gap: number) => {
      if (Math.max(Math.abs(x), Math.abs(z)) < H + 5) return false;
      const a = Math.atan2(z, x);
      const ei = Math.round((((a / (Math.PI * 2)) % 1) + 1) % 1 * main.edge.length) % main.edge.length;
      if (Math.hypot(x, z) > main.edge[ei]! * 0.86) return false;
      return !spots.some((p) => Math.hypot(p.x - x, p.z - z) < gap);
    };
    // a giant decorated tree off each side of the deck, presents round it
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * (H + 14);
      const z = Math.sin(a) * (H + 14);
      put("tree-decorated-snow", x, z, 5.5, xr() * 6);
      spots.push({ x, z, s: 1, kind: "tree" });
      for (let i = 0; i < 7; i++) {
        const b = (i / 7) * Math.PI * 2 + xr() * 0.4;
        put((["present-a-cube", "present-a-round", "present-b-rectangle", "present-b-cube", "present-a-rectangle"] as const)[i % 5]!, x + Math.cos(b) * (3.6 + xr()), z + Math.sin(b) * (3.6 + xr()), 2.4 + xr(), xr() * 6);
      }
    }
    // snowmen, reindeer, lanterns, candy canes and snow drifts round the rim
    const kinds: [XmasName, number, number][] = [
      ["snowman", 2.2, 10],
      ["snowman-hat", 2.2, 8],
      ["reindeer", 2.6, 8],
      ["lantern", 1.8, 12],
      ["candy-cane-red", 3.4, 10],
      ["candy-cane-green", 3.4, 6],
      ["snow-pile", 3, 14],
      ["present-b-round", 2.6, 8],
      ["sled", 2.8, 3],
    ];
    for (const [name, s, n] of kinds)
      for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
        const a = xr() * Math.PI * 2;
        const r = H + 6 + xr() * (RIM - H - 10);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!free(x, z, 3)) continue;
        // (facing the deck)
        put(name, x, z, s * (0.9 + xr() * 0.25), Math.atan2(-x, -z));
        spots.push({ x, z, s: 1, kind: "rock" });
        i++;
      }
    for (const [name, list] of lists) {
      const m = xmasModel(name);
      if (!m) continue;
      const im = new THREE.InstancedMesh(m.geo, m.mat, list.length);
      list.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.computeBoundingSphere();
      group.add(im);
    }
  }

  /* ---------- the sea far below ---------- */
  const seaG = new THREE.CircleGeometry(2600, 64);
  const sea = new THREE.Mesh(seaG, new THREE.MeshLambertMaterial({ color: CHRISTMAS ? "#3f82bd" : "#2b84d2" }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_Y;
  group.add(sea);

  /* ---------- a ring of snowy mountains on the horizon ---------- */
  const mountains: number[] = [];
  const MCOUNT = 26;
  for (let i = 0; i < MCOUNT; i++) {
    const a = (i / MCOUNT) * Math.PI * 2 + rand() * 0.15;
    const d = 570 + rand() * 170;
    const h = 130 + rand() * 170;
    const w = 120 + rand() * 120;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    const SEGS = 9;
    const peak: [number, number, number] = [cx + (rand() - 0.5) * w * 0.3, SEA_Y + h, cz + (rand() - 0.5) * w * 0.3];
    const mid: [number, number, number][] = [];
    const base: [number, number, number][] = [];
    for (let k = 0; k < SEGS; k++) {
      const b = (k / SEGS) * Math.PI * 2;
      const rb = w * (0.75 + rand() * 0.5);
      base.push([cx + Math.cos(b) * rb, SEA_Y, cz + Math.sin(b) * rb]);
      const rm = rb * (0.42 + rand() * 0.15);
      mid.push([cx + Math.cos(b + 0.2) * rm, SEA_Y + h * (0.48 + rand() * 0.14), cz + Math.sin(b + 0.2) * rm]);
    }
    for (let k = 0; k < SEGS; k++) {
      const k2 = (k + 1) % SEGS;
      mountains.push(...base[k]!, ...mid[k]!, ...base[k2]!, ...base[k2]!, ...mid[k]!, ...mid[k2]!, ...mid[k]!, ...peak, ...mid[k2]!);
    }
  }
  const mG = new THREE.BufferGeometry();
  mG.setAttribute("position", new THREE.Float32BufferAttribute(mountains, 3));
  mG.computeVertexNormals();
  const lowland = new THREE.Color(CHRISTMAS ? "#cfdbe6" : "#4f8a3d");
  const rockC = new THREE.Color("#8b8f98");
  const snow = new THREE.Color("#f5f8fc");
  paint(mG, (_x, y) => {
    const t = (y - SEA_Y) / 300;
    if (t > 0.62) return _c.copy(snow);
    if (t > 0.3) return _c.copy(rockC);
    return _c.copy(lowland).lerp(rockC, t / 0.3);
  });
  const mtn = new THREE.Mesh(mG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  group.add(mtn);

  return {
    group,
    floor,
    update(_time: number) {},
  };
}

/** Christmas: the build deck as packed snow, in the same 5 m checks (one texture = 2 x 2 squares). */
function snowDeck() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const r = rng(77);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? "#dde7f1" : "#f4f8fc";
      g.fillRect(i * (S / 2), j * (S / 2), S / 2, S / 2);
    }
  // soft drifts and sparkle
  for (let k = 0; k < 260; k++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 8 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const shade = r() < 0.5;
    gr.addColorStop(0, shade ? "rgba(170,195,220,0.16)" : "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let k = 0; k < 900; k++) {
    g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.9)" : "rgba(160,190,220,0.35)";
    g.fillRect(r() * S, r() * S, 1.5, 1.5);
  }
  // faint lines where the squares meet, like the grass deck's checks
  g.strokeStyle = "rgba(110,140,178,0.5)";
  g.lineWidth = 3;
  for (const v of [0, S / 2, S]) {
    g.beginPath();
    g.moveTo(v, 0);
    g.lineTo(v, S);
    g.moveTo(0, v);
    g.lineTo(S, v);
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}
