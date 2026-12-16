import * as THREE from "three";
import { createAudio, type AudioBus } from "@/game/core/audio";
import type { GameMsg, MatchStart } from "@/game/net/party";
import { activePad, padButtonDown, padKindOf, padName, stick, type PadKind } from "@/game/core/gamepad";
import { buildFerry } from "@/game/world/ferry";
import { buildGlider, type GliderRig } from "@/game/player/glider";
const _gripA = new THREE.Vector3();
const _skyE = new THREE.Euler();
const _skyQ = new THREE.Quaternion();
const _skyV = new THREE.Vector3();
const _gripB = new THREE.Vector3();
import { ARENA_HALF, ARENA_SPAWN, buildArena } from "@/game/world/arena";
import { CHRISTMAS, makeSnowfall } from "@/game/world/winter";
import { SPAWN_BEACH_R, SPAWN_ISLE, SPAWN_WALK_R, buildSpawnIsland, spawnColliders, spawnHeight, spawnPoints } from "@/game/world/spawnIsland";
import { ATLAS_FLAT, ATLAS_WALL, LOL_RAMP, LOL_WALLS, atlasUV, lolConeFor, lolConeGeo, lolDoorLeafGeo, lolFloorFor, lolFloorGeo, lolFloorSolid, lolStairFor, lolStairGeo, lolTexture, lolWallGeo, railBoxes } from "@/game/building/lolBuilds";
import { ARCH_ALT_MASK, ARCH_MASK, doorRect, normalizeWallMask, roofGeo, roofHeight, stairFromPath, stairGeo, stairHeight, stairKey, stairTileHeight, wallGeo, wallShape, type StairSeg } from "@/game/building/edits";
import { doorPos, driveVehicle, idleVehicle, rayVehicle, seatPos, spawnVehicle, vehicleRoof, vehicleTouches, type Vehicle, type VehicleEnv } from "@/game/vehicles/vehicles";
import { animateRig, animateWeapon, createCharacter, fillWeapon, gliderReachOffset, gunLootGeometry, holdGlider, holdWeapon, kickWeapon, GUN_KIND_LIST, GUN_RARITY_BODY, type Rig } from "@/game/player/character";
import { buildIsland, type Harvestable, type Island, type LootSpot, type StaticBox, type StaticRamp, type WallGroup } from "@/game/world/island";
import { addSky, makeEditArrowMap, makeEditTileMap, makeGrassMap, makeSandMap, makeWoodMap, type BuildMat } from "@/game/world/scenery";
export type { BuildMat } from "@/game/world/scenery";
import {
  CELL,
  CELL_H,
  STICKERS,
  DUEL_WIN_GOLD,
  GEAR,
  gearById,
  modeById,
  skinById,
  BOT_SKINS,
  type ModeDef,
  type Settings,
} from "@/game/core/content";

export type PadInput = {
  /** Set by tapping a hotbar slot on touch screens; the engine selects it and clears it. */
  slot?: number;
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  jump: boolean;
  fire: boolean;
  aim: boolean;
  crouch: boolean;
  edit: boolean;
  reload: boolean;
  wall: boolean;
  floor: boolean;
  ramp: boolean;
  roof: boolean;
  /** Cycle wood → brick → metal (touch "Mat" button). Optional so older callers keep working. */
  material?: boolean;
  /** Open chests / use (touch "Use" button). */
  interact?: boolean;
  /** Faster sprint and slide (touch / pad buttons). */
  sprint?: boolean;
  slide?: boolean;
};

export type Floater = { x: number; y: number; text: string; crit: boolean; life: number };
export type Feed = { text: string; life: number };

export type HudState = {
  /** Duos: your teammates' health, whether you're knocked (and bleeding out), and revive progress. */
  squad?: {
    mates: { name: string; hp: number; shield: number; knocked: boolean; knockHp: number; alive: boolean }[];
    knocked: boolean;
    knockHp: number;
    /** 0..1 progress of someone reviving you, or of you reviving a teammate. */
    revive: number;
    reviveText: string;
    prompt: string;
  } | null;
  /** An emote is playing (the crosshair hides, like Fortnite). */
  emoting?: boolean;
  /** The kind of controller in use (its buttons are shown in prompts), or null on keyboard and mouse. */
  pad: PadKind | null;
  /** Set while the player drives: speed in km/h and the car's health. */
  vehicle: { speed: number; hp: number; max: number } | null;
  /** Aim-down-sights blend 0..1, and whether the sniper scope overlay is up. */
  ads: number;
  scope: "sniper" | "ar" | null;
  /** Interaction prompt outside battle royale (e.g. a build door). */
  prompt: string;
  /** 1v1 round score. */
  duel: { you: number; them: number; round: number; limit: number } | null;
  /** Battle royale warm-up on the spawn island: seconds until the drop ship leaves. */
  pregame: { t: number } | null;
  /** Battle royale: watching someone after being eliminated (a teammate, or whoever is left). */
  spectate: { name: string; hp: number; shield: number; mate: boolean } | null;
  /** Hotbar: which slots hold something, their rarity, colours and the ammo in each gun's magazine. */
  inv: { owned: boolean[]; rarity: number[]; colors: string[]; ammo: (number | null)[] };
  /** Backpack: hotbar order (position -> item), spare ammo by type and meds. */
  bag: { open: boolean; order: number[]; reserve: { ar: number; shotgun: number; smg: number; sniper: number }; bandages: number; medkits: number; minis: number; bigPots: number };
  /** Damage direction indicators: screen angle (radians, 0 = straight ahead, clockwise) and fade 0..1. */
  hurtDirs: { ang: number; a: number }[];
  /** "ELIMINATED <name>" pop under the crosshair after the player gets a kill. */
  elimPop: { name: string; t: number } | null;
  /** Camera heading in degrees (0 = north, clockwise) for the compass strip. */
  heading: number;
  hp: number;
  shield: number;
  wood: number;
  infiniteWood: boolean;
  mat: BuildMat;
  mats: Record<BuildMat, number>;
  slot: number;
  build: BuildKind | null;
  rot: number;
  mag: number;
  reserve: number;
  reloading: boolean;
  weapon: string;
  elims: number;
  alive: number;
  total: number;
  inStorm: boolean;
  stormDps: number;
  stormEta: number;
  hit: number;
  head: boolean;
  hurt: number;
  gap: number;
  banner: string;
  edit: boolean;
  fps: number;
  phase: "countdown" | "live" | "end";
  countdown: number;
  /** Box Fight: seconds until the barrier drops (0 = down). */
  barrier: number;
  scoreBlue: number;
  scoreRed: number;
  teams: boolean;
  healing: number;
  heals: number;
  /** What the heals & shields slot shows: mini shield, shield potion, bandages or med kit. */
  cons: "mini" | "big" | "bandage" | "medkit" | null;
  /** What the shields slot shows. */
  cons6: "mini" | "big" | "bandage" | "medkit" | null;
  floaters: Floater[];
  feed: string[];
  aimScore: number;
  aimStreak: number;
  pointerLocked: boolean;
  minimap: {
    px: number;
    pz: number;
    yaw: number;
    bounds: number;
    storm: { x: number; z: number; r: number } | null;
    next?: { x: number; z: number; r: number } | null;
    bg?: string | null;
    /** The spawn island (drawn on the minimap during the warm-up). */
    isle?: { x: number; z: number; r: number } | null;
    /** Free Build: the arena without the 1v1 home strips. */
    practice?: boolean;
    /** 1v1: which way the two sides are split ("x": Box Fight, the long sides) and which side is yours. */
    split?: "x" | "z";
    homeSign?: number;
    dots: { x: number; z: number; team: number }[];
  };
  buildInfo: { hp: number; max: number; building: boolean; mat: BuildMat } | null;
  royale: RoyaleHud | null;
  paused: boolean;
};

export type RoyaleHud = {
  stage: "bus" | "fall" | "glide" | "ground";
  canJump: boolean;
  /** Seconds until you're allowed to jump off the drop ship. */
  jumpIn: number;
  /** You can still thank the driver (once a match). */
  thank: boolean;
  busLeft: number;
  bus: { x0: number; z0: number; x1: number; z1: number; x: number; z: number } | null;
  prompt: string;
  owned: boolean[];
  rarity: number[];
  rarityColors: string[];
  bigMap: boolean;
  stormStage: "pre" | "wait" | "shrink" | "done";
};

export type MatchResult = {
  win: boolean;
  title: string;
  subtitle: string;
  elims: number;
  placement: number;
  shots: number;
  hits: number;
  streak: number;
  gold: number;
  xp: number;
  aimScore: number;
};

export type BuildKind = "wall" | "floor" | "ramp" | "pyramid";
/** Height of the flat edit grid of stairs and cones above their base: just above a floor under them. */
const CONE_GRID_Y = 0.34;

/**
 * The stairs' edit grid, like 1v1.LOL's: 3x3 plates, the four corner ones big (each is a quarter of the stairs)
 * and the middle row and column narrow. The narrow plates are what you drag across from one quarter to the
 * next - they make the drag go where you mean (no quarter picked up by brushing past it) and dragging the
 * middle line across the stairs turns them round to climb that way. Tiles are row * 3 + col, row 0 at the foot
 * (-z), col 0 on the -x side.
 */
const STAIR_GRID_MID = 1;
const STAIR_GRID_BIG = (CELL - STAIR_GRID_MID) / 2;
/** Centre of each grid column / row across the stairs. */
const STAIR_GRID_C = [-(STAIR_GRID_MID + STAIR_GRID_BIG) / 2, 0, (STAIR_GRID_MID + STAIR_GRID_BIG) / 2];
function stairGridTile(lx: number, lz: number) {
  const k = (v: number) => (v < -STAIR_GRID_MID / 2 ? 0 : v > STAIR_GRID_MID / 2 ? 2 : 1);
  return k(lz) * 3 + k(lx);
}
/** The quarter of the stairs (0..3, row * 2 + col) a corner plate stands for, or -1 for a narrow plate. */
function stairGridQuad(tile: number) {
  const r = Math.floor(tile / 3);
  const c = tile % 3;
  return r === 1 || c === 1 ? -1 : (r >> 1) * 2 + (c >> 1);
}
/**
 * The stair edit for a drag over the 3x3 grid: the big corner plates, in the order dragged, are the stairs'
 * path (half stairs, L or U, as before); a drag along the narrow middle line only (through the centre) turns
 * full stairs to climb the way you dragged.
 */
function stairFromGrid(order: number[]) {
  const quads = order.map(stairGridQuad).filter((q) => q >= 0);
  if (quads.length >= 2) return stairFromPath(quads);
  const mids = order.filter((t) => stairGridQuad(t) < 0);
  if (quads.length === 0 && mids.length >= 2 && mids.includes(4)) {
    const a = mids[0]!;
    const b = mids[mids.length - 1]!;
    const dr = Math.floor(b / 3) - Math.floor(a / 3);
    const dc = (b % 3) - (a % 3);
    if (dr === 0 && dc === 0) return null;
    return { redirect: Math.abs(dr) >= Math.abs(dc) ? (dr > 0 ? 0 : 2) : dc > 0 ? 1 : 3 };
  }
  return null;
}

type Piece = {
  kind: BuildKind;
  ix: number;
  iy: number;
  iz: number;
  rot: number;
  /** World Y of the piece bottom. Shared by neighbors so walls, floors, and stairs meet. */
  base: number;
  mask: number;
  hp: number;
  max: number;
  owner: number;
  team: number;
  mat: BuildMat;
  /** Seconds of construction left; the piece shows as a frosted frame until this hits 0. */
  buildT: number;
  buildDur: number;
  /** Seconds since placement, drives the pop-in. */
  age: number;
  /** Hit flash / shake timer. */
  hitT: number;
  /** Edited stairs: the path the stairs follow (undefined = regular full-width stairs). */
  stair?: StairSeg[];
  /** Online: the same piece on every player's screen. */
  uid?: string;
  /** A wall built into a broken house wall (it sits in that gap, off the build grid). */
  gap?: WallGroup;
  /** Edited walls: doors in the door columns (t animates 0 shut .. 1 open; dir is the swing side). */
  doors?: { col: number; t: number; open: boolean; dir: number }[];
  /** Lowest ground under a piece standing on a slope (cached): a foundation fills the gap down to it. */
  footLo?: number | null;
};

const MAT_HP: Record<BuildMat, number> = { wood: 1, brick: 1.5, metal: 2 };
// (builds used to take MAT_TIME to reach full strength - wood 1.4 s, brick 2.5 s, metal 3.6 s; now they're instant)
const MAT_ORDER: BuildMat[] = ["wood", "brick", "metal"];

type AABB = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

type Actor = {
  id: number;
  name: string;
  team: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  shield: number;
  alive: boolean;
  respawn: number;
  mats: number;
  shootCd: number;
  think: number;
  strafe: number;
  coverCd: number;
  aggro: number;
  flash: number;
  grounded: boolean;
  rig: Rig;
  label: THREE.Sprite;
  target: boolean;
  /* battle royale */
  drop?: "bus" | "fall" | "glide" | null;
  dropAt?: number;
  tx?: number;
  tz?: number;
  gun?: number | null;
  rarity?: number;
  heals?: number;
  goalX?: number;
  goalZ?: number;
  goalT?: number;
  stuckT?: number;
  px?: number;
  pz?: number;
  foe?: number;
  react?: number;
  lootI?: number;
  skip?: Set<number>;
  path?: [number, number, number][];
  glider?: GliderRig;
  /** 1v1 opponent brain. */
  duelAI?: DuelAI;
  /** Duos: knocked down (crawling), the health left before bleeding out, and revive progress. */
  knocked?: boolean;
  knockHp?: number;
  reviveT?: number;
  /** Online: moved by messages from another browser (a real player, or a bot run by the host). */
  ctl?: boolean;
  /** Online: the real player's id (unset for bots). */
  net?: string;
  /** Online: the latest state received and when (for smoothing between updates). */
  netS?: { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; at: number };
  /** Online: emote the other player is doing. */
  emote?: { id: string; t: number } | null;
  swingT?: number;
  patrol: number;
  homeX: number;
  homeZ: number;
};

type DuelAI = {
  buildCd: number;
  climbing: boolean;
  rampBase: number;
  ramps: number;
  cx: number;
  cz: number;
  rot: number;
  boxT: number;
  boxCd: number;
  prevHp: number;
  hurtAgo: number;
  jumpCd: number;
  switchT: number;
};
const freshDuelAI = (): DuelAI => ({ buildCd: 1, climbing: false, rampBase: 0, ramps: 0, cx: 0, cz: 0, rot: 0, boxT: 0, boxCd: 4, prevHp: 200, hurtAgo: 9, jumpCd: 2, switchT: 0 });

type Drop = { kind: "shield" | "wood"; x: number; y: number; z: number; mesh: THREE.Mesh; life: number };

const TH = 0.28;
const PYR_H = CELL_H * 0.52; // the 1v1.LOL cone's height on this grid
/** Thickness under a stair's or cone's walking surface (for head collision). */
const RAMP_THICK = 0.4;
const CONE_THICK = 0.3;
/** A build whose underside is at least this far above the feet is overhead (a ceiling), not a step. */
const CEIL_CLEAR = 0.5;
/** How far a wall is drawn down past its base, to seal the seam against the stairs or floor under it. */
const WALL_SEAL = 0.18;
/** How far the camera turns down and up (radians): nearly straight down at your feet, like Fortnite. */
const PITCH_MIN = -1.48;
const PITCH_MAX = 1.3;
/** Body height for head collision: standing and crouched. */
const BODY_H = 1.8;
const BODY_H_CROUCH = 1.2;
/** The player's jump: a snappy Fortnite-style hop, about 1.55 m high and 0.6 s in the air. */
const PLAYER_GRAVITY = 36;
/** Landing speed (m/s) that starts to hurt (a drop of about three build levels) and damage per m/s above it. */
const FALL_SAFE = 29;
const FALL_DMG = 4.2;
/** Shield potions: how long each takes to drink, how many you can carry, and the minis' 50 shield cap. */
const SHIELD_MINI_T = 2.5;
const SHIELD_BIG_T = 2.5;
const MAX_MINIS = 6;
const MAX_BIGS = 3;
const MAX_MEDKITS = 3;
const SHIELD_MINI_CAP = 50;
// (a touch higher than before: 10.6 gave a 1.56 m jump, 11.1 gives 1.71 m)
const JUMP_SPEED = 11.1;
/** Slide: the speed it kicks off at and how long it can last. */
const SLIDE_SPEED = 10.6;
const SLIDE_TIME = 1.1;
/** Tactical sprint: how long one tap of the sprint key lasts, and how long the weapon takes to come back out. */
const TAC_TIME = 10;
const TAC_RAISE = 0.16;
/** How quickly a slide on flat ground loses speed (m/s each second). */
const SLIDE_DECEL = 3.2;
const PYR_T = 0.34;

/**
 * The wall edits Fortnite allows (each has a real piece): full, doors, windows, the arch, half arches,
 * triangles, half / low / side walls and their door versions. Any other set of tiles is refused.
 */
function wallEditOk(mask: number) {
  return mask === 0b111111111 || mask === ARCH_MASK || (mask !== ARCH_ALT_MASK && !!LOL_WALLS[mask]);
}

function fullMask(kind: BuildKind) {
  // Fortnite grids: walls edit as 3x3 tiles; floors, stairs and cones as 2x2
  return kind === "wall" ? 0b111111111 : 0b1111;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _gunDir = new THREE.Vector3();
const _aimPt = new THREE.Vector3();
const _rayO = new THREE.Vector3();
const _rayD = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _eul = new THREE.Euler();

type RayHit = { t: number; nx: number; ny: number; nz: number; x: number; y: number; z: number };

function rayAabb(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): RayHit | null {
  let t0 = 0;
  let t1 = 48;
  let enx = 0;
  let eny = 0;
  let enz = 0;
  const slabs: [number, number, number, number, 0 | 1 | 2][] = [
    [ox, dx, x0, x1, 0],
    [oy, dy, y0, y1, 1],
    [oz, dz, z0, z1, 2],
  ];
  for (const [o, d, min, max, axis] of slabs) {
    if (Math.abs(d) < 1e-8) {
      if (o < min || o > max) return null;
      continue;
    }
    let ta = (min - o) / d;
    let tb = (max - o) / d;
    let na = -1;
    let nb = 1;
    if (ta > tb) {
      const ts = ta;
      ta = tb;
      tb = ts;
      const ns = na;
      na = nb;
      nb = ns;
    }
    if (ta > t0) {
      t0 = ta;
      enx = 0;
      eny = 0;
      enz = 0;
      if (axis === 0) enx = na;
      else if (axis === 1) eny = na;
      else enz = na;
    }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  if (t0 < 0.08 || t0 > 36) return null;
  return { t: t0, nx: enx, ny: eny, nz: enz, x: ox + dx * t0, y: oy + dy * t0, z: oz + dz * t0 };
}
const _m = new THREE.Matrix4();
const _mw = new THREE.Matrix4();
const _mr = new THREE.Matrix4();
const _ml = new THREE.Matrix4();
const _ms = new THREE.Matrix4();

function smoothstep(a: number, b: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}


function angDelta(a: number, b: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function faceBox(thin: "y" | "z") {
  return tileBox(thin, 0, 0, 1, 1);
}

function tileBox(axis: "y" | "z", u0: number, v0: number, u1: number, v1: number) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const big = axis === "z" ? [4, 5] : [2, 3];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (big.includes(f)) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
      } else uv.setXY(i, 0.02, 0.5);
    }
  }
  uv.needsUpdate = true;
  return g;
}

function pushTri(
  pos: number[],
  nor: number[],
  uv: number[],
  a: number[],
  b: number[],
  c: number[],
  ua: number[],
  ub: number[],
  uc: number[],
  inside?: number[],
) {
  const ax = b[0]! - a[0]!;
  const ay = b[1]! - a[1]!;
  const az = b[2]! - a[2]!;
  const bx = c[0]! - a[0]!;
  const by = c[1]! - a[1]!;
  const bz = c[2]! - a[2]!;
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  if (inside) {
    const mx = (a[0]! + b[0]! + c[0]!) / 3 - inside[0]!;
    const my = (a[1]! + b[1]! + c[1]!) / 3 - inside[1]!;
    const mz = (a[2]! + b[2]! + c[2]!) / 3 - inside[2]!;
    if (nx * mx + ny * my + nz * mz < 0) {
      pushTri(pos, nor, uv, a, c, b, ua, uc, ub);
      return;
    }
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;
  const pts = [a, b, c];
  const uvs = [ua, ub, uc];
  for (let i = 0; i < 3; i++) {
    const p = pts[i]!;
    const u = uvs[i]!;
    pos.push(p[0]!, p[1]!, p[2]!);
    nor.push(nx, ny, nz);
    uv.push(u[0]!, u[1]!);
  }
}

function geoFrom(pos: number[], nor: number[], uv: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * One quarter of a stair piece, built as real steps like Fortnite's stairs (4 steps per quarter, 8 per piece)
 * with a sloped underside. Tile bit = row * 2 + col; row climbs toward +z, col runs across the width.
 * Treads sit at the slope height of each step's middle, so walking on the smooth collision slope lines up.
 */
function rampTile(col: number, row: number) {
  const hw = CELL / 2;
  const x0 = -CELL / 2 + col * hw;
  const x1 = x0 + hw;
  const z0 = -CELL / 2 + row * hw;
  const z1 = z0 + hw;
  const STEPS = 4;
  const dz = hw / STEPS;
  const THICK = 0.42;
  const slope = (z: number) => ((z + CELL / 2) / CELL) * CELL_H;
  const under0 = Math.max(0.02, slope(z0) - THICK);
  const under1 = Math.max(0.02, slope(z1) - THICK);
  const under = (z: number) => under0 + ((z - z0) / (z1 - z0)) * (under1 - under0);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const xm = (x0 + x1) / 2;
  const trim = [0.02, 0.5];
  const u0 = 0.06 + ((x0 + CELL / 2) / CELL) * 0.88;
  const u1 = 0.06 + ((x1 + CELL / 2) / CELL) * 0.88;
  const quad = (a: number[], b: number[], c: number[], d: number[], inside: number[], ua: number[], ub: number[], uc: number[], ud: number[]) => {
    pushTri(pos, nor, uv, a, b, c, ua, ub, uc, inside);
    pushTri(pos, nor, uv, a, c, d, ua, uc, ud, inside);
  };
  let prevH = 0.02;
  for (let k = 0; k < STEPS; k++) {
    const za = z0 + k * dz;
    const zb = za + dz;
    const h = slope((za + zb) / 2);
    const lo = row === 0 && k === 0 ? 0.02 : Math.max(under(za), h - dz);
    const va = 0.06 + ((za + CELL / 2) / CELL) * 0.88;
    const vb = 0.06 + ((zb + CELL / 2) / CELL) * 0.88 - 0.02;
    quad([x0, h, za], [x1, h, za], [x1, h, zb], [x0, h, zb], [xm, h - 1, (za + zb) / 2], [u0, va], [u1, va], [u1, vb], [u0, vb]);
    // risers show the same planks as the treads (like the walls and floors)
    if (h - lo > 0.01) quad([x0, lo, za], [x1, lo, za], [x1, h, za], [x0, h, za], [xm, (lo + h) / 2, za + 1], [u0, 0.42], [u1, 0.42], [u1, 0.5], [u0, 0.5]);
    const ba = Math.min(under(za), h - 0.04);
    const bb = Math.min(under(zb), h - 0.04);
    for (const [x, dir] of [
      [x0, 1],
      [x1, -1],
    ] as const) {
      quad([x, ba, za], [x, bb, zb], [x, h, zb], [x, h, za], [x + dir, (ba + h) / 2, (za + zb) / 2], trim, trim, trim, trim);
    }
    prevH = h;
  }
  const endLo = under(z1);
  if (prevH - endLo > 0.01) quad([x0, endLo, z1], [x1, endLo, z1], [x1, prevH, z1], [x0, prevH, z1], [xm, (endLo + prevH) / 2, z1 - 1], trim, trim, trim, trim);
  quad([x0, under0, z0], [x1, under0, z0], [x1, under1, z1], [x0, under1, z1], [xm, (under0 + under1) / 2 + 1, (z0 + z1) / 2], [u0, 0.1], [u1, 0.1], [u1, 0.9], [u0, 0.9]);
  // stringer: a light frame beam along the stairs' outer edge, the same trim the walls and floors have
  const beam = [0.5, 0.975];
  const sx = col === 0 ? x0 : x1;
  const ix = col === 0 ? x0 + 0.2 : x1 - 0.2;
  const top = (z: number) => slope(z) + 0.14;
  const bot = (z: number) => Math.max(0.02, slope(z) - 0.42);
  const out = col === 0 ? -1 : 1;
  const xo = sx + out * 0.03;
  quad([xo, top(z0), z0], [ix, top(z0), z0], [ix, top(z1), z1], [xo, top(z1), z1], [(xo + ix) / 2, top((z0 + z1) / 2) - 1, (z0 + z1) / 2], beam, beam, beam, beam);
  quad([xo, bot(z0), z0], [xo, bot(z1), z1], [xo, top(z1), z1], [xo, top(z0), z0], [xo - out, (top(z0) + bot(z0)) / 2, (z0 + z1) / 2], beam, beam, beam, beam);
  quad([ix, bot(z0), z0], [ix, bot(z1), z1], [ix, top(z1), z1], [ix, top(z0), z0], [ix + out, (top(z0) + bot(z0)) / 2, (z0 + z1) / 2], beam, beam, beam, beam);
  quad([xo, bot(z0), z0], [ix, bot(z0), z0], [ix, bot(z1), z1], [xo, bot(z1), z1], [(xo + ix) / 2, bot((z0 + z1) / 2) + 1, (z0 + z1) / 2], beam, beam, beam, beam);
  if (row === 1) quad([xo, bot(z1), z1], [ix, bot(z1), z1], [ix, top(z1), z1], [xo, top(z1), z1], [(xo + ix) / 2, (top(z1) + bot(z1)) / 2, z1 - 1], beam, beam, beam, beam);
  return geoFrom(pos, nor, uv);
}

/**
 * Roof / cone: a hollow wooden pyramid shell, split into four quarters (bit = qz * 2 + qx).
 * Quarter bit 0 is -x/-z, bit 1 is +x/-z, bit 2 is -x/+z, bit 3 is +x/+z.
 */
function pyramidGeo(mask = 0b1111) {
  const H = PYR_H;
  const a = CELL / 2;
  const k = 1 - PYR_T / H;
  const d = a * k;
  const yb = 0.02;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const top = [0.55, 0.08];
  const left = [0.22, 0.92];
  const right = [0.94, 0.92];
  const trim = [0.05, 0.5];
  const cen = (p: number[], q: number[], r: number[]) => [(p[0]! + q[0]! + r[0]!) / 3, (p[1]! + q[1]! + r[1]!) / 3, (p[2]! + q[2]! + r[2]!) / 3];
  for (let q = 0; q < 4; q++) {
    if ((mask & (1 << q)) === 0) continue;
    const sx = q % 2 === 0 ? -1 : 1;
    const sz = q < 2 ? -1 : 1;
    const O = [0, H, 0];
    const e1 = [sx * a, yb, 0];
    const e2 = [sx * a, yb, sz * a];
    const e3 = [0, yb, sz * a];
    const I = [0, H * k, 0];
    const i1 = [sx * d, yb, 0];
    const i2 = [sx * d, yb, sz * d];
    const i3 = [0, yb, sz * d];
    const mid = [sx * a * 0.3, H * 0.18, sz * a * 0.3];
    pushTri(pos, nor, uv, O, e1, e2, top, left, right, mid);
    pushTri(pos, nor, uv, O, e2, e3, top, left, right, mid);
    pushTri(pos, nor, uv, I, i1, i2, top, left, right, cen(O, e1, e2));
    pushTri(pos, nor, uv, I, i2, i3, top, left, right, cen(O, e2, e3));
    const sideZ = [sx * a * 0.5, H * 0.3, sz * 1];
    pushTri(pos, nor, uv, O, e1, i1, trim, trim, trim, sideZ);
    pushTri(pos, nor, uv, O, i1, I, trim, trim, trim, sideZ);
    const sideX = [sx * 1, H * 0.3, sz * a * 0.5];
    pushTri(pos, nor, uv, O, e3, i3, trim, trim, trim, sideX);
    pushTri(pos, nor, uv, O, i3, I, trim, trim, trim, sideX);
    const above = [sx * a * 0.7, H, sz * a * 0.7];
    pushTri(pos, nor, uv, e1, e2, i2, trim, trim, trim, above);
    pushTri(pos, nor, uv, e1, i2, i1, trim, trim, trim, above);
    pushTri(pos, nor, uv, e2, e3, i3, trim, trim, trim, above);
    pushTri(pos, nor, uv, e2, i3, i2, trim, trim, trim, above);
  }
  return geoFrom(pos, nor, uv);
}

/** Flat-shaded overlay that hugs the outer surface of one roof quarter, used by the edit grid. */
function pyramidCellGeo(q: number) {
  const H = PYR_H + 0.07;
  const a = CELL / 2;
  const sx = q % 2 === 0 ? -1 : 1;
  const sz = q < 2 ? -1 : 1;
  const yb = 0.09;
  const O = [0, H, 0];
  const e1 = [sx * a, yb, 0];
  const e2 = [sx * a, yb, sz * a];
  const e3 = [0, yb, sz * a];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...O, ...e1, ...e2, ...O, ...e2, ...e3], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0.5, 0.5, 0, 0, 1, 0, 0.5, 0.5, 1, 0, 1, 1], 2));
  return g;
}

function makeLabel(text: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  if (!g) return new THREE.Sprite();
  g.font = "800 28px Nunito, sans-serif";
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.fillRect(24, 8, 208, 48);
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(2.6, 0.65, 1);
  return sp;
}

function raySphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, rad: number) {
  const lx = cx - ox;
  const ly = cy - oy;
  const lz = cz - oz;
  const t = lx * dx + ly * dy + lz * dz;
  if (t < 0) return null;
  const px = ox + dx * t;
  const py = oy + dy * t;
  const pz = oz + dz * t;
  const dist2 = (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2;
  if (dist2 > rad * rad) return null;
  return t;
}

/** Swap Math.random for a seeded generator (so every player in an online match rolls the same world); returns the undo. */
function seedRandom(seed: number) {
  const orig = Math.random;
  let st = seed >>> 0;
  Math.random = () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = st;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    Math.random = orig;
  };
}

/** An online match: who is in it, whose browser runs the bots, and the link to the other players. */
export type NetLink = {
  start: MatchStart;
  myId: string;
  /** This browser runs the bots, the storm and the drop ship. */
  host: boolean;
  send: (m: GameMsg, o?: { to?: string; unreliable?: boolean }) => void;
  onMessage: (fn: (from: string, m: GameMsg) => void) => () => void;
};

export function mountMatch(
  canvas: HTMLCanvasElement,
  opts: {
    modeId: string;
    skinId: string;
    pickaxeId: string;
    backpackId: string;
    gliderId?: string;
    getSettings: () => Settings;
    pad: PadInput;
    onHud: (h: HudState) => void;
    onEnd: (r: MatchResult) => void;
    onPause: () => void;
    /** Battle royale: bots filling the empty slots after matchmaking (default 15). */
    bots?: number;
    /** Battle royale duos: you and a teammate (a bot unless a friend is in your party) against teams of two. */
    duos?: boolean;
    /** Playing online with other people (party or matchmaking). */
    net?: NetLink;
    /** Battle royale: seconds on the spawn island before the drop ship leaves (default 60, 0 = straight to the ship). */
    pregame?: number;
    /** 1v1 / Box Fight offline: play against the rival bot. */
    rival?: boolean;
    /** The backpack (inventory) screen opened or closed (I key / Escape). */
    onBag?: (open: boolean) => void;
    onEmotes?: (open: boolean) => void;
    /** The chat key was pressed (match chat with the other players; only set when there are some). */
    onChat?: () => void;
    /** What's on the emote wheel: equipped emote ids, then stickers as `sticker:<id>`. */
    ownedEmotes?: () => string[];
  },
) {
  const mode: ModeDef = modeById(opts.modeId);
  /* online play state (the rest of the online code is further down) */
  const net = opts.net ?? null;
  /** Runs the bots, storm and drop ship (always true offline). Becomes true if the host leaves. */
  let isHost = !net || net.host;
  const myStart = net ? (net.start.players.find((p) => p.id === net.myId) ?? null) : null;
  /** Applying a change that came from another player (so it isn't sent back out). */
  let netApplying = false;
  let netSeq = 0;
  const netTag = net ? net.myId.slice(-4) : "L";
  /** Tracers of the shot being fired, collected to send to the other players. */
  let netShotBuf: number[][] | null = null;
  /** The id a spilled item gets when it was spilled by another player. */
  let netSpillUid: string | null = null;
  /** Who gets credit when the host applies a hit from another player on a bot. */
  let netBy: { id: string; name: string } | null = null;
  /** Battle royale: watching other players after you're out. */
  let spectating = false;
  let specTarget: Actor | null = null;
  let specYaw = 0;
  let killerName = "";
  /** 1v1 online: the host spawns on the usual side, the guest on the far side. */
  const duelSide = net && !net.host && (mode.id === "duel" || mode.id === "boxfight") ? -1 : 1;
  const freeBuildNet = !!net && mode.id === "freebuild";
  const audio: AudioBus = createAudio();
  const settings0 = opts.getSettings();
  // no music in any mode (sound effects only)
  audio.setVolumes(settings0.master, 0, settings0.sfx);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !settings0.potatoGraphics && settings0.quality !== "low",
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = settings0.potatoGraphics ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  let exposureBase = 1.05;
  renderer.shadowMap.enabled = !settings0.potatoGraphics && settings0.shadows && settings0.quality !== "low";
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x8ec8f2);
  // checking every shader's compile log costs a long stall each time a new material first shows up
  // (getProgramInfoLog blocks until the GPU driver is done); the shaders are three.js's own and known good
  renderer.debug.checkShaderErrors = /[?&]shadercheck=1/.test(location.search);

  const scene = new THREE.Scene();
  const fogFar = settings0.potatoGraphics ? 75 : settings0.renderDistance === "low" ? 90 : settings0.renderDistance === "high" ? 210 : 150;
  scene.fog = new THREE.Fog(0x7ec8f6, fogFar * 0.72, fogFar);
  scene.background = new THREE.Color(0x4aa4f0);
  const skyParts = addSky(scene);

  const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 280);
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4e9a40, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6dc, 1.45);
  sun.position.set(48, 90, 26);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(settings0.quality === "high" ? 2048 : 1024, settings0.quality === "high" ? 2048 : 1024);
  sun.shadow.camera.left = -26;
  sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26;
  sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x9ec4ff, 0.38);
  fill.position.set(-28, 18, -22);
  scene.add(fill);
  const woodMap = makeWoodMap();
  const grassMap = makeGrassMap();
  const sandMap = makeSandMap();

  const map = mode.map;
  const island: Island | null = map === "island" ? buildIsland({ lite: settings0.quality === "low" }) : null;
  /** Battle royale duos: teams of two, knocked down instead of eliminated while a teammate is still up. */
  const squads = !!island && !!opts.duos;
  /** Teams matter: no friendly fire, bots leave teammates alone, a wiped team is out. */
  const teamPlay = mode.teams || squads;
  /** Seconds a teammate has to hold interact to get a knocked teammate back up. */
  const REVIVE_TIME = 5;
  /** Battle royale warm-up: seconds left on the spawn island before everyone boards the drop ship (0 = over). */
  let preT = island ? Math.max(0, opts.pregame ?? 60) : 0;
  const spawnIsle = island && preT > 0 ? buildSpawnIsland() : null;
  /** 1v1 Build Fights: round score, the pre-round freeze and the pause after a round is decided. */
  /** Free Build: the build arena with no rival, no rounds and endless mats (falling off puts you back). */
  const freeBuild = mode.id === "freebuild";
  /** 1v1 Box Fight: each player starts boxed in, in a small zone, with limited materials. */
  const boxFight = mode.id === "boxfight";
  /** Half the size of the area you can move and build in on the 1v1 map (Box Fight's zone is much smaller). */
  const fightHalf = boxFight ? 15 : ARENA_HALF;
  // Box Fight is indoors: the hall's walls meet the roof here (builds stop a level below it)
  // (lowered from 17 / 23 m: the roof felt too far up)
  const HALL_EAVE = 14;
  const HALL_RIDGE = 19.5;
  /** Where the two 1v1 players start (Box Fight: the middle of a square each, 15 m apart in a 30 m zone). */
  const SPAWN_X = boxFight ? CELL / 2 : 0;
  const SPAWN_Z = boxFight ? CELL * 1.5 : ARENA_SPAWN;
  /**
   * Where the 1v1 player on `side` (1 or -1) starts, and the way they face (toward the other one): x, z, yaw.
   * Box Fight puts the two of you on the hall's long sides (by the window walls), 15 m apart across the middle.
   */
  function spawnSpot(side: number): [number, number, number] {
    if (boxFight) return [SPAWN_Z * side, SPAWN_X, side > 0 ? Math.PI / 2 : -Math.PI / 2];
    return [SPAWN_X, SPAWN_Z * side, side > 0 ? 0 : Math.PI];
  }
  /** Box Fight: seconds the barrier down the middle of the hall stays up at the start of each round. */
  const BARRIER_TIME = 10;
  // (Box Fight has no frozen countdown: you move and build on your side while the barrier is up)
  const duel = map === "duel" && !freeBuild ? { you: 0, them: 0, round: 1, freeze: boxFight ? 0 : 3.2, over: 0, lastWin: false, barrier: boxFight ? BARRIER_TIME : 0 } : null;
  /** Box Fight's barrier runs down the middle of the hall (x = 0), blocking players, shots and the pickaxe. */
  const barrierUp = () => !!duel && duel.barrier > 0 && duel.over <= 0;
  // drivable cars parked around the island
  const vehicles: Vehicle[] = [];
  let driving: Vehicle | null = null;
  let lookIdle = 0;
  const runOverCd = new Map<Actor, number>();
  // (no cars online: they aren't kept in step between players yet)
  if (island && !net)
    for (const sp of island.vehicles) {
      const v = spawnVehicle(sp);
      if (!v) continue;
      vehicles.push(v);
      scene.add(v.group);
    }
  let islandFog = 300;
  /** The island's instanced prop chunks (trees, rocks, props), switched off when out past the fog. */
  const propChunks: THREE.InstancedMesh[] = [];
  let chunkT = 0;
  let stormFogK = 0;
  const skyFogColor = new THREE.Color(CHRISTMAS ? 0xd6e2ec : 0x8fcff5);
  const stormFogColor = new THREE.Color(0x8a4fd0);
  if (island) {
    island.group.traverse((o) => {
      if (o.userData.propChunk) propChunks.push(o as THREE.InstancedMesh);
    });
    // big open island: see much further, and let the sky dome follow the camera
    // (the fog is where drawing stops: nearer fog is the biggest single saving on slower computers)
    const far = settings0.potatoGraphics ? 115 : settings0.renderDistance === "low" ? 160 : settings0.renderDistance === "high" ? 380 : 230;
    islandFog = far;
    scene.fog = new THREE.Fog(skyFogColor.getHex(), far * 0.4, far);
    camera.far = 1600;
    camera.updateProjectionMatrix();
    // warmer, brighter daylight for the island
    hemi.color.set(0xdcefff);
    hemi.groundColor.set(0x6f9a5c);
    hemi.intensity = 1.25;
    sun.color.set(0xfff0d2);
    sun.intensity = 1.75;
    renderer.toneMappingExposure = 1.1;
    exposureBase = 1.1;
    if (CHRISTMAS) winterLight(1.0);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -34;
    sun.shadow.camera.right = sun.shadow.camera.top = 34;
    sun.shadow.camera.updateProjectionMatrix();
    skyParts.sky.scale.setScalar(3.4);
    skyParts.clouds.scale.set(2.7, 2.1, 2.7);
    skyParts.sunDisc.position.multiplyScalar(3.2);
    skyParts.sunDisc.scale.setScalar(2.4);
  } else if (map === "duel") {
    // 1v1: see out to the mountains round the Creative island
    scene.fog = new THREE.Fog(0x9fd6f7, 260, 900);
    camera.far = 1100;
    camera.updateProjectionMatrix();
    hemi.color.set(0xdcefff);
    hemi.groundColor.set(0x6f9a5c);
    hemi.intensity = 1.2;
    sun.color.set(0xfff0d2);
    sun.intensity = 1.7;
    renderer.toneMappingExposure = 1.08;
    exposureBase = 1.08;
    if (CHRISTMAS) {
      scene.fog = new THREE.Fog(0xdde7ef, 220, 900);
      winterLight(0.98);
    }
    skyParts.sky.scale.setScalar(3.4);
    skyParts.clouds.scale.set(3.2, 2.6, 3.2);
    skyParts.sunDisc.position.multiplyScalar(3.2);
    skyParts.sunDisc.scale.setScalar(2.4);
  }

  /** Christmas daylight: a cool winter sun, light bouncing up off the snow, a touch less exposure so it doesn't glare. */
  function winterLight(exposure: number) {
    hemi.color.set(0xe4eef8);
    hemi.groundColor.set(0xc3d0dc);
    sun.color.set(0xfff1e0);
    renderer.toneMappingExposure = exposure;
    exposureBase = exposure;
  }
  // falling snow round the camera (Box Fight's hall has its own, under its roof)
  const snowfall = CHRISTMAS && !boxFight && !settings0.potatoGraphics ? makeSnowfall(settings0.quality === "low" ? 700 : 1600, 46, 30) : null;
  if (snowfall) scene.add(snowfall.points);

  /**
   * Box Fight's roof: the underside of its rafters at x (it slopes up from the long walls to the ridge down the
   * middle, so there's more room under it in the middle of the hall).
   */
  function hallCeil(x: number) {
    return HALL_EAVE + (HALL_RIDGE - HALL_EAVE) * Math.max(0, 1 - Math.abs(x) / fightHalf) - 0.55;
  }
  /** Box Fight: builds go right up to the roof (and may run up into it). */
  function fitsUnderRoof(kind: BuildKind, ix: number, iz: number, rot: number, base: number) {
    let xa = ix * CELL;
    let xb = (ix + 1) * CELL;
    if (kind === "wall") {
      const [ex, , er] = wallEdge(ix, iz, rot);
      xa = ex * CELL;
      xb = er === 0 ? (ex + 1) * CELL : xa;
    }
    const low = Math.min(hallCeil(xa), hallCeil(xb));
    // (a piece may run up into the roof - the roof hides the rest - as long as it starts under it: up by the roof you
    // can still put walls, stairs and cones round you at your level, and a floor anywhere under the roof)
    if (kind === "floor") return base <= low + 0.05;
    return base <= low - 1;
  }

  /**
   * Box Fight: nobody gets out of the hall, whatever the glitch - not through the walls, not up past the roof
   * (it isn't solid to the movement code), not down through the floor, and never with a broken position
   * (NaN from a bad push). Anything out of bounds is put back inside; anything impossible goes back to spawn.
   */
  function keepInHall(a: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, home?: [number, number]) {
    const lim = fightHalf - 0.45;
    // (feet as high as your head allows under the sloping roof)
    const top = hallCeil(a.x) - 1.8;
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(a.z) || a.y < -3 || Math.abs(a.x) > fightHalf + 3 || Math.abs(a.z) > fightHalf + 3 || a.y > HALL_RIDGE) {
      a.x = home ? home[0] : spawnSpot(duelSide)[0];
      a.z = home ? home[1] : spawnSpot(duelSide)[1];
      a.y = 0;
      a.vx = a.vy = a.vz = 0;
      return;
    }
    if (Math.abs(a.x) > lim) {
      a.x = Math.sign(a.x) * lim;
      a.vx = 0;
    }
    if (Math.abs(a.z) > lim) {
      a.z = Math.sign(a.z) * lim;
      a.vz = 0;
    }
    // the roof: your head bumps it (jumping stops there); only a glitch that puts you well into it moves you
    // back down (standing on a build right under the low edge of the roof is fine)
    if (a.y > top) {
      if (a.vy > 0) a.vy = 0;
      if (a.y > top + 0.7) a.y = top + 0.7;
    }
    if (a.y < 0) {
      a.y = 0;
      if (a.vy < 0) a.vy = 0;
    }
  }

  function groundHeight(x: number, z: number) {
    if (island) {
      if (preT > 0) {
        const h = spawnHeight(x, z);
        if (h !== null) return h;
      }
      return island.height(x, z);
    }
    // 1v1 arena: a floating deck, the void all around
    return Math.abs(x) > ARENA_HALF || Math.abs(z) > ARENA_HALF ? -60 : 0;
  }

  const groundMeshes: THREE.Object3D[] = [];
  const arena = map === "duel" ? buildArena({ practice: freeBuild, lite: settings0.quality === "low" }) : null;
  if (island) scene.add(island.group);
  if (spawnIsle) scene.add(spawnIsle.group);
  else if (arena) {
    scene.add(arena.group);
    groundMeshes.push(arena.floor);
  }

  /* ---------- island static collision (boxes + ramps in an 8 m grid) ---------- */
  const SG = 8;
  const sgrid = new Map<number, StaticBox[]>();
  const rgrid = new Map<number, StaticRamp[]>();
  const skey = (ix: number, iz: number) => (ix + 512) * 1024 + (iz + 512);
  function gridAdd<T extends { minX: number; maxX: number; minZ: number; maxZ: number }>(g: Map<number, T[]>, b: T) {
    for (let ix = Math.floor(b.minX / SG); ix <= Math.floor(b.maxX / SG); ix++)
      for (let iz = Math.floor(b.minZ / SG); iz <= Math.floor(b.maxZ / SG); iz++) {
        const k = skey(ix, iz);
        const arr = g.get(k);
        if (arr) arr.push(b);
        else g.set(k, [b]);
      }
  }
  if (island) {
    for (const b of island.boxes) gridAdd(sgrid, b);
    for (const r of island.ramps) gridAdd(rgrid, r);
  }
  const boxesAt = (x: number, z: number) => sgrid.get(skey(Math.floor(x / SG), Math.floor(z / SG)));
  const rampsAt = (x: number, z: number) => rgrid.get(skey(Math.floor(x / SG), Math.floor(z / SG)));

  /** Highest static walkable surface (box top or ramp) at (x, z) no higher than feet + 0.6. */
  function staticTop(x: number, z: number, feet: number, ignoreSmall = false) {
    let best = -Infinity;
    const bs = boxesAt(x, z);
    if (bs)
      for (const b of bs) {
        if (b.dead || x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
        if (ignoreSmall && b.maxX - b.minX < 0.75 && b.maxZ - b.minZ < 0.75 && b.maxY - b.minY < 1.4) continue;
        if (b.maxY <= feet + 0.6 && b.maxY > best) best = b.maxY;
      }
    const rs = rampsAt(x, z);
    if (rs)
      for (const r of rs) {
        if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) continue;
        if (r.seg) {
          const s = r.seg;
          const ex = s.bx - s.ax;
          const ez = s.bz - s.az;
          const l2 = ex * ex + ez * ez || 1;
          const ts = ((x - s.ax) * ex + (z - s.az) * ez) / l2;
          if (ts < -0.03 || ts > 1.03) continue;
          if (Math.abs((x - s.ax) * ez - (z - s.az) * ex) / Math.sqrt(l2) > s.hw) continue;
          const hs = r.y0 + (r.y1 - r.y0) * Math.max(0, Math.min(1, ts));
          if (hs <= feet + 0.6 && hs > best) best = hs;
          continue;
        }
        let t = r.axis === "x" ? (x - r.minX) / Math.max(0.01, r.maxX - r.minX) : (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ);
        if (r.dir < 0) t = 1 - t;
        const h = r.y0 + (r.y1 - r.y0) * t;
        if (h <= feet + 0.6 && h > best) best = h;
      }
    return best;
  }

  function staticBlocked(x: number, z: number, y0: number, y1: number, r: number, ignoreSmall = false) {
    const seen = new Set<number>();
    for (const [cx, cz] of [
      [x - r, z - r],
      [x + r, z - r],
      [x - r, z + r],
      [x + r, z + r],
    ] as const) {
      const k = skey(Math.floor(cx / SG), Math.floor(cz / SG));
      if (seen.has(k)) continue;
      seen.add(k);
      const bs = sgrid.get(k);
      if (!bs) continue;
      for (const b of bs) {
        if (b.dead || b.maxY < y0 || b.minY > y1) continue;
        // cars roll over mailboxes, hydrants and the like
        if (ignoreSmall && b.maxX - b.minX < 0.75 && b.maxZ - b.minZ < 0.75 && b.maxY - b.minY < 1.4) continue;
        const nx = Math.max(b.minX, Math.min(x, b.maxX));
        const nz = Math.max(b.minZ, Math.min(z, b.maxZ));
        if ((nx - x) ** 2 + (nz - z) ** 2 < r * r) return true;
      }
    }
    return false;
  }

  function slab(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: StaticBox, tMax: number) {
    let t0 = 0;
    let t1 = tMax;
    const o = [ox, oy, oz];
    const d = [dx, dy, dz];
    const lo = [b.minX, b.minY, b.minZ];
    const hi = [b.maxX, b.maxY, b.maxZ];
    for (let i = 0; i < 3; i++) {
      const di = d[i]!;
      if (Math.abs(di) < 1e-9) {
        if (o[i]! < lo[i]! || o[i]! > hi[i]!) return null;
        continue;
      }
      let ta = (lo[i]! - o[i]!) / di;
      let tb = (hi[i]! - o[i]!) / di;
      if (ta > tb) [ta, tb] = [tb, ta];
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return null;
    }
    return t0 > 0.02 ? t0 : null;
  }

  /** Ray against island boxes and terrain. Returns the nearest hit within `range`. */
  function rayStatic(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number, seeThrough = false): { t: number; x: number; y: number; z: number; box: StaticBox | null } | null {
    if (!island) return null;
    let bestT = range;
    let bestBox: StaticBox | null = null;
    const tested = new Set<StaticBox>();
    const step = SG * 0.5;
    let lastKey = -1;
    for (let t = 0; t <= range + step; t += step) {
      const tt = Math.min(t, range);
      const k = skey(Math.floor((ox + dx * tt) / SG), Math.floor((oz + dz * tt) / SG));
      if (k === lastKey) continue;
      lastKey = k;
      const bs = sgrid.get(k);
      if (!bs) continue;
      for (const b of bs) {
        if (b.dead || tested.has(b) || (seeThrough && b.glass)) continue;
        tested.add(b);
        const hit = slab(ox, oy, oz, dx, dy, dz, b, bestT);
        if (hit != null && hit < bestT) {
          bestT = hit;
          bestBox = b;
        }
      }
    }
    // terrain: march then bisect
    let prev = 0;
    for (let t = 0.6; t < bestT; t += 1.2) {
      const x = ox + dx * t;
      const z = oz + dz * t;
      if (oy + dy * t < island.height(x, z)) {
        let a = prev;
        let b = t;
        for (let i = 0; i < 6; i++) {
          const m = (a + b) / 2;
          if (oy + dy * m < island.height(ox + dx * m, oz + dz * m)) b = m;
          else a = m;
        }
        bestT = b;
        bestBox = null;
        return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT, box: null };
      }
      prev = t;
    }
    if (bestT >= range) return null;
    return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT, box: bestBox };
  }

  const skin = skinById(opts.skinId);
  const pick = gearById(opts.pickaxeId);
  // back blings were removed from the game: nobody wears one
  const pack = gearById("none-pack");
  const playerRig = createCharacter(skin, pack, pick);
  scene.add(playerRig.group);

  const trees: { x: number; y: number; z: number; hp: number; mesh: { visible: boolean } }[] = [];


  const SLOT = 700;
  /** Most build pieces in the world at once. */
  const PIECE_CAP = 600;
  const wallGeos = Array.from({ length: 9 }, (_, bit) => {
    const tx = bit % 3;
    const ty = Math.floor(bit / 3);
    return atlasUV(tileBox("z", tx / 3, ty / 3, (tx + 1) / 3, (ty + 1) / 3), ATLAS_WALL);
  });
  const floorGeos = Array.from({ length: 4 }, (_, bit) => {
    const tx = bit % 2;
    const tz = bit >> 1;
    return atlasUV(tileBox("y", tx / 2, tz / 2, (tx + 1) / 2, (tz + 1) / 2), ATLAS_FLAT);
  });
  const wallFullGeo = atlasUV(tileBox("z", 0, 0, 1, 1), ATLAS_WALL);
  const floorFullGeo = atlasUV(tileBox("y", 0, 0, 1, 1), ATLAS_FLAT);
  const rampGeos = [rampTile(0, 0), rampTile(1, 0), rampTile(0, 1), rampTile(1, 1)].map((g) => atlasUV(g, ATLAS_FLAT));
  const pyrGeo = atlasUV(pyramidGeo(0b1111), ATLAS_FLAT);
  const pyrGeos = [0, 1, 2, 3].map((q) => atlasUV(pyramidGeo(1 << q), ATLAS_FLAT));
  // the 1v1.LOL pieces for plain (unedited) builds, in piece space
  const LZ = -CELL / 2 + TH / 2;
  const lolWallFull = lolWallGeo(LOL_WALLS[0b111111111]!, LZ);
  const lolFloorFull = lolFloorGeo({ name: "Floor_New", rot: 0 }, TH);
  const lolRampFull = lolStairGeo(LOL_RAMP);
  /**
   * A solid sloped backing just under the stairs' planks, the full width of the square: closes the slits
   * between the planks and along the stairs' edges, so no ground shows through next to a wall.
   */
  const rampBacking = (() => {
    const h = CELL / 2;
    const yAt = (z: number) => ((z + h) / CELL) * CELL_H - 0.08;
    const pos = [-h, yAt(-h), -h, h, yAt(h), h, h, yAt(-h), -h, -h, yAt(-h), -h, -h, yAt(h), h, h, yAt(h), h];
    const ny = CELL / Math.hypot(CELL, CELL_H);
    const nz = -CELL_H / Math.hypot(CELL, CELL_H);
    const nor: number[] = [];
    for (let i = 0; i < 6; i++) nor.push(0, ny, nz);
    const uv: number[] = [];
    for (let i = 0; i < 6; i++) uv.push(0.86, 0.12);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return g;
  })();
  const lolConeFull = lolConeGeo({ name: "Pyramid_New", rot: 0 });

  type MeshSet = {
    wall: THREE.InstancedMesh;
    floor: THREE.InstancedMesh;
    walls: THREE.InstancedMesh[];
    floors: THREE.InstancedMesh[];
    ramps: THREE.InstancedMesh[];
    pyrs: THREE.InstancedMesh[];
  };
  /** Instance slot -> piece index, per instanced mesh. Rebuilt every rebuild(). */
  const meshRefs = new Map<THREE.Object3D, number[]>();
  const buildMeshes: THREE.InstancedMesh[] = [];
  function addIM(geo: THREE.BufferGeometry, material: THREE.Material, holo = false) {
    const m = new THREE.InstancedMesh(geo, material, SLOT);
    m.count = 0;
    m.visible = false;
    m.frustumCulled = false;
    m.castShadow = !holo;
    m.receiveShadow = !holo;
    if (holo) m.renderOrder = 2;
    scene.add(m);
    buildMeshes.push(m);
    meshRefs.set(m, []);
    return m;
  }
  const holoMaterial = (map: THREE.Texture) =>
    new THREE.MeshLambertMaterial({
      map,
      color: 0xe6f4ff,
      emissive: 0x7fb6e6,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  const solidSets = {} as Record<BuildMat, MeshSet>;
  const solidMats = {} as Record<BuildMat, { wall: THREE.Material; flat: THREE.Material }>;
  const holoSets = {} as Record<BuildMat, MeshSet>;
  const holoWallMaps = {} as Record<BuildMat, THREE.Texture>;
  const holoFlatMaps = {} as Record<BuildMat, THREE.Texture>;
  // same pieces for every material; wood, brick and metal each have their own colours on the atlas
  for (const m of MAT_ORDER) {
    const wallTex = lolTexture(m);
    const flatTex = wallTex;
    const lift = new THREE.Color(1.06, 1.06, 1.06);
    const wm = new THREE.MeshLambertMaterial({ map: wallTex, color: lift });
    const fm = new THREE.MeshLambertMaterial({ map: flatTex, color: lift });
    solidSets[m] = {
      wall: addIM(wallFullGeo, wm),
      floor: addIM(floorFullGeo, fm),
      walls: wallGeos.map((g) => addIM(g, wm)),
      floors: floorGeos.map((g) => addIM(g, fm)),
      ramps: rampGeos.map((g) => addIM(g, fm)),
      pyrs: pyrGeos.map((g) => addIM(g, fm)),
    };
    solidMats[m] = { wall: wm, flat: fm };
    holoWallMaps[m] = wallTex;
    holoFlatMaps[m] = flatTex;
    const hw = holoMaterial(holoWallMaps[m]);
    const hf = holoMaterial(holoFlatMaps[m]);
    holoSets[m] = {
      wall: addIM(wallFullGeo, hw, true),
      floor: addIM(floorFullGeo, hf, true),
      walls: [],
      floors: [],
      ramps: rampGeos.map((g) => addIM(g, hf, true)),
      pyrs: [addIM(pyrGeo, hf, true)],
    };
  }

  /** Edited shapes (doors, arches, triangles, stair paths, cone edits): one instanced mesh per shape and material. */
  const customGeos = new Map<string, THREE.BufferGeometry>();
  const customIMs = new Map<string, THREE.InstancedMesh>();
  function geoCached(key: string, wallTex: boolean, make: () => THREE.BufferGeometry) {
    let g = customGeos.get(key);
    if (!g) {
      g = make();
      // keys starting with L are 1v1.LOL pieces (already on the atlas); the rest are this game's shapes
      if (!key.startsWith("L")) atlasUV(g, wallTex ? ATLAS_WALL : ATLAS_FLAT);
      customGeos.set(key, g);
    }
    return g;
  }
  function customIM(key: string, mat: BuildMat, wallTex: boolean, make: () => THREE.BufferGeometry, holo = false) {
    const k = `${key}|${mat}${holo ? "|h" : ""}`;
    let im = customIMs.get(k);
    if (!im) {
      const g = geoCached(key, wallTex, make);
      im = holo ? addIM(g, holoMaterial(wallTex ? holoWallMaps[mat] : holoFlatMaps[mat]), true) : addIM(g, wallTex ? solidMats[mat].wall : solidMats[mat].flat);
      customIMs.set(k, im);
    }
    return im;
  }

  // build doors: a plank leaf hinged at its left edge (origin at the bottom hinge), in the wood texture
  const DOOR_W = CELL / 3 - 0.08;
  const doorGeo = lolDoorLeafGeo(DOOR_W);
  const doorIMs = {} as Record<BuildMat, THREE.InstancedMesh>;
  for (const m of MAT_ORDER) doorIMs[m] = addIM(doorGeo, new THREE.MeshLambertMaterial({ map: lolTexture(m), color: new THREE.Color(1.06, 1.06, 1.06) }));
  const doorTint: Record<BuildMat, THREE.Color> = { wood: new THREE.Color("#ffffff"), brick: new THREE.Color("#ffffff"), metal: new THREE.Color("#ffffff") };

  /** Solid frame beams shown while a piece is still being constructed (Fortnite builds the frame first). */
  const BEAM_CAP = 900;
  const beamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), BEAM_CAP);
  beamMesh.count = 0;
  beamMesh.visible = false;
  beamMesh.frustumCulled = false;
  beamMesh.castShadow = true;
  scene.add(beamMesh);
  // frame beams in each material's colour
  const beamColor: Record<BuildMat, THREE.Color> = {
    wood: new THREE.Color("#9c7d52"),
    brick: new THREE.Color("#a24a38"),
    metal: new THREE.Color("#a6adb5"),
  };

  /** Debris chunks when builds are hit or broken. */
  const DEBRIS_CAP = 220;
  const debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), DEBRIS_CAP);
  debrisMesh.count = 0;
  debrisMesh.visible = false;
  debrisMesh.frustumCulled = false;
  scene.add(debrisMesh);
  const debrisColor: Record<BuildMat, string[]> = {
    wood: ["#aeb0d4", "#9c9ec8", "#c3c4e2", "#8a8cb8"],
    brick: ["#aeb0d4", "#9c9ec8", "#c3c4e2", "#8a8cb8"],
    metal: ["#aeb0d4", "#9c9ec8", "#c3c4e2", "#8a8cb8"],
  };
  /* dust puffs where a new build meets the ground (1v1.LOL) */
  const puffTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  type Puff = { s: THREE.Sprite; life: number; max: number; vx: number; vy: number; vz: number; s0: number; s1: number };
  const puffs: Puff[] = [];
  for (let i = 0; i < 28; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xe4e2ea, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    sp.renderOrder = 3;
    scene.add(sp);
    puffs.push({ s: sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1 });
  }
  let puffNext = 0;
  function puffAt(x: number, y: number, z: number, out: number) {
    const pf = puffs[puffNext++ % puffs.length]!;
    pf.s.position.set(x, y + 0.25, z);
    const a = Math.random() * Math.PI * 2;
    pf.vx = Math.cos(a) * out;
    pf.vz = Math.sin(a) * out;
    pf.vy = 0.5 + Math.random() * 0.4;
    pf.max = pf.life = 0.55 + Math.random() * 0.2;
    pf.s0 = 0.7 + Math.random() * 0.3;
    pf.s1 = 1.9 + Math.random() * 0.6;
    pf.s.visible = true;
  }
  function buildPuff(kind: BuildKind, ix: number, iz: number, rot: number, base: number) {
    const cx = (ix + 0.5) * CELL;
    const cz = (iz + 0.5) * CELL;
    const yaw = rot * (Math.PI / 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const at = (lx: number, lz: number) => puffAt(cx + lx * c + lz * s, base, cz - lx * s + lz * c, 1.1);
    if (kind === "wall") for (const lx of [-1.9, -0.6, 0.6, 1.9]) at(lx, -CELL / 2 + TH / 2);
    else if (kind === "ramp") for (const lx of [-1.6, 0, 1.6]) at(lx, -CELL / 2 + 0.4);
    else for (const [lx, lz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]] as const) at(lx, lz);
  }
  /* ---------- explosions (cars blowing up): a fireball, a flash of light and a column of smoke ---------- */
  type Boom = { fire: THREE.Mesh; core: THREE.Mesh; smoke: THREE.Mesh; t: number };
  const booms: Boom[] = [];
  const boomGeo = new THREE.IcosahedronGeometry(1, 2);
  function explodeAt(x: number, y: number, z: number) {
    const fire = new THREE.Mesh(boomGeo, new THREE.MeshBasicMaterial({ color: "#ffb13a", transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    const smoke = new THREE.Mesh(boomGeo, new THREE.MeshLambertMaterial({ color: "#2b2b2b", transparent: true, opacity: 0, depthWrite: false }));
    fire.position.set(x, y + 0.8, z);
    smoke.position.set(x, y + 1, z);
    // (a bright white-hot core instead of a real light: adding a light mid-match makes every material
    // recompile, which froze the game for a moment)
    const core = new THREE.Mesh(boomGeo, new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    core.position.copy(fire.position);
    scene.add(fire, core, smoke);
    booms.push({ fire, core, smoke, t: 0 });
    for (let k = 0; k < 10; k++) puffAt(x + (Math.random() - 0.5) * 3, y + 0.3 + Math.random(), z + (Math.random() - 0.5) * 3, 1.6);
    const d = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);
    audio.explode(Math.max(0.08, 1.1 - d / 90));
  }
  function updateBooms(dt: number) {
    for (let i = booms.length - 1; i >= 0; i--) {
      const b = booms[i]!;
      b.t += dt;
      const ft = Math.min(1, b.t / 0.55);
      b.fire.scale.setScalar(0.6 + 4.4 * (1 - (1 - ft) ** 3));
      (b.fire.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - ft);
      (b.fire.material as THREE.MeshBasicMaterial).color.setHSL(0.09 - 0.05 * ft, 1, 0.6 - 0.25 * ft);
      const st = Math.min(1, b.t / 3.2);
      b.smoke.scale.setScalar(1 + 5 * st);
      b.smoke.position.y += dt * 2.2;
      (b.smoke.material as THREE.MeshLambertMaterial).opacity = Math.min(0.55, b.t * 1.5) * (1 - st);
      const ct = Math.min(1, b.t / 0.25);
      b.core.scale.setScalar(0.4 + 2.2 * ct);
      (b.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - ct);
      if (b.t > 3.2) {
        scene.remove(b.fire, b.core, b.smoke);
        (b.fire.material as THREE.Material).dispose();
        (b.core.material as THREE.Material).dispose();
        (b.smoke.material as THREE.Material).dispose();
        booms.splice(i, 1);
      }
    }
  }
  function updatePuffs(dt: number) {
    updateBooms(dt);
    for (const pf of puffs) {
      if (pf.life <= 0) continue;
      pf.life -= dt;
      if (pf.life <= 0) {
        pf.s.visible = false;
        continue;
      }
      const k = 1 - pf.life / pf.max;
      pf.s.position.x += pf.vx * dt;
      pf.s.position.y += pf.vy * dt;
      pf.s.position.z += pf.vz * dt;
      pf.vx *= 1 - Math.min(1, dt * 3);
      pf.vz *= 1 - Math.min(1, dt * 3);
      const sc = pf.s0 + (pf.s1 - pf.s0) * (1 - (1 - k) ** 2);
      pf.s.scale.set(sc, sc, sc);
      (pf.s.material as THREE.SpriteMaterial).opacity = 0.6 * (1 - k) * Math.min(1, k * 8);
    }
  }

  /* pickaxe swing trail: a white arc swept by the head of the pickaxe, fading at its tail (1v1.LOL) */
  const SWING_N = 14;
  const swingPos = new Float32Array(SWING_N * 2 * 3);
  const swingCol = new Float32Array(SWING_N * 2 * 3);
  const swingGeo = new THREE.BufferGeometry();
  swingGeo.setAttribute("position", new THREE.BufferAttribute(swingPos, 3));
  swingGeo.setAttribute("color", new THREE.BufferAttribute(swingCol, 3));
  {
    const idx: number[] = [];
    for (let i = 0; i < SWING_N - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    swingGeo.setIndex(idx);
  }
  const swingMesh = new THREE.Mesh(
    swingGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  swingMesh.frustumCulled = false;
  swingMesh.visible = false;
  swingMesh.renderOrder = 5;
  scene.add(swingMesh);
  const swingPts: { a: THREE.Vector3; b: THREE.Vector3; life: number }[] = [];
  function updateSwingTrail(dt: number) {
    const ud = playerRig.group.userData as { pickA?: THREE.Vector3; pickB?: THREE.Vector3 };
    const u = playerRig.fx.swing;
    for (const p of swingPts) p.life -= dt;
    while (swingPts.length && swingPts[0]!.life <= 0) swingPts.shift();
    // sample the blade through the fast part of the chop
    if (slot === 0 && u >= 0.28 && u <= 0.72 && ud.pickA && ud.pickB && player.alive) {
      swingPts.push({ a: ud.pickA.clone(), b: ud.pickB.clone(), life: 0.16 });
      while (swingPts.length > SWING_N) swingPts.shift();
    }
    const n = swingPts.length;
    if (n < 2) {
      swingMesh.visible = false;
      return;
    }
    for (let i = 0; i < SWING_N; i++) {
      const p = swingPts[Math.min(n - 1, Math.max(0, i - (SWING_N - n)))]!;
      const k = i < SWING_N - n ? 0 : Math.max(0, p.life / 0.16) * ((i - (SWING_N - n) + 1) / n);
      const o = i * 6;
      swingPos[o] = p.a.x;
      swingPos[o + 1] = p.a.y;
      swingPos[o + 2] = p.a.z;
      swingPos[o + 3] = p.b.x;
      swingPos[o + 4] = p.b.y;
      swingPos[o + 5] = p.b.z;
      // bright at the blade's outer edge, fading in toward the handle and along the tail
      const outer = 0.85 * k;
      const inner = 0.15 * k;
      swingCol[o] = swingCol[o + 1] = swingCol[o + 2] = outer;
      swingCol[o + 3] = swingCol[o + 4] = swingCol[o + 5] = inner;
    }
    (swingGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (swingGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    swingGeo.computeBoundingSphere();
    swingMesh.visible = true;
  }

  /* skydive contrails: glowing streaks trailing off your hands and feet while you fall (1v1.LOL / Fortnite) */
  const trailTex = (() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 64;
    const g = c.getContext("2d")!;
    // the bottom of the image (the limb end of the streak) is bright, fading out toward the top (the far end)
    const gr = g.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, "rgba(255,255,255,0.9)");
    gr.addColorStop(0.35, "rgba(255,255,255,0.45)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 64);
    return new THREE.CanvasTexture(c);
  })();
  const trailGeo = new THREE.CylinderGeometry(0.2, 0.035, 1, 10, 1, true).translate(0, 0.5, 0);
  const trailMat = new THREE.MeshBasicMaterial({ map: trailTex, color: 0xfff1d8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const trails = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(trailGeo, trailMat);
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 4;
    scene.add(m);
    return m;
  });
  const _trUp = new THREE.Vector3(0, 1, 0);
  const _trDir = new THREE.Vector3();
  const _trP = new THREE.Vector3();
  let trailK = 0;
  function updateTrails(dt: number) {
    const on = drop === "fall" && player.alive;
    trailK += ((on ? 1 : 0) - trailK) * Math.min(1, dt * (on ? 3 : 8));
    if (trailK < 0.02) {
      for (const m of trails) m.visible = false;
      return;
    }
    const speed = Math.hypot(player.vx, player.vy, player.vz);
    if (speed < 1) {
      for (const m of trails) m.visible = false;
      return;
    }
    _trDir.set(-player.vx, -player.vy, -player.vz).multiplyScalar(1 / speed);
    // the streaks trail back toward the camera: kept well short of it so they never fill the screen
    const toCam = camera.position.distanceTo(_trP.set(player.x, player.y + 0.9, player.z));
    const len = Math.max(1.2, Math.min(4.2, speed * 0.12, toCam * 0.42));
    trailMat.opacity = 0.42 * trailK;
    const b = playerRig.bones;
    const ends = [b.handL, b.handR, b.footL ?? b.shinEndL, b.footR ?? b.shinEndR];
    playerRig.group.updateWorldMatrix(true, true);
    ends.forEach((bone, i) => {
      const m = trails[i]!;
      if (!bone) {
        m.visible = false;
        return;
      }
      bone.getWorldPosition(_trP);
      m.position.copy(_trP);
      m.quaternion.setFromUnitVectors(_trUp, _trDir);
      // hands trail a little shorter and thinner than the feet
      const k = i < 2 ? 0.75 : 1;
      m.scale.set(k, len * k, k);
      m.visible = true;
    });
  }

  type Chunk = { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; sx: number; sy: number; sz: number; life: number; max: number; col: THREE.Color };
  const chunks: Chunk[] = [];

  const ghostWallMat = new THREE.MeshBasicMaterial({
    map: holoWallMaps.wood,
    color: 0xb9e2ff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ghostMat = new THREE.MeshBasicMaterial({
    map: holoFlatMaps.wood,
    color: 0xb9e2ff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ghostLine = new THREE.LineBasicMaterial({ color: 0xc9d0ff, transparent: true, opacity: 0.45 });
  const wallBox = new THREE.BoxGeometry(CELL, CELL_H, TH);
  const floorBox = new THREE.BoxGeometry(CELL, TH, CELL);
  // previews use the 1v1.LOL pieces, centred the way the preview code places them
  const ghostWallGeo = lolWallGeo(LOL_WALLS[0b111111111]!, 0).translate(0, -CELL_H / 2, 0);
  const ghostFloorGeo = lolFloorGeo({ name: "Floor_New", rot: 0 }, TH).translate(0, -TH / 2, 0);
  const ghostWall = new THREE.Mesh(ghostWallGeo, ghostWallMat);
  const ghostFloor = new THREE.Mesh(ghostFloorGeo, ghostMat);
  const ghostPyr = new THREE.Mesh(lolConeFull, ghostMat);
  ghostWall.add(new THREE.LineSegments(new THREE.EdgesGeometry(wallBox), ghostLine));
  ghostFloor.add(new THREE.LineSegments(new THREE.EdgesGeometry(floorBox), ghostLine));
  ghostPyr.add(new THREE.LineSegments(new THREE.EdgesGeometry(lolConeFull, 40), ghostLine));
  ghostWall.visible = ghostFloor.visible = ghostPyr.visible = false;
  scene.add(ghostWall, ghostFloor, ghostPyr);

  const rampGhost = new THREE.Group();
  {
    const part = new THREE.Mesh(lolRampFull, ghostMat);
    part.add(new THREE.LineSegments(new THREE.EdgesGeometry(lolRampFull, 40), ghostLine));
    rampGhost.add(part);
  }
  rampGhost.visible = false;
  scene.add(rampGhost);

  const editRoot = new THREE.Group();
  scene.add(editRoot);
  const barGeo = new THREE.BoxGeometry(1, 1, 1);
  const barMat = new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.9 });
  const editBars: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(barGeo, barMat);
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 4;
    editRoot.add(m);
    editBars.push(m);
  }
  const tileKeep = makeEditTileMap(false);
  const tileCut = makeEditTileMap(true);
  const tileArrow = makeEditArrowMap();
  // 1v1.LOL's edit layout: the piece is swapped for a grid of solid blue blocks (its "EditLayout" colour)
  const EDIT_BLUE = 0x1a7ded;
  const editCellMat = () =>
    new THREE.MeshLambertMaterial({
      color: EDIT_BLUE,
      emissive: 0x0a3a8c,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 1,
    });
  const cellGeo = new THREE.BoxGeometry(1, 1, 1);
  const editCells: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(cellGeo, editCellMat());
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.rotation.order = "YXZ";
    editRoot.add(m);
    editCells.push(m);
  }
  const pyrCells: THREE.Mesh[] = [0, 1, 2, 3].map((q) => {
    const m = new THREE.Mesh(pyramidCellGeo(q), editCellMat());
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 3;
    editRoot.add(m);
    return m;
  });
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _bA = new THREE.Vector3();
  const _bB = new THREE.Vector3();
  function barBetween(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, thick = 0.08) {
    _v1.copy(b).sub(a);
    const len = _v1.length() || 0.001;
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(_zAxis, _v1.multiplyScalar(1 / len));
    m.scale.set(thick, thick, len);
    m.visible = true;
  }

  const pieces: Piece[] = [];
  /** Pieces bucketed by build cell, rebuilt lazily whenever the pieces array changes. */
  let piecesVer = 0;
  let gridVer = -1;
  const pieceGrid = new Map<number, Piece[]>();
  const NO_PIECES: Piece[] = [];
  const gridKey = (ix: number, iz: number) => (ix + 32768) * 65536 + (iz + 32768);
  function cellPieces(ix: number, iz: number): Piece[] {
    if (gridVer !== piecesVer) {
      pieceGrid.clear();
      for (const p of pieces) {
        const k = gridKey(p.ix, p.iz);
        const arr = pieceGrid.get(k);
        if (arr) arr.push(p);
        else pieceGrid.set(k, [p]);
      }
      gridVer = piecesVer;
    }
    return pieceGrid.get(gridKey(ix, iz)) ?? NO_PIECES;
  }
  const buckets = new Map<string, AABB[]>();
  let dirty = true;

  const ownColor = new THREE.Color("#ffffff");
  const enemyColor = new THREE.Color("#f3d6bd");
  const blueColor = new THREE.Color("#c4e2ff");
  const redColor = new THREE.Color("#ffc9bd");
  const holoTint = new THREE.Color("#cfe9ff");
  const white = new THREE.Color("#ffffff");
  const _col = new THREE.Color();
  const _col2 = new THREE.Color();

  function pieceColor(p: Piece) {
    if (mode.teams) return p.team === 2 ? redColor : blueColor;
    return p.owner === 0 ? ownColor : enemyColor;
  }

  function pushBucket(ix: number, iz: number, box: AABB) {
    const key = `${ix},${iz}`;
    const arr = buckets.get(key);
    if (arr) arr.push(box);
    else buckets.set(key, [box]);
  }

  // Per-piece transform tweaks applied by put(): pop-in scale and hit shake about the piece centre.
  let fxK = 1;
  let fxShake = 0;
  const fxC = new THREE.Vector3();
  const _mfx = new THREE.Matrix4();
  const _mfx2 = new THREE.Matrix4();
  function put(mesh: THREE.InstancedMesh, m: THREE.Matrix4, col: THREE.Color, pi: number) {
    const refs = meshRefs.get(mesh)!;
    const idx = refs.length;
    if (idx >= SLOT) return;
    if (fxK !== 1 || fxShake !== 0) {
      _mfx.makeTranslation(fxC.x + fxShake * (Math.random() - 0.5), fxC.y + fxShake * (Math.random() - 0.5), fxC.z + fxShake * (Math.random() - 0.5));
      _mfx.multiply(_mfx2.makeScale(fxK, fxK, fxK));
      _mfx.multiply(_mfx2.makeTranslation(-fxC.x, -fxC.y, -fxC.z));
      _mfx.multiply(m);
      mesh.setMatrixAt(idx, _mfx);
    } else mesh.setMatrixAt(idx, m);
    mesh.setColorAt(idx, col);
    refs.push(pi);
  }

  let beamCount = 0;
  function beam(p: Piece, ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick: number) {
    if (beamCount >= BEAM_CAP) return;
    piecePoint(p, ax, ay, az, _bA);
    piecePoint(p, bx, by, bz, _bB);
    _v1.copy(_bB).sub(_bA);
    const len = _v1.length() || 0.001;
    _q.setFromUnitVectors(_zAxis, _v1.multiplyScalar(1 / len));
    _v3.copy(_bA).add(_bB).multiplyScalar(0.5);
    _m.compose(_v3, _q, _v2.set(thick, thick, len + thick * 0.6));
    if (fxK !== 1) {
      _mfx.makeTranslation(fxC.x, fxC.y, fxC.z).multiply(_mfx2.makeScale(fxK, fxK, fxK)).multiply(_mfx2.makeTranslation(-fxC.x, -fxC.y, -fxC.z)).multiply(_m);
      _m.copy(_mfx);
    }
    beamMesh.setMatrixAt(beamCount, _m);
    beamMesh.setColorAt(beamCount, beamColor[p.mat]);
    beamCount++;
  }

  function frameBeams(p: Piece) {
    const h = CELL / 2;
    const t = 0.36;
    if (p.kind === "wall") {
      const z = -CELL / 2 + TH / 2;
      const e = h - t / 2;
      beam(p, -e, 0, z, -e, CELL_H, z, t);
      beam(p, e, 0, z, e, CELL_H, z, t);
      beam(p, -h, t / 2, z, h, t / 2, z, t);
      beam(p, -h, CELL_H - t / 2, z, h, CELL_H - t / 2, z, t);
      beam(p, -h, CELL_H / 2, z, h, CELL_H / 2, z, t * 0.8);
      beam(p, -e, 0.35, z, e, CELL_H - 0.35, z, t * 0.75);
    } else if (p.kind === "floor") {
      const y = TH / 2;
      const e = h - t / 2;
      beam(p, -e, y, -h, -e, y, h, t);
      beam(p, e, y, -h, e, y, h, t);
      beam(p, -h, y, -e, h, y, -e, t);
      beam(p, -h, y, e, h, y, e, t);
      beam(p, 0, y, -h, 0, y, h, t * 0.8);
    } else if (p.kind === "ramp") {
      const e = h - t / 2;
      beam(p, -e, 0.05, -h, -e, CELL_H, h, t);
      beam(p, e, 0.05, -h, e, CELL_H, h, t);
      beam(p, -h, 0.1, -h + 0.1, h, 0.1, -h + 0.1, t);
      beam(p, -h, CELL_H / 2, 0, h, CELL_H / 2, 0, t * 0.8);
      beam(p, -h, CELL_H - 0.05, h - 0.05, h, CELL_H - 0.05, h - 0.05, t);
    } else {
      for (const [x, z] of [
        [-h, -h],
        [h, -h],
        [h, h],
        [-h, h],
      ] as const) beam(p, 0, PYR_H, 0, x, 0.05, z, t);
      beam(p, -h, 0.05, -h, h, 0.05, -h, t);
      beam(p, h, 0.05, -h, h, 0.05, h, t);
      beam(p, h, 0.05, h, -h, 0.05, h, t);
      beam(p, -h, 0.05, h, -h, 0.05, -h, t);
    }
  }

  /** Cheap fingerprint of everything collision depends on (which pieces, where, wall cut-outs, doors). */
  let collSig = NaN;
  function collisionSignature() {
    let h = pieces.length | 0;
    for (const p of pieces) {
      h = (Math.imul(h, 31) + p.ix * 73 + p.iz * 151 + Math.round(p.base * 100) * 7 + p.rot) | 0;
      if (p.kind === "wall") {
        h = (Math.imul(h, 31) + p.mask) | 0;
        for (const d of p.doors ?? []) h = (Math.imul(h, 31) + (d.t < 0.5 ? 1 : 2) + d.col * 5) | 0;
      } else {
        h = (Math.imul(h, 31) + (p.kind === "floor" ? 11 : p.kind === "ramp" ? 13 : 17) + p.mask * 3) | 0;
        // floor lips and stair rails follow the edit
        for (const q of p.stair ?? []) h = (Math.imul(h, 31) + q.t * 7 + q.d) | 0;
      }
    }
    return h;
  }
  /** Build visuals refresh at most this often while pieces animate (frames filling in, hit shakes). */
  let rebuildCd = 0;
  function maybeRebuild(dt: number) {
    rebuildCd -= dt;
    if (!dirty) return;
    if (rebuildCd > 0 && collisionSignature() === collSig) return;
    rebuild();
    rebuildCd = 1 / 40;
  }

  function rebuild() {
    dirty = false;
    for (const refs of meshRefs.values()) refs.length = 0;
    const sig = collisionSignature();
    const doColl = sig !== collSig;
    if (doColl) {
      buckets.clear();
      collSig = sig;
    }
    beamCount = 0;
    // wall ends: where two walls meet at a corner each one is drawn a little longer, so the corner closes
    // up (the panels sit just inside their own squares, which left a see-through slit at every corner)
    const ends = new Map<string, Piece[]>();
    const endKey = (x: number, z: number, base: number) => `${Math.round(x * 2)},${Math.round(z * 2)},${Math.round(base)}`;
    const wallEnds = (p: Piece) => {
      const yaw = p.rot * (Math.PI / 2);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ex = (p.ix + 0.5) * CELL - (CELL / 2) * s;
      const ez = (p.iz + 0.5) * CELL - (CELL / 2) * c;
      return [
        [ex - (CELL / 2) * c, ez + (CELL / 2) * s],
        [ex + (CELL / 2) * c, ez - (CELL / 2) * s],
      ] as const;
    };
    for (const p of pieces) {
      if (p.kind !== "wall") continue;
      for (const [x, z] of wallEnds(p)) {
        const k = endKey(x, z, p.base);
        const list = ends.get(k);
        if (list) list.push(p);
        else ends.set(k, [p]);
      }
    }
    const WALL_EXT = 0.2;
    /** How far to stretch each end of a wall (left, right): only at a corner with another wall, and only where
     * the wall's end column is solid all the way up. */
    const wallExt = (p: Piece): [number, number] => {
      const out: [number, number] = [0, 0];
      wallEnds(p).forEach(([x, z], i) => {
        const col = i === 0 ? [0, 3, 6] : [2, 5, 8];
        if (!col.every((b) => p.mask & (1 << b))) return;
        const others = ends.get(endKey(x, z, p.base));
        if (others?.some((q) => q !== p && (q.rot & 1) !== (p.rot & 1))) out[i] = WALL_EXT;
      });
      return out;
    };
    for (let pi = 0; pi < pieces.length; pi++) {
      const p = pieces[pi]!;
      const cx = (p.ix + 0.5) * CELL;
      const cz = (p.iz + 0.5) * CELL;
      const yaw = p.rot * (Math.PI / 2);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ts = CELL / 3;
      // collision for walls (floors, stairs and roofs are walkable surfaces handled by surfaceAt)
      if (p.kind === "wall" && doColl) {
        const lz = -CELL / 2 + TH / 2;
        if (p.mask === 0b111111111) {
          const wx = lz * s + cx;
          const wz = lz * c + cz;
          const hx = (Math.abs(c) * CELL + Math.abs(s) * TH) / 2;
          const hz = (Math.abs(s) * CELL + Math.abs(c) * TH) / 2;
          pushBucket(p.ix, p.iz, { minX: wx - hx, maxX: wx + hx, minY: p.base, maxY: p.base + CELL_H, minZ: wz - hz, maxZ: wz + hz });
        } else {
          const rects = [...wallShape(p.mask).rects];
          for (const d of p.doors ?? []) if (d.t < 0.5) rects.push(doorRect(d.col, p.mask));
          for (const r of rects) {
            const lx = (r.x0 + r.x1) / 2;
            const w = r.x1 - r.x0;
            const wx = lx * c + lz * s + cx;
            const wz = -lx * s + lz * c + cz;
            const hx = (Math.abs(c) * w + Math.abs(s) * TH) / 2;
            const hz = (Math.abs(s) * w + Math.abs(c) * TH) / 2;
            pushBucket(p.ix, p.iz, { minX: wx - hx, maxX: wx + hx, minY: p.base + r.y0, maxY: p.base + r.y1, minZ: wz - hz, maxZ: wz + hz });
          }
        }
      }
      // the raised lips of edited 1v1.LOL floors and the side rails of its stairs block like walls
      if (doColl && (p.kind === "floor" || p.kind === "ramp") && p.mask !== 0) {
        let g: THREE.BufferGeometry | null = null;
        if (p.kind === "floor" && p.mask !== 0b1111) {
          const f = lolFloorFor(p.mask);
          if (f) g = geoCached(`Lf${p.mask}`, false, () => lolFloorGeo(f, TH));
        } else if (p.kind === "ramp" && p.stair) {
          const st = lolStairFor(p.stair.map((q) => q.t));
          if (st) g = geoCached(`Ls${st.name}${st.rot}${st.mirror ? "m" : ""}`, false, () => lolStairGeo(st));
        }
        if (g) {
          const fy = p.kind === "floor" ? 0 : yaw;
          const fc = Math.cos(fy);
          const fs = Math.sin(fy);
          for (const bx of railBoxes(g)) {
            const lx = (bx.x0 + bx.x1) / 2;
            const lz2 = (bx.z0 + bx.z1) / 2;
            const w = bx.x1 - bx.x0;
            const d = bx.z1 - bx.z0;
            const wx = lx * fc + lz2 * fs + cx;
            const wz = -lx * fs + lz2 * fc + cz;
            const hx = (Math.abs(fc) * w + Math.abs(fs) * d) / 2;
            const hz = (Math.abs(fs) * w + Math.abs(fc) * d) / 2;
            pushBucket(p.ix, p.iz, { minX: wx - hx, maxX: wx + hx, minY: p.base + bx.y0, maxY: p.base + bx.y1, minZ: wz - hz, maxZ: wz + hz });
          }
        }
      }
      // in edit mode walls, floors and stairs are replaced by the blue edit tiles; a cone stays as a
      // see-through hologram over its flat grid of squares (like Fortnite)
      const editing = pi === editPiece;
      if (editing && p.kind !== "pyramid" && p.kind !== "ramp") continue;
      // like 1v1.LOL, a new build appears solid straight away (its health still fills in over the build time)
      const building = editing;
      const set = building ? holoSets[p.mat] : solidSets[p.mat];
      _col.copy(pieceColor(p));
      if (editing) _col.copy(holoTint);
      if (p.hitT > 0) _col.lerp(white, Math.min(1, p.hitT / 0.14) * 0.65);
      // (no pop-in: a piece shows at full size the frame it's placed)
      fxK = 1;
      fxShake = p.hitT > 0 ? Math.min(1, p.hitT / 0.14) * 0.09 : 0;
      fxC.set(cx, p.base + (p.kind === "floor" ? 0 : CELL_H / 2), cz);
      // every shape that 1v1.LOL has a piece for uses that piece; other edits fall back to this game's shapes
      if (p.kind === "wall") {
        fxC.set(cx + (-CELL / 2) * s, p.base + CELL_H / 2, cz + (-CELL / 2) * c);
        const lz = -CELL / 2 + TH / 2;
        _mw.makeTranslation(cx, p.base, cz);
        _mr.makeRotationY(yaw);
        _m.copy(_mw).multiply(_mr);
        const [extL, extR] = wallExt(p);
        if (extL || extR) _m.multiply(_ms.makeTranslation((extR - extL) / 2, 0, 0)).multiply(_ml.makeScale((CELL + extL + extR) / CELL, 1, 1));
        // drawn reaching a little down and a few cm over the cell edge, so a wall always closes up against the
        // stairs, floor or ground it stands on or beside (no strip of daylight underneath or alongside)
        _m.multiply(_ms.makeTranslation(0, -WALL_SEAL, -0.05)).multiply(_ml.makeScale(1, (CELL_H + WALL_SEAL) / CELL_H, 1));
        const lol = LOL_WALLS[p.mask];
        if (lol) put(customIM(`Lw${p.mask}`, p.mat, true, () => lolWallGeo(lol, lz), building), _m, _col, pi);
        else put(customIM(`w${p.mask}`, p.mat, true, () => wallGeo(p.mask, lz), building), _m, _col, pi);
        for (const d of p.doors ?? []) {
          const e = d.t * d.t * (3 - 2 * d.t);
          const r = doorRect(d.col, p.mask);
          _ml.makeTranslation(r.x0 + 0.04, 0.03, lz);
          _ms.makeRotationY(d.dir * e * 1.5);
          _m.copy(_mw).multiply(_mr).multiply(_ml).multiply(_ms);
          put(doorIMs[p.mat], _m, _col2.copy(doorTint[p.mat]).multiply(_col), pi);
        }
      } else if (p.kind === "floor") {
        const f = lolFloorFor(p.mask);
        if (f) {
          _m.compose(_v1.set(cx, p.base, cz), _q.identity(), _v2.set(1, 1, 1));
          put(customIM(`Lf${p.mask}`, p.mat, false, () => (p.mask === 0b1111 ? lolFloorFull : lolFloorGeo(f, TH)), building), _m, _col, pi);
        }
      } else if (p.kind === "ramp" && p.stair) {
        _q.setFromAxisAngle(_up, yaw);
        _m.compose(_v1.set(cx, p.base, cz), _q, _v2.set(1, 1, 1));
        const segs = p.stair;
        const st = lolStairFor(segs.map((g) => g.t));
        if (st) put(customIM(`Ls${st.name}${st.rot}${st.mirror ? "m" : ""}`, p.mat, false, () => lolStairGeo(st), editing), _m, _col, pi);
        else put(customIM(`s${stairKey(segs)}`, p.mat, false, () => stairGeo(segs), editing), _m, _col, pi);
      } else if (p.kind === "ramp") {
        _q.setFromAxisAngle(_up, yaw);
        _m.compose(_v1.set(cx, p.base, cz), _q, _v2.set(1, 1, 1));
        if (p.mask === 0b1111) {
          put(customIM("Lr", p.mat, false, () => lolRampFull, building), _m, _col, pi);
          put(customIM("Lrb", p.mat, false, () => rampBacking, building), _m, _col, pi);
        }
        else
          for (let t = 0; t < 4; t++) {
            if ((p.mask & (1 << t)) === 0) continue;
            put(set.ramps[t]!, _m, _col, pi);
          }
      } else {
        _m.compose(_v1.set(cx, p.base, cz), _q.identity(), _v2.set(1, 1, 1));
        const cone = building ? { name: "Pyramid_New", rot: 0 } : lolConeFor(p.mask);
        if (cone) {
          const key = building ? 15 : p.mask;
          put(customIM(`Lp${key}`, p.mat, false, () => (key === 0b1111 ? lolConeFull : lolConeGeo(cone)), building), _m, _col, pi);
        } else {
          const mask = p.mask;
          put(customIM(`p${mask}`, p.mat, false, () => roofGeo(mask)), _m, _col, pi);
        }
      }
      // on a slope a ground-level piece rests on the high side; a foundation fills the gap underneath
      if (p.footLo === undefined) p.footLo = footingLow(p);
      if (p.footLo != null && !building) {
        const gap = p.base - p.footLo;
        if (p.kind === "wall") {
          const lz = -CELL / 2 + TH / 2;
          _q.setFromAxisAngle(_up, yaw);
          _m.compose(_v1.set(cx + lz * s, p.footLo + gap / 2, cz + lz * c), _q, _v2.set(CELL, gap, TH));
        } else {
          const k = p.kind === "floor" ? 1 : 0.96;
          _m.compose(_v1.set(cx, p.footLo + gap / 2, cz), _q.identity(), _v2.set(CELL * k, gap, CELL * k));
        }
        put(set.floor, _m, _col, pi);
      }
    }
    fxK = 1;
    fxShake = 0;
    for (const m of buildMeshes) {
      const n = meshRefs.get(m)!.length;
      m.count = n;
      m.visible = n > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      // three.js computes an InstancedMesh's bounds once; without this, shots (yours and the bots')
      // only "see" builds inside the area the first few builds covered and pass straight through the rest
      m.boundingSphere = null;
      m.boundingBox = null;
    }
    beamMesh.count = beamCount;
    beamMesh.visible = beamCount > 0;
    beamMesh.instanceMatrix.needsUpdate = true;
    if (beamMesh.instanceColor) beamMesh.instanceColor.needsUpdate = true;
  }

  function spawnChunks(mat: BuildMat, x: number, y: number, z: number, n: number, power: number, big: boolean, colors?: string[]) {
    const palette = colors ?? debrisColor[mat];
    for (let i = 0; i < n; i++) {
      if (chunks.length >= DEBRIS_CAP) chunks.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.4 + Math.random() * 0.8);
      const life = big ? 0.9 + Math.random() * 0.6 : 0.35 + Math.random() * 0.25;
      const sz = big ? 0.14 + Math.random() * 0.22 : 0.06 + Math.random() * 0.08;
      chunks.push({
        x: x + (big ? (Math.random() - 0.5) * 2.4 : 0),
        y: y + (big ? (Math.random() - 0.5) * 2.4 : 0),
        z: z + (big ? (Math.random() - 0.5) * 2.4 : 0),
        vx: Math.cos(a) * sp,
        vy: (big ? 3 : 2) + Math.random() * 4,
        vz: Math.sin(a) * sp,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        sx: sz * (mat === "wood" ? 2.2 : 1.3),
        sy: sz * (mat === "wood" ? 0.45 : 0.8),
        sz,
        life,
        max: life,
        col: new THREE.Color(palette[Math.floor(Math.random() * palette.length)]!),
      });
    }
  }

  function pieceCenter(p: Piece, out: THREE.Vector3) {
    if (p.kind === "wall") {
      const yaw = p.rot * (Math.PI / 2);
      out.set((p.ix + 0.5) * CELL - (CELL / 2) * Math.sin(yaw), p.base + CELL_H / 2, (p.iz + 0.5) * CELL - (CELL / 2) * Math.cos(yaw));
    } else out.set((p.ix + 0.5) * CELL, p.base + (p.kind === "floor" ? TH : CELL_H * 0.4), (p.iz + 0.5) * CELL);
    return out;
  }

  /** Damage a build piece with Fortnite-style feedback: flash, shake and wood/brick/metal chips. */
  function hitPiece(piece: Piece, dmg: number, x?: number, y?: number, z?: number) {
    if (net && !netApplying && piece.uid) netSend({ t: "ph", u: piece.uid, d: Math.round(dmg * 10) / 10 });
    piece.hp -= dmg;
    piece.hitT = 0.14;
    dirty = true;
    if (x == null || y == null || z == null) {
      pieceCenter(piece, _v3);
      x = _v3.x;
      y = _v3.y;
      z = _v3.z;
    }
    spawnChunks(piece.mat, x, y, z, piece.hp <= 0 ? 0 : 3, 2.2, false);
  }

  function updateChunks(dt: number) {
    let n = 0;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i]!;
      c.life -= dt;
      if (c.life <= 0) {
        chunks.splice(i, 1);
        continue;
      }
      c.vy -= 22 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      const g = surfaceAt(c.x, c.z, c.y + 0.3);
      if (c.y < g + c.sy / 2) {
        c.y = g + c.sy / 2;
        c.vy *= -0.3;
        c.vx *= 0.6;
        c.vz *= 0.6;
      }
      c.rx += dt * 7;
      c.ry += dt * 5;
    }
    for (const c of chunks) {
      const k = Math.min(1, (c.life / c.max) * 3);
      _q.setFromEuler(_eul.set(c.rx, c.ry, 0));
      _m.compose(_v1.set(c.x, c.y, c.z), _q, _v2.set(c.sx * k, c.sy * k, c.sz * k));
      debrisMesh.setMatrixAt(n, _m);
      debrisMesh.setColorAt(n, c.col);
      n++;
    }
    debrisMesh.count = n;
    debrisMesh.visible = n > 0;
    debrisMesh.instanceMatrix.needsUpdate = true;
    if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
  }

  function cellKey(ix: number, iz: number) {
    return `${ix},${iz}`;
  }

  /**
   * The build level for height y. Build levels are 4 m apart; on the island a build that starts on the terrain
   * starts at the terrain's height, so its levels are offset from 0/4/8... (the "phase"). Levels near your
   * builds follow their phase, so everything you build next to or on top of them lines up with them (rounding
   * to 0/4/8 there put pieces a metre or two off the build beside them).
   */
  function snapBase(y: number, x = player.x, z = player.z) {
    const ph = buildPhase(x, z, y);
    return ph + Math.floor((y - ph + CELL_H * 0.35) / CELL_H) * CELL_H;
  }
  /** The level offset (0..4 m) of the builds nearest (x, y, z), or 0 with none around. */
  function buildPhase(x: number, z: number, y: number) {
    return nearPhase(x, z, y) ?? 0;
  }
  /** The level offset of the builds nearest (x, y, z) (within a square or so), or null with none around. */
  function nearPhase(x: number, z: number, y: number): number | null {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    let best: Piece | null = null;
    let bestD = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const p of cellPieces(cx + i, cz + j)) {
          if (p.hp <= 0 || p.base < y - CELL_H * 2.2 || p.base > y + CELL_H * 1.2) continue;
          const [ax, az] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
          const d = Math.hypot(ax - x, az - z) + Math.abs(p.base + CELL_H * 0.5 - y) * 0.5;
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
    return best ? phaseOf(best.base) : null;
  }
  function phaseOf(b: number) {
    const m = ((b % CELL_H) + CELL_H) % CELL_H;
    return m > CELL_H - 0.01 ? 0 : m;
  }
  /** The level of a build with phase `ph` nearest h (h - 2.1 .. h + 1.9). */
  function levelNear(ph: number, h: number) {
    return ph + Math.floor((h - ph + 2.1) / CELL_H) * CELL_H;
  }

  /** Lowest terrain under a ground-level piece when it is resting on a slope, else null (no foundation). */
  function footingLow(p: Piece): number | null {
    const cx = (p.ix + 0.5) * CELL;
    const cz = (p.iz + 0.5) * CELL;
    const pts: [number, number][] = [];
    if (p.kind === "wall") {
      const yaw = p.rot * (Math.PI / 2);
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const lz = -CELL / 2 + TH / 2;
      for (let k = -2; k <= 2; k++) pts.push([cx + lz * sn + (k / 2) * CELL * 0.48 * c, cz + lz * c - (k / 2) * CELL * 0.48 * sn]);
    } else for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) pts.push([cx + i * CELL * 0.48, cz + j * CELL * 0.48]);
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, z] of pts) {
      const g = groundHeight(x, z);
      if (g <= -8) return null;
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
    // only for pieces sitting on the ground (not upper levels), and only when there is a real gap
    if (p.base > hi + 2.05 || p.base - lo < 0.15 || p.base - lo > CELL_H * 1.5) return null;
    return lo - 0.1;
  }

  /** Does the ground (or a world object like a house floor) hold up a piece at this cell and height? */
  function groundHolds(ix: number, iz: number, base: number) {
    if (island) {
      // a world surface (a deck, a roof, a house floor) anywhere under the square holds it, edges included
      for (const [ox, oz] of [
        [0.5, 0.5],
        [0.06, 0.06],
        [0.94, 0.06],
        [0.06, 0.94],
        [0.94, 0.94],
      ] as const) {
        const top = staticTop((ix + ox) * CELL, (iz + oz) * CELL, base + 0.3);
        if (top > -Infinity && Math.abs(top - base) < 0.95) return true;
      }
    }
    let gLo = Infinity;
    let gHi = -Infinity;
    for (const [ox, oz] of [
      [0.5, 0.5],
      [0.04, 0.04],
      [0.96, 0.04],
      [0.04, 0.96],
      [0.96, 0.96],
    ] as const) {
      const g = groundHeight((ix + ox) * CELL, (iz + oz) * CELL);
      if (g <= -8) continue;
      gLo = Math.min(gLo, g);
      gHi = Math.max(gHi, g);
    }
    return gHi > -8 && base <= gHi + 2.0 && base >= gLo - (CELL_H - 0.05);
  }

  /**
   * Structural support, like Fortnite: when a piece breaks, whatever was hanging off it collapses. Only the
   * builds that were next to the broken pieces are checked: each group of builds still joined to them (the
   * same "next to it, within a level" rule as placing) stays up if any of it stands on the ground, and falls
   * otherwise. A piece you placed up in the open that nothing broke next to stays where you put it.
   */
  function collapseUnsupported(removed: { kind: BuildKind; ix: number; iz: number; rot: number; base: number }[]) {
    if (!pieces.length || !removed.length) return 0;
    const joined = (a: { kind: BuildKind; ix: number; iz: number; rot: number; base: number }, b: Piece) =>
      Math.abs(b.ix - a.ix) <= 1 && Math.abs(b.iz - a.iz) <= 1 && touching(a.kind, a.ix, a.iz, a.rot, a.base, b);
    const alive = (p: Piece) => p.hp > 0 && p.mask !== 0;
    const seen = new Set<Piece>();
    let fell = 0;
    for (const r of removed)
      for (let gx = r.ix - 1; gx <= r.ix + 1; gx++)
        for (let gz = r.iz - 1; gz <= r.iz + 1; gz++)
          for (const start of cellPieces(gx, gz)) {
            if (seen.has(start) || !alive(start) || !joined(r, start)) continue;
            // the whole group still joined to this neighbour
            const group: Piece[] = [start];
            seen.add(start);
            let grounded = false;
            for (let k = 0; k < group.length; k++) {
              const a = group[k]!;
              if (!grounded && groundHolds(a.ix, a.iz, a.base)) grounded = true;
              for (let hx = a.ix - 1; hx <= a.ix + 1; hx++)
                for (let hz = a.iz - 1; hz <= a.iz + 1; hz++)
                  for (const b of cellPieces(hx, hz)) {
                    if (seen.has(b) || !alive(b) || !joined(a, b)) continue;
                    seen.add(b);
                    group.push(b);
                  }
            }
            if (grounded) continue;
            for (const p of group) p.hp = 0;
            fell += group.length;
          }
    return fell;
  }

  /** Can the player build this piece here? Ground, a world surface, or one of your builds next to it. */
  function playerSupport(kind: BuildKind, ix: number, iz: number, rot: number, base: number) {
    // the ground or a world surface (a roof, a deck) under it, or one of your builds it actually touches
    if (hasBuildSupport(ix, iz, base, true)) return true;
    if (nextToBuild(kind, ix, iz, rot, base)) return true;
    // like Fortnite, you can always build out from the ground you stand on (off a rock, a roof or the edge of a
    // slope): a piece on your square or the next one, at about your feet, rests on the edge of that ground
    if (player.grounded && !standingOnBuild()) {
      const pcx = Math.floor(player.x / CELL);
      const pcz = Math.floor(player.z / CELL);
      if (Math.abs(ix - pcx) + Math.abs(iz - pcz) <= 1 && base >= player.y - 1.0 && base <= player.y + 1.8) return true;
    }
    return false;
  }
  /** Standing on one of the builds (rather than on the ground or a world surface)? */
  function standingOnBuild() {
    const pcx = Math.floor(player.x / CELL);
    const pcz = Math.floor(player.z / CELL);
    for (let gx = pcx - 1; gx <= pcx + 1; gx++)
      for (let gz = pcz - 1; gz <= pcz + 1; gz++)
        for (const p of cellPieces(gx, gz)) {
          if (p.kind === "wall") continue;
          const t = pieceTop(p, player.x, player.z);
          if (t && Math.abs(t.top - player.y) < 0.15) return true;
        }
    return false;
  }

  /**
   * Do two pieces touch, so one can hold the other (Fortnite rules)? Side by side at the same level, or one
   * sitting on the top edge of the other: a wall or stairs hold what starts at their top. Floors are thin and
   * cones come to a point, so neither holds anything a level up. Nothing floats on its own.
   */
  function touching(kind: BuildKind, ix: number, iz: number, rot: number, base: number, p: Piece) {
    const [ax, az] = pieceAnchor(kind, ix, iz, rot);
    const [bx, bz] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
    if (Math.hypot(ax - bx, az - bz) > CELL * 1.05) return false;
    if (Math.abs(p.base - base) <= 0.05) return true;
    const holdsTop = (k: BuildKind) => k === "wall" || k === "ramp";
    if (holdsTop(p.kind) && Math.abs(p.base + CELL_H - base) <= 0.05) return true;
    if (holdsTop(kind) && Math.abs(base + CELL_H - p.base) <= 0.05) return true;
    return false;
  }

  /** The edges of a piece as 3D line segments (a floor's or cone's rim, a wall's four sides, stairs' rim,
   * top edge and slanted sides): two pieces are joined only when they share a stretch of edge. */
  type Seg = [number, number, number, number, number, number];
  function segsOf(kind: BuildKind, ix: number, iz: number, rot: number, base: number): Seg[] {
    const x0 = ix * CELL;
    const z0 = iz * CELL;
    const x1 = x0 + CELL;
    const z1 = z0 + CELL;
    const rim = (y: number): Seg[] => [
      [x0, y, z0, x1, y, z0],
      [x1, y, z0, x1, y, z1],
      [x0, y, z1, x1, y, z1],
      [x0, y, z0, x0, y, z1],
    ];
    if (kind === "wall") {
      const [ex, ez, er] = wallEdge(ix, iz, rot);
      const ax = ex * CELL;
      const az = ez * CELL;
      const bx = er === 0 ? ax + CELL : ax;
      const bz = er === 0 ? az : az + CELL;
      const t = base + CELL_H;
      return [
        [ax, base, az, bx, base, bz],
        [ax, t, az, bx, t, bz],
        [ax, base, az, ax, t, az],
        [bx, base, bz, bx, t, bz],
      ];
    }
    if (kind === "ramp") {
      // stairs only meet things along their bottom edge, their top edge and their two sides (not the whole
      // square under them: stairs stacked on stairs in one square hung off the top edge of the ones below)
      const out: Seg[] = [];
      const yaw = (rot & 3) * (Math.PI / 2);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const cx = x0 + CELL / 2;
      const cz = z0 + CELL / 2;
      const h = CELL / 2;
      const w = (lx: number, lz: number, y: number) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];
      const a = w(-h, h, base + CELL_H);
      const b = w(h, h, base + CELL_H);
      const la = w(-h, -h, base);
      const lb = w(h, -h, base);
      out.push([...a, ...b] as Seg, [...la, ...lb] as Seg, [...la, ...a] as Seg, [...lb, ...b] as Seg);
      return out;
    }
    return rim(base);
  }
  /** Do two edges lie along the same line and overlap for more than a few centimetres? */
  function segsShare(a: Seg, b: Seg) {
    const dx = a[3] - a[0];
    const dy = a[4] - a[1];
    const dz = a[5] - a[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return false;
    const ux = dx / L;
    const uy = dy / L;
    const uz = dz / L;
    const off = (x: number, y: number, z: number) => {
      const px = x - a[0];
      const py = y - a[1];
      const pz = z - a[2];
      const t = px * ux + py * uy + pz * uz;
      const d = Math.hypot(px - ux * t, py - uy * t, pz - uz * t);
      return [t, d] as const;
    };
    const [t0, d0] = off(b[0], b[1], b[2]);
    const [t1, d1] = off(b[3], b[4], b[5]);
    if (d0 > 0.08 || d1 > 0.08) return false;
    return Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)) > 0.2;
  }
  /** Is there one of your builds this piece would really touch (sharing an edge), like Fortnite? Nothing can be
   * placed hanging in the air off a piece it doesn't meet. */
  function nextToBuild(kind: BuildKind, ix: number, iz: number, rot: number, base: number, except?: Piece) {
    // 90s (Fortnite): stairs fill their square, so the level above them is held: a wall on any edge of their
    // square, and stairs turned a quarter (or half) turn in the same square, start from their top. (Stairs facing
    // the same way stacked straight on top still don't count: that used to lift you into the air.)
    const rampBelow = (cx: number, cz: number) => cellPieces(cx, cz).find((q) => q !== except && q.kind === "ramp" && q.hp > 0 && q.mask !== 0 && Math.abs(q.base + CELL_H - base) <= 0.05);
    if (kind === "wall") {
      const [ex, ez, er] = wallEdge(ix, iz, rot);
      const cells: [number, number][] = er === 0 ? [[ex, ez], [ex, ez - 1]] : [[ex, ez], [ex - 1, ez]];
      if (cells.some(([cx, cz]) => rampBelow(cx, cz))) return true;
    } else if (kind === "ramp") {
      const r = rampBelow(ix, iz);
      if (r && (r.rot & 3) !== (rot & 3)) return true;
    }
    const mine = segsOf(kind, ix, iz, rot, base);
    for (let gx = ix - 1; gx <= ix + 1; gx++)
      for (let gz = iz - 1; gz <= iz + 1; gz++)
        for (const p of cellPieces(gx, gz)) {
          if (p === except || p.hp <= 0 || p.mask === 0) continue;
          if (Math.abs(p.base - base) > CELL_H + 0.1) continue;
          const theirs = segsOf(p.kind, p.ix, p.iz, p.rot, p.base);
          if (mine.some((sa) => theirs.some((sb) => segsShare(sa, sb)))) return true;
        }
    return false;
  }

  function hasBuildSupport(ix: number, iz: number, base: number, groundOnly = false) {
    if (island) {
      // a world surface (a deck, a roof, a house floor) anywhere under the square holds it, edges included
      for (const [ox, oz] of [
        [0.5, 0.5],
        [0.06, 0.06],
        [0.94, 0.06],
        [0.06, 0.94],
        [0.94, 0.94],
      ] as const) {
        const top = staticTop((ix + ox) * CELL, (iz + oz) * CELL, base + 0.3);
        if (top > -Infinity && Math.abs(top - base) < 0.95) return true;
      }
    }
    // the ground anywhere under the cell holds a piece (builds sit on top of slopes, not inside them)
    let gLo = Infinity;
    let gHi = -Infinity;
    for (const [ox, oz] of [
      [0.5, 0.5],
      [0.04, 0.04],
      [0.96, 0.04],
      [0.04, 0.96],
      [0.96, 0.96],
    ] as const) {
      const g = groundHeight((ix + ox) * CELL, (iz + oz) * CELL);
      if (g <= -8) continue;
      gLo = Math.min(gLo, g);
      gHi = Math.max(gHi, g);
    }
    if (gHi > -8 && base <= gHi + 0.9 && base >= gLo - (CELL_H - 0.05)) return true;
    if (groundOnly) return false;
    for (const p of pieces) {
      if (Math.abs(p.ix - ix) + Math.abs(p.iz - iz) > 1) continue;
      if (Math.abs(p.base - base) <= 0.05) return true;
      // the top edge of a neighbouring wall, ramp or cone also holds a piece (floor off the top of a ramp)
      if (p.kind !== "floor" && Math.abs(p.base + CELL_H - base) <= 0.05) return true;
      // a floor is thin: it only holds pieces at its own level, never a whole level above it
      if (p.ix === ix && p.iz === iz && p.kind !== "floor" && Math.abs(p.base + CELL_H - base) <= 0.05) return true;
    }
    return false;
  }

  /** Where a piece sits on the ground plan: a wall's edge midpoint, otherwise its square's centre. */
  function pieceAnchor(kind: BuildKind, ix: number, iz: number, rot: number): [number, number] {
    const cx = (ix + 0.5) * CELL;
    const cz = (iz + 0.5) * CELL;
    if (kind !== "wall") return [cx, cz];
    const yaw = (rot & 3) * (Math.PI / 2);
    return [cx - Math.sin(yaw) * (CELL / 2), cz - Math.cos(yaw) * (CELL / 2)];
  }
  /** A wall sits on one edge shared by two squares; name the edge the same way whichever square it was placed from. */
  function wallEdge(ix: number, iz: number, rot: number): [number, number, number] {
    const r = rot & 3;
    // rot 0: the -z edge, 1: -x, 2: +z, 3: +x
    if (r === 2) return [ix, iz + 1, 0];
    if (r === 3) return [ix + 1, iz, 1];
    return [ix, iz, r];
  }
  /** Is there a wall on this edge that spans height y (the player's body)? */
  function wallOnEdge(ix: number, iz: number, rot: number, y: number) {
    const [ex, ez, er] = wallEdge(ix, iz, rot);
    return pieces.some((p) => {
      if (p.kind !== "wall" || y < p.base - 0.1 || y > p.base + CELL_H) return false;
      const [px, pz, pr] = wallEdge(p.ix, p.iz, p.rot);
      return px === ex && pz === ez && pr === er;
    });
  }
  function duplicate(kind: BuildKind, ix: number, iz: number, rot: number, base: number) {
    return !!dupPiece(kind, ix, iz, rot, base);
  }
  function dupPiece(kind: BuildKind, ix: number, iz: number, rot: number, base: number) {
    if (kind === "wall") {
      const [ex, ez, er] = wallEdge(ix, iz, rot);
      return pieces.find((p) => {
        if (p.kind !== "wall" || Math.abs(p.base - base) > 0.05) return false;
        const [px, pz, pr] = wallEdge(p.ix, p.iz, p.rot);
        return px === ex && pz === ez && pr === er;
      });
    }
    // one floor, one set of stairs and one cone per square and level, whichever way they face
    return pieces.find((p) => p.kind === kind && p.ix === ix && p.iz === iz && Math.abs(p.base - base) < 0.05);
  }
  /** Pieces placed since the build trigger went down (holding it never stacks walls on the ones it just made). */
  const holdPlaced = new Set<Piece>();

  const player = {
    // (Free Build online: friends start side by side)
    x: freeBuildNet ? Math.max(0, net!.start.players.findIndex((p) => p.id === net!.myId)) * 3 : map === "duel" ? spawnSpot(duelSide)[0] : 0,
    y: 2,
    z: map === "duel" ? spawnSpot(duelSide)[1] : 10,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    hp: 100,
    shield: mode.shield,
    grounded: false,
    crouch: false,
    slide: 0,
    coyote: 0,
    jumpBuf: 0,
    alive: true,
    team: myStart ? myStart.team : teamPlay ? 1 : 0,
    /** Duos: down but not out (crawling, waiting for the teammate) and the health left before bleeding out. */
    knocked: false,
    knockHp: 0,
    /** Revive progress from a teammate (seconds) and who is doing it. */
    reviveT: 0,
    reviveBy: "",
  };
  player.y = Math.max(0, groundHeight(player.x, player.z));

  const mats: Record<BuildMat, number> = {
    wood: mode.woodMats ?? mode.mats,
    brick: map === "duel" ? mode.mats : Math.round(mode.mats * 0.6),
    metal: map === "duel" ? mode.mats : Math.round(mode.mats * 0.4),
  };
  let curMat: BuildMat = "wood";
  const infinite = mode.infiniteMats;
  function gain(m: BuildMat, n: number) {
    if (!infinite) mats[m] = Math.min(999, mats[m] + n);
  }
  /** Hotbar slot in hand: everyone loads in holding the pickaxe, like Fortnite. */
  let slot = 0;
  let buildKind: BuildKind | null = null;
  let userRot = 0;
  let editPiece = -1;
  let editDrag = false;
  let editMask = 0;
  /** Tiles in the order they were dragged over (stairs follow the drag). */
  let editOrder: number[] = [];
  let editHover = -1;
  /**
   * Fortnite click-and-drag: the first tile you press decides what the drag does. Pressing an unselected
   * tile selects every tile you drag over (1); pressing a selected tile unselects them instead (-1).
   */
  let editPaint: 0 | 1 | -1 = 0;
  /** What the player held before editing; restored when the edit ends (Fortnite returns you to it). */
  let editPrevBuild: BuildKind | null = null;
  let elims = 0;
  let shots = 0;
  let hits = 0;
  let streak = 0;
  let bestStreak = 0;
  let aimScore = 0;
  let aimStreak = 0;
  let ended = false;
  let paused = false;
  let pointerLocked = false;
  let scoreBlue = 0;
  let scoreRed = 0;
  let banner = "";
  let bannerT = 0;
  let hurtT = 0;
  let hitT = 0;
  let hitHead = false;
  /**
   * Hotbar order: hotbar position -> item (0 pickaxe, 1 AR, 2 shotgun, 3 SMG, 4 sniper, 5 meds).
   * The pickaxe stays first; the backpack screen rearranges the other five.
   */
  // hotbar order: pickaxe, AR, SMG, shotgun, sniper, heals (the bag can rearrange it)
  const hotOrder = [0, 1, 3, 2, 4, 5];
  /** The emote being played (B opens the emote wheel), facing the camera so you see it from the front. */
  let emote: { id: string; t: number; yaw: number } | null = null;
  let emoteWheel = false;
  function setEmoteWheel(open: boolean) {
    // (never on the drop ship, from any button: there the emote button only thanks the driver, once)
    if (open && drop === "bus") {
      thankDriver();
      open = false;
    }
    if (emoteWheel === open) return;
    emoteWheel = open;
    mouse.l = mouse.r = false;
    if (open && document.pointerLockElement === canvas) document.exitPointerLock();
    opts.onEmotes?.(open);
  }
  function playEmote(id: string) {
    if (opts.ownedEmotes && !opts.ownedEmotes().includes(id)) return false;
    if (id.startsWith("sticker:")) return throwSticker(id.slice(8));
    if (!player.alive || drop || driving || !player.grounded) return false;
    buildKind = null;
    if (editPiece >= 0) leaveEdit();
    emote = { id, t: 0, yaw: camYaw + Math.PI };
    return true;
  }
  /* stickers: thrown up over your head, they pop, float up, spin a little and fade (1v1.LOL) */
  const stickerTex = new Map<string, THREE.Texture>();
  function stickerTexture(id: string) {
    let t = stickerTex.get(id);
    if (t) return t;
    const st = STICKERS.find((x) => x.id === id);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    // a round badge with a white rim, the sticker's icon or word on it
    g.beginPath();
    g.arc(128, 128, 118, 0, Math.PI * 2);
    g.fillStyle = "#ffffff";
    g.fill();
    g.beginPath();
    g.arc(128, 128, 104, 0, Math.PI * 2);
    g.fillStyle = st?.color ?? "#2f8cff";
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (st?.text) {
      g.font = "900 110px system-ui, sans-serif";
      g.lineWidth = 14;
      g.strokeStyle = "rgba(0,0,0,0.35)";
      g.strokeText(st.text, 128, 136);
      g.fillStyle = "#ffffff";
      g.fillText(st.text, 128, 136);
    } else {
      g.font = "130px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
      g.fillText(st?.icon ?? "★", 128, 140);
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    stickerTex.set(id, t);
    return t;
  }
  type Thrown = { s: THREE.Sprite; t: number; x: number; y: number; z: number; spin: number };
  const thrown: Thrown[] = [];
  function throwSticker(id: string) {
    if (!player.alive || driving) return false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stickerTexture(id), transparent: true, depthWrite: false }));
    sp.renderOrder = 6;
    scene.add(sp);
    thrown.push({ s: sp, t: 0, x: player.x, y: player.y + 2.1, z: player.z, spin: (Math.random() - 0.5) * 0.9 });
    audio.play("pickup");
    return true;
  }
  function updateStickers(dt: number) {
    for (let i = thrown.length - 1; i >= 0; i--) {
      const th = thrown[i]!;
      th.t += dt;
      const k = th.t / 2.2;
      if (k >= 1) {
        scene.remove(th.s);
        th.s.material.dispose();
        thrown.splice(i, 1);
        continue;
      }
      // tossed up: a quick pop to full size, a slowing rise, and a fade at the end
      const pop = th.t < 0.18 ? 0.4 + 0.75 * (th.t / 0.18) : th.t < 0.3 ? 1.15 - 0.15 * ((th.t - 0.18) / 0.12) : 1;
      const rise = 2.4 * (1 - (1 - Math.min(1, th.t / 1.4)) ** 2);
      th.s.position.set(th.x, th.y + rise, th.z);
      th.s.scale.setScalar(1.3 * pop);
      th.s.material.rotation = th.spin * Math.sin(th.t * 3);
      th.s.material.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    }
  }

  /** Typing a chat message: no keys or buttons reach the game, the mouse is free. */
  let chatting = false;
  function setChatting(open: boolean) {
    chatting = open;
    keys.clear();
    mouse.l = mouse.r = false;
    if (open && document.pointerLockElement === canvas) document.exitPointerLock();
  }
  let bagOpen = false;
  function setBag(open: boolean) {
    if (bagOpen === open) return;
    bagOpen = open;
    mouse.l = mouse.r = false;
    if (open && document.pointerLockElement === canvas) document.exitPointerLock();
    // closing it (the backpack key, Esc, Close) puts the mouse straight back into the game, like Fortnite
    if (!open && !paused && !ended && !matchMedia("(pointer: coarse)").matches && document.pointerLockElement !== canvas) lockPointer(canvas);
    opts.onBag?.(open);
  }
  /** Holding sprint and actually running (drives the faster run animation). */
  let sprinting = false;
  /** Holding the sprint key on top of sprinting: the faster sprint (kept through a jump). */
  let fastSprint = false;
  let slideWas = false;
  let slideCd = 0;
  /** Slope under a slide (height change per metre along it, below zero downhill), measured as you go. */
  let slideGrad = 0;
  let slideY = 0;
  let slideX = 0;
  let slideZ = 0;
  /** Tactical sprint: seconds left, how long you've stood still in it, and the weapon coming back out after it. */
  let tacT = 0;
  let tacStill = 0;
  let tacRaise = 0;
  let sprintWas = false;
  /** Weapon put away: during a tactical sprint the pickaxe or gun leaves your hands (Fortnite). */
  const holstered = () => (fastSprint || player.knocked) && player.alive && !drop && !driving;
  /** How long the player has been off the ground (for the jump pose). */
  let airT = 0;
  let healT = 0;
  let healDur = 2.6;
  let heals = 3;
  /** Med kits carried (heal to full, slower than a bandage). */
  let medkits = 0;
  /** Shield potions carried: minis (+25, only up to 50 shield) and big pots (+50, up to 100). */
  let minis = 0;
  let bigPots = 0;
  /*
   * Heals and shields each have their own slot (they never share one): slot 6 holds bandages and med kits,
   * slot 7 mini shields and shield potions. A slot shows one item at a time; pressing its key again switches
   * to the other one you carry.
   */
  type Cons = "mini" | "big" | "bandage" | "medkit";
  const CONS_OF: Record<number, Cons[]> = { 5: ["bandage", "medkit"], 6: ["mini", "big"] };
  const CONS_NAME: Record<Cons, string> = { mini: "Mini Shield", big: "Shield Potion", bandage: "Bandages", medkit: "Med Kit" };
  const consPick: Record<number, Cons | null> = { 5: null, 6: null };
  const isConsSlot = (s: number) => s === 5 || s === 6;
  /** Can this hotbar slot be selected (something in it)? Outside the battle royale the full loadout is yours;
   * the shields slot only holds something once you carry shields. */
  const slotUsable = (s: number) => (island || s === 6 ? !!invOwned[s] : true);
  function consCount(k: Cons) {
    return k === "mini" ? minis : k === "big" ? bigPots : k === "bandage" ? heals : medkits;
  }
  function consUsable(k: Cons) {
    if (consCount(k) <= 0) return false;
    if (k === "mini") return player.shield < SHIELD_MINI_CAP;
    if (k === "big") return player.shield < 100;
    if (k === "bandage") return player.hp < 75;
    return player.hp < 100;
  }
  /** What a heals / shields slot shows now: your pick if you still have it, else the first useful one, else the
   * first you have (the slot you hold, or the heals slot). */
  function consCurrent(s: number = isConsSlot(slot) ? slot : 5): Cons | null {
    const list = CONS_OF[s] ?? CONS_OF[5]!;
    const pick = consPick[s];
    if (pick && consCount(pick) > 0) return pick;
    return list.find((k) => consUsable(k)) ?? list.find((k) => consCount(k) > 0) ?? null;
  }
  function consCycle(s: number) {
    const list = CONS_OF[s] ?? CONS_OF[5]!;
    const have = list.filter((k) => consCount(k) > 0);
    if (have.length < 2) return;
    const cur = consCurrent(s);
    const next = have[(Math.max(0, have.indexOf(cur ?? have[0]!)) + 1) % have.length]!;
    consPick[s] = next;
    say(`${CONS_NAME[next]} ×${consCount(next)}`);
  }
  function medsName(s: number = isConsSlot(slot) ? slot : 5) {
    const k = consCurrent(s);
    if (!k) return s === 6 ? "Shields" : "Heals";
    const CONS = CONS_OF[s] ?? CONS_OF[5]!;
    const others = CONS.filter((o) => o !== k && consCount(o) > 0).length;
    return `${CONS_NAME[k]} ×${consCount(k)}${others ? "  (press again to switch)" : ""}`;
  }
  let shootCd = 0;
  let reloadT = 0;
  let reloadDur = 1;
  /** Aim-down-sights blend: 0 hip fire, 1 fully aimed. */
  let adsT = 0;
  /** Pickaxe swing length (s). */
  const SWING = 0.46;
  const ADS_FOV: Record<string, number> = { ar: 50, smg: 58, shotgun: 62, sniper: 17, sar: 46 };
  const ADS_DIST: Record<string, number> = { ar: 1.4, smg: 1.5, shotgun: 1.6, sniper: 0.2, sar: 0.2 };
  function curRarity() {
    return (island || duel) && slot >= 1 && slot <= 4 ? (invRarity[slot] ?? 0) : 0;
  }
  /** Guns with a scope on them: the sniper and the Scoped AR (epic/legendary assault rifles). */
  function scopedGun() {
    const k = weaponKind();
    // every AR aims through its red-dot sight (first person), the sniper through its scope
    return k === "sniper" || k === "ar";
  }
  /** Key for the ADS tables: the Scoped AR zooms like a scope, not like a plain AR. */
  function adsKey() {
    const k = weaponKind();
    return k === "ar" && scopedGun() ? "sar" : k;
  }
  /** Aim toggle (setting): right click switches aiming on and off instead of holding it. */
  let adsLatch = false;
  function adsWanted() {
    const toggled = opts.getSettings().aimToggle === true;
    if (toggled && (buildKind || editPiece >= 0 || !player.alive || drop || driving)) adsLatch = false;
    if (!((toggled ? adsLatch : mouse.r) || opts.pad.aim) || !player.alive || drop || driving || buildKind || editPiece >= 0) return false;
    // scoped guns drop out of the scope to reload, like Fortnite
    if (reloadT > 0 && scopedGun()) return false;
    const k = weaponKind();
    return k === "ar" || k === "smg" || k === "shotgun" || k === "sniper";
  }
  /** Fully scoped in with the sniper: first-person scope view. */
  function scoped() {
    return adsT > 0.8 && scopedGun();
  }
  let debugCam: [number, number, number, number, number, number] | null = null;
  // test-only staging for screenshots / key art
  let stageFreeze = false;
  /** Test-only: stop real-time simulation (rendering continues; advance() still steps). */
  let testHold = false;
  let stageFerry: [number, number, number, number] | null = null;
  let stageHidePlayer = false;
  let bloom = 0;
  let recoil = 0;
  let swing = 0;
  /** Set while the trigger is still held from building or editing. */
  let fireLatch = false;
  /** A press that must not build, shoot or edit (the mouse-capturing click, a Quick Edit tap) until let go. */
  let pressLatch = false;
  /** A left click that came and went between two frames still counts (quick taps at a low frame rate). */
  let clickPending = false;
  let muzzle = 0;
  let matchT = 0;
  let stormTick = 0;
  let hudAcc = 0;
  let fpsSmoothed = 60;
  let camYaw = map === "duel" ? spawnSpot(duelSide)[2] : 0;
  let camPitch = -0.06;
  let shake = 0;
  const mag = { ar: 30, shotgun: 5, smg: 25, sniper: 1 };
  const reserve = { ar: 150, shotgun: 20, smg: 100, sniper: 15 };
  const keys = new Set<string>();
  let injected: Set<string> | null = null;
  const floaters: { x: number; y: number; z: number; text: string; life: number; crit: boolean }[] = [];
  const feed: Feed[] = [];
  const drops: Drop[] = [];
  const actors: Actor[] = [];
  let nextId = 1;

  const mouse = { l: false, r: false, m: false, cx: 0, cy: 0, have: false };

  function say(text: string) {
    banner = text;
    bannerT = 1.6;
  }
  function pushFeed(text: string) {
    feed.unshift({ text, life: 4 });
    if (feed.length > 4) feed.pop();
  }

  function spend(n: number, m: BuildMat) {
    if (infinite || preT > 0) return true;
    if (mats[m] < n) {
      say(`Out of ${m}`);
      return false;
    }
    mats[m] -= n;
    return true;
  }

  /** Inside the 1v1 map: nothing can be built out past its edge (a wall can stand right on the edge). */
  function pieceInArena(kind: BuildKind, ix: number, iz: number, rot: number) {
    const n = Math.round(fightHalf / CELL);
    if (kind !== "wall") return ix >= -n && ix < n && iz >= -n && iz < n;
    const [ex, ez, er] = wallEdge(ix, iz, rot);
    return er === 0 ? ex >= -n && ex < n && ez >= -n && ez <= n : ex >= -n && ex <= n && ez >= -n && ez < n;
  }
  function tryPlace(kind: BuildKind, ix: number, iz: number, rot: number, owner: number, team: number, base: number, free = false, mat: BuildMat = "wood") {
    if (arena && !pieceInArena(kind, ix, iz, rot)) return false;
    // (nothing reaches higher than 5.5 m under the roof: room to stand on top and jump without your head in it -
    // floors up to the third level, walls, stairs and cones up to the second)
    if (boxFight && !fitsUnderRoof(kind, ix, iz, rot, base)) {
      if (owner === 0) say("Too close to the roof");
      return false;
    }
    if (pieces.length >= PIECE_CAP) {
      // full: the oldest bot build well away from you makes room (bots build cover all match long, and
      // that used to use up the limit so nobody could build any more)
      const old = pieces.findIndex((p) => p.owner !== 0 && !actors.some((a) => a.net && a.id === p.owner) && Math.hypot((p.ix + 0.5) * CELL - player.x, (p.iz + 0.5) * CELL - player.z) > 60);
      if (old >= 0) {
        pieces.splice(old, 1);
        piecesVer++;
        dirty = true;
        if (editPiece === old) leaveEdit();
        else if (editPiece > old) editPiece--;
      } else {
        if (owner === 0) say("Too many builds");
        return false;
      }
    }
    if (duplicate(kind, ix, iz, rot, base)) return false;
    if (owner === 0 ? !playerSupport(kind, ix, iz, rot, base) : !hasBuildSupport(ix, iz, base)) {
      if (owner === 0) say("No support");
      return false;
    }
    if (!free && owner === 0 && !spend(10, mat)) return false;
    if (!free && owner !== 0) {
      const bot = actors.find((a) => a.id === owner);
      if (!bot || bot.mats < 10) return false;
      bot.mats -= 10;
    }
    const max = Math.round((kind === "wall" ? 160 : kind === "floor" ? 120 : kind === "ramp" ? 140 : 180) * MAT_HP[mat]);
    // builds are instant: full strength the moment they go up (no 10% start filling up over a second or more)
    const dur = 0;
    void free;
    piecesVer++;
    pieces.push({
      kind,
      ix,
      iy: Math.round(base / CELL_H),
      iz,
      rot,
      base,
      mask: fullMask(kind),
      hp: dur > 0 ? Math.round(max * 0.1) : max,
      max,
      owner,
      team,
      mat,
      buildT: dur,
      buildDur: Math.max(0.001, dur),
      age: 0,
      hitT: 0,
      uid: `${netTag}${netSeq++}`,
    });
    dirty = true;
    netPlaced(pieces[pieces.length - 1]!, free);
    if (owner === 0) {
      audio.play("build", mat === "wood" ? 1 : mat === "brick" ? 0.9 : 0.8);
      buildPuff(kind, ix, iz, rot, base);
    }
    return true;
  }

  /**
   * Top surface of a floor, stairs or cone at (x, z) and how thick the piece is under that point, or null
   * when (x, z) is not over the piece. Shared by walking (the top) and head collision (the underside).
   */
  function pieceTop(p: Piece, x: number, z: number): { top: number; thick: number } | null {
    if (p.kind === "floor") {
      const lx = x - (p.ix + 0.5) * CELL;
      const lz = z - (p.iz + 0.5) * CELL;
      if (Math.abs(lx) <= CELL / 2 && Math.abs(lz) <= CELL / 2 && lolFloorSolid(p.mask, lx, lz)) return { top: p.base + TH, thick: TH };
      return null;
    }
    if (p.kind === "ramp") {
      const dx = x - (p.ix + 0.5) * CELL;
      const dz = z - (p.iz + 0.5) * CELL;
      const yaw = p.rot * (Math.PI / 2);
      const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      if (p.stair) {
        const sh = stairHeight(p.stair, lx, lz);
        return sh != null ? { top: p.base + sh, thick: RAMP_THICK } : null;
      }
      if (Math.abs(lx) <= CELL / 2 && Math.abs(lz) <= CELL / 2) {
        const t = (lz + CELL / 2) / CELL;
        const bit = (t < 0.5 ? 0 : 2) + (lx < 0 ? 0 : 1);
        if (p.mask & (1 << bit)) return { top: p.base + THREE.MathUtils.clamp(t, 0, 1) * CELL_H, thick: RAMP_THICK };
      }
      return null;
    }
    if (p.kind === "pyramid") {
      const sx = x - (p.ix + 0.5) * CELL;
      const sz = z - (p.iz + 0.5) * CELL;
      if (p.mask === 0b1111) {
        const d = Math.max(Math.abs(sx), Math.abs(sz));
        const rad = CELL / 2;
        return d <= rad ? { top: p.base + PYR_H * (1 - d / rad), thick: CONE_THICK } : null;
      }
      const rh = roofHeight(p.mask, sx, sz);
      return rh != null ? { top: p.base + rh, thick: CONE_THICK } : null;
    }
    return null;
  }

  /**
   * Highest walkable surface at (x, z) no more than a step above `feet`. `from` is where the feet were
   * before this move: a build whose underside is well above that (a floor or cone over your head) is a
   * ceiling, never something to pop up onto from below.
   */
  function surfaceAt(x: number, z: number, feet: number, cars = true, from?: number, skip?: ReadonlySet<Piece>) {
    let best = groundHeight(x, z);
    if (island) best = Math.max(best, staticTop(x, z, feet, !cars));
    if (cars)
      for (const v of vehicles) {
        if (v === driving) continue;
        const roof = vehicleRoof(v, x, z);
        if (roof <= feet + 0.6 && roof > best) best = roof;
      }
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    for (let gx = ix - 1; gx <= ix + 1; gx++)
      for (let gz = iz - 1; gz <= iz + 1; gz++)
        for (const p of cellPieces(gx, gz)) {
          if (skip?.has(p)) continue;
          const pt = pieceTop(p, x, z);
          if (!pt) continue;
          const h = pt.top;
          if (from !== undefined && h - pt.thick >= from + CEIL_CLEAR) continue;
          // up to a knee high: also lifts you out when you end up a little inside a floor or stairs
          if (h <= feet + 0.72 && h >= feet - 4 && h > best) best = h;
        }
    return best;
  }

  /**
   * Lowest underside of the builds over a body standing with its feet at `feet` (floors, stairs and cones
   * above the head), sampled at the centre and around the body's edge. Infinity when nothing is overhead.
   */
  function ceilingAt(x: number, z: number, feet: number, r = 0.2) {
    let low = Infinity;
    if (!pieces.length) return low;
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    for (let gx = ix - 1; gx <= ix + 1; gx++)
      for (let gz = iz - 1; gz <= iz + 1; gz++)
        for (const p of cellPieces(gx, gz)) {
          if (p.kind === "wall") continue;
          for (let k = 0; k < 5; k++) {
            const px = x + (k === 1 ? r : k === 2 ? -r : 0);
            const pz = z + (k === 3 ? r : k === 4 ? -r : 0);
            const pt = pieceTop(p, px, pz);
            if (!pt) continue;
            const under = pt.top - pt.thick;
            if (under >= feet + CEIL_CLEAR && under < low) low = under;
          }
        }
    return low;
  }

  function blocked(x: number, z: number, feet: number, crouch: boolean) {
    const y0 = feet + 0.3;
    // the body blocks sideways up to shoulder height; a low ceiling grazing the head does not wedge you in place
    const y1 = feet + (crouch ? 1.0 : 1.48);
    const r = 0.36;
    for (const v of vehicles) if (v !== driving && feet < vehicleRoof(v, x, z) - 0.08 && vehicleTouches(v, x, z, y0, y1, r)) return true;
    return blockedRange(x, z, y0, y1, r);
  }

  /** World + builds collision for a vertical probe (shared by players, bots and cars). */
  function blockedRange(x: number, z: number, y0: number, y1: number, r: number, car = false) {
    // the 1v1 arena's barrier
    if (arena && (Math.abs(x) > fightHalf - 0.45 || Math.abs(z) > fightHalf - 0.45)) return true;
    // Box Fight's barrier down the middle while it's up
    if (boxFight && barrierUp() && Math.abs(x) < r + 0.3) return true;
    // the spawn island's shallows: an invisible wall a few metres out from the beach
    if (preT > 0) {
      if (Math.hypot(x - SPAWN_ISLE.x, z - SPAWN_ISLE.z) > SPAWN_WALK_R) return true;
      for (const c of spawnColliders) if (y0 < c.maxY && x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
    }
    if (island) {
      if (preT <= 0 && x * x + z * z > island.radius * island.radius) return true;
      if (staticBlocked(x, z, y0, y1, r, car)) return true;
    }
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const arr = buckets.get(cellKey(ix + dx, iz + dz));
        if (!arr) continue;
        for (const a of arr) {
          if (a.maxY < y0 || a.minY > y1) continue;
          const nx = Math.max(a.minX, Math.min(x, a.maxX));
          const nz = Math.max(a.minZ, Math.min(z, a.maxZ));
          if ((nx - x) ** 2 + (nz - z) ** 2 < r * r) return true;
        }
      }
    }
    return false;
  }

  const _overSet = new Set<Piece>();
  function moveBody(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number; grounded: boolean; crouch: boolean }, dt: number, gravity = 27) {
    const H = b.crouch ? BODY_H_CROUCH : BODY_H;
    const wasGrounded = b.grounded;
    const x0 = b.x;
    const z0 = b.z;
    // a build that ends up overlapping the body (the rival boxing you in, an edit reset or a door closing while
    // you stand in it) pushes you out to the nearest free spot, like Fortnite, instead of wedging you inside
    if (blocked(b.x, b.z, b.y, b.crouch)) {
      search: for (const r of [0.12, 0.25, 0.38, 0.52, 0.68, 0.85, 1.05, 1.3]) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const cx = b.x + Math.cos(a) * r;
          const cz = b.z + Math.sin(a) * r;
          if (!blocked(cx, cz, b.y, b.crouch)) {
            b.x = cx;
            b.z = cz;
            break search;
          }
        }
      }
    }
    /**
     * Builds overhead block the head like Fortnite: stepping somewhere is refused when it would squeeze the
     * head further into a floor, stairs or cone above (walking up stairs under a floor, under a low ramp).
     * Only getting tighter counts, so a piece built through your head never traps you.
     */
    // Builds the body is under right now (their surface is above the feet where you stand: a cone or floor
    // over your head, stairs you walk beneath, a cone built round you on your own floor). For this step they
    // are only ceilings: their surface is never ground you can step or pop up onto from underneath, so you
    // can't climb out on top of your own cone, floor or stairs through them.
    const over = _overSet;
    over.clear();
    {
      const cx = Math.floor(b.x / CELL);
      const cz = Math.floor(b.z / CELL);
      for (let gx = cx - 1; gx <= cx + 1; gx++)
        for (let gz = cz - 1; gz <= cz + 1; gz++)
          for (const p of cellPieces(gx, gz)) {
            const pt = pieceTop(p, b.x, b.z);
            if (!pt) continue;
            // the whole slab above the feet: a real ceiling. A cone also counts while you stand at its
            // base inside it (on the floor under it), so you can't climb out through its sides. Stairs
            // or a cone you stand on, even right where its surface rises out of a floor or just after an
            // edit raised it, stay ground you can step on.
            // (a slab only just above the feet, say landing a bit low by a floor or the top of stairs, is still
            // something you step up onto, never something you get stuck under)
            if (pt.top - pt.thick > b.y + 0.4 || (p.kind === "pyramid" && pt.top > b.y + 0.08 && b.y < p.base + 0.4)) over.add(p);
          }
    }
    const headRoom = (x: number, z: number, feet: number) => {
      const ceil = ceilingAt(x, z, feet);
      return ceil === Infinity ? Infinity : ceil - Math.max(feet, surfaceAt(x, z, feet, true, feet, over));
    };
    const room0 = headRoom(b.x, b.z, b.y);
    const squeezes = (x: number, z: number, feet: number) => {
      const room = headRoom(x, z, feet);
      if (room < H && room < room0 - 0.01) return true;
      // the slab of a build you're under coming down into the body (the inside of a cone toward its rim, the
      // low end of stairs above you): a wall from this side, so only moves that don't squeeze further in
      for (const p of over) {
        const a = pieceTop(p, x, z);
        if (!a || a.top - a.thick >= feet + H - 0.05) continue;
        const a0 = pieceTop(p, b.x, b.z);
        if (!a0 || a.top - a.thick < a0.top - a0.thick - 0.01) return true;
      }
      return false;
    };
    const nx = b.x + b.vx * dt;
    if (!blocked(nx, b.z, b.y, b.crouch) && !squeezes(nx, b.z, b.y)) b.x = nx;
    else {
      const step = surfaceAt(nx, b.z, b.y + 0.2, true, b.y, over);
      if (step - b.y > 0 && step - b.y < 0.75 && !blocked(nx, b.z, step, b.crouch) && !squeezes(nx, b.z, step)) {
        b.x = nx;
        b.y = step;
      } else b.vx = 0;
    }
    const nz = b.z + b.vz * dt;
    if (!blocked(b.x, nz, b.y, b.crouch) && !squeezes(b.x, nz, b.y)) b.z = nz;
    else {
      const step = surfaceAt(b.x, nz, b.y + 0.2, true, b.y, over);
      if (step - b.y > 0 && step - b.y < 0.75 && !blocked(b.x, nz, step, b.crouch) && !squeezes(b.x, nz, step)) {
        b.z = nz;
        b.y = step;
      } else b.vz = 0;
    }
    const prevY = b.y;
    b.vy -= gravity * dt;
    let ny = b.y + b.vy * dt;
    if (b.vy > 0) {
      // jumping into a floor or cone overhead: the head stops at its underside
      let ceil = ceilingAt(b.x, b.z, prevY);
      // a build you're under stops the head however low its underside is (inside a cone, under stairs)
      for (const p of over) {
        const a = pieceTop(p, b.x, b.z);
        if (a) ceil = Math.min(ceil, a.top - a.thick);
      }
      if (ny + H > ceil) {
        ny = Math.max(prevY, ceil - H);
        b.vy = 0;
      }
    }
    b.y = ny;
    // walking, the step up onto the next surface is measured from where the feet were (a frame's gravity
    // doesn't make the top of the stairs -> floor step too tall at low frame rates)
    const g = surfaceAt(b.x, b.z, wasGrounded && b.vy <= 0 ? Math.max(b.y, prevY) : b.y, true, prevY, over);
    // running down stairs or off a small step keeps the feet on the ground instead of hopping down in
    // little falls (only when already on the ground and not jumping)
    const snap = 0.12 + Math.hypot(b.x - x0, b.z - z0) * 1.05;
    if (b.y <= g || (wasGrounded && b.vy <= 0 && b.y - g < snap)) {
      b.y = g;
      b.vy = 0;
      b.grounded = true;
    } else b.grounded = false;
    if (b.y < -30) {
      b.y = -30;
      b.vy = 0;
    }
  }

  const raycaster = new THREE.Raycaster();
  const decals: { mesh: THREE.Mesh; life: number }[] = [];
  const decalGeo = new THREE.CircleGeometry(0.18, 8);
  const decalMat = new THREE.MeshBasicMaterial({ color: "#2a241c", transparent: true, opacity: 0.7, depthWrite: false });
  /**
   * Bullets: every shot sends a small glowing slug flying out of the gun to where it hits (instead of a
   * flash of yellow line), fast but visible.
   */
  const tracers: { mesh: THREE.Mesh; life: number; dur: number; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  const tracerGeo = new THREE.BoxGeometry(1, 1, 1);
  const tracerMat = new THREE.MeshBasicMaterial({ color: "#fff1c2" });
  const BULLET_SPEED = 190;
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(tracerGeo, tracerMat);
    m.visible = false;
    m.frustumCulled = false;
    m.scale.set(0.03, 0.03, 0.32);
    scene.add(m);
    tracers.push({ mesh: m, life: 0, dur: 0, a: new THREE.Vector3(), b: new THREE.Vector3() });
  }

  function spawnTracer(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const t = tracers.find((tr) => tr.life <= 0) ?? tracers.reduce((o, tr) => (tr.life < o.life ? tr : o), tracers[0]!);
    t.a.set(ax, ay, az);
    t.b.set(bx, by, bz);
    const len = Math.max(0.2, t.a.distanceTo(t.b));
    t.dur = Math.max(0.02, len / BULLET_SPEED);
    t.life = t.dur;
    t.mesh.position.copy(t.a);
    t.mesh.lookAt(t.b);
    t.mesh.visible = true;
    if (netShotBuf && netShotBuf.length < 10) netShotBuf.push([ax, ay, az, bx, by, bz].map(r2));
  }

  function spawnDecal(x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(decalGeo, decalMat.clone());
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.05, z);
    scene.add(mesh);
    decals.push({ mesh, life: 2.5 });
    if (decals.length > 24) {
      const old = decals.shift();
      if (old) {
        scene.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
    }
  }

  type ShotHit =
    | { kind: "actor"; id: number; t: number; head: boolean; x: number; y: number; z: number }
    | { kind: "build"; index: number; t: number; x: number; y: number; z: number }
    | { kind: "ground"; t: number; x: number; y: number; z: number; box?: StaticBox | null; veh?: number };

  function pieceFromIntersect(h: THREE.Intersection) {
    const id = h.instanceId ?? -1;
    if (id < 0) return -1;
    return meshRefs.get(h.object)?.[id] ?? -1;
  }

  /** Rough bounds of a piece; used for the piece being edited, which is hidden behind its edit tiles. */
  function pieceBounds(p: Piece): [number, number, number, number, number, number] {
    const x0 = p.ix * CELL;
    const z0 = p.iz * CELL;
    if (p.kind === "floor") return [x0, p.base, z0, x0 + CELL, p.base + TH, z0 + CELL];
    if (p.kind !== "wall") return [x0, p.base, z0, x0 + CELL, p.base + CELL_H * 0.9, z0 + CELL];
    const yaw = p.rot * (Math.PI / 2);
    const cx = (p.ix + 0.5) * CELL + (-CELL / 2 + TH / 2) * Math.sin(yaw);
    const cz = (p.iz + 0.5) * CELL + (-CELL / 2 + TH / 2) * Math.cos(yaw);
    const hx = (Math.abs(Math.cos(yaw)) * CELL + Math.abs(Math.sin(yaw)) * TH) / 2;
    const hz = (Math.abs(Math.sin(yaw)) * CELL + Math.abs(Math.cos(yaw)) * TH) / 2;
    return [cx - hx, p.base, cz - hz, cx + hx, p.base + CELL_H, cz + hz];
  }

  function queryShot(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number, skip: number, seeThrough = false): ShotHit | null {
    if (dirty && collisionSignature() !== collSig) rebuild();
    _v1.set(dx, dy, dz);
    raycaster.set(_v2.set(ox, oy, oz), _v1);
    raycaster.far = range;
    raycaster.near = 0;
    const list = buildMeshes.filter((m) => m.count > 0);
    const hits = raycaster.intersectObjects(list, false);
    let best: ShotHit | null = null;
    if (hits[0]) {
      const h = hits[0];
      const index = pieceFromIntersect(h);
      if (index >= 0) {
        best = { kind: "build", index, t: h.distance, x: h.point.x, y: h.point.y, z: h.point.z };
      }
    }
    const ep = editPiece >= 0 ? pieces[editPiece] : undefined;
    if (ep) {
      const b = pieceBounds(ep);
      const eh = rayAabb(ox, oy, oz, dx, dy, dz, b[0], b[1], b[2], b[3], b[4], b[5]);
      if (eh && eh.t <= range && (!best || eh.t < best.t)) best = { kind: "build", index: editPiece, t: eh.t, x: eh.x, y: eh.y, z: eh.z };
    }
    const gHits = raycaster.intersectObjects(groundMeshes, false);
    if (gHits[0] && (!best || gHits[0].distance < best.t)) {
      best = { kind: "ground", t: gHits[0].distance, x: gHits[0].point.x, y: gHits[0].point.y, z: gHits[0].point.z };
    }
    if (boxFight && barrierUp() && Math.abs(dx) > 1e-6) {
      // Box Fight's barrier stops shots (and the pickaxe) while it's up
      const t = -ox / dx;
      if (t > 0 && t <= range && (!best || t < best.t) && oy + dy * t < HALL_EAVE) best = { kind: "ground", t, x: 0, y: oy + dy * t, z: oz + dz * t };
    }
    if (island) {
      const sh = rayStatic(ox, oy, oz, dx, dy, dz, best ? best.t : range, seeThrough);
      if (sh && (!best || sh.t < best.t)) best = { kind: "ground", t: sh.t, x: sh.x, y: sh.y, z: sh.z, box: sh.box };
    }
    // cars block shots (unless it's the shooter's own car)
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i]!;
      if (skip === 0 && v === driving) continue;
      const t = rayVehicle(v, ox, oy, oz, dx, dy, dz, best ? best.t : range);
      if (t != null && t > 0.05 && (!best || t < best.t)) best = { kind: "ground", t, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, veh: i };
    }
    const consider = (id: number, team: number, x: number, y: number, z: number, alive: boolean) => {
      if (!alive || id === skip) return;
      const ffa = !teamPlay;
      const selfTeam = skip === 0 ? player.team : (actors.find((a) => a.id === skip)?.team ?? -1);
      if (!ffa && team === selfTeam) return;
      const body = raySphere(ox, oy, oz, dx, dy, dz, x, y + 0.9, z, 0.5);
      const head = raySphere(ox, oy, oz, dx, dy, dz, x, y + 1.5, z, 0.26);
      const t = head ?? body;
      if (t == null || t > range) return;
      if (best && t >= best.t) return;
      best = { kind: "actor", id, t, head: head != null && (body == null || head <= body + 0.05), x, y: y + (head ? 1.5 : 0.9), z };
    };
    if (skip !== 0) consider(0, player.team, player.x, player.y, player.z, player.alive);
    for (const a of actors) consider(a.id, a.team, a.x, a.y, a.z, a.alive);
    return best;
  }

  function floatAt(x: number, y: number, z: number, text: string, crit = false) {
    floaters.push({ x, y, z, text, life: 0.7, crit });
  }

  function hurtActor(a: Actor, dmg: number, head: boolean, byPlayer: boolean, by?: string) {
    if (!a.alive || preT > 0) return;
    // online: another browser owns this one (a real player, or a bot the host runs): tell it, show the hit here
    if (a.ctl) {
      netHurtRemote(a, dmg, head, byPlayer, by);
      return;
    }
    if (a.knocked) {
      // already down: damage eats into what's left before they're out
      a.knockHp = (a.knockHp ?? 0) - dmg;
      a.flash = 0.42;
      floatAt(a.x, a.y + 1.2, a.z, `${Math.round(dmg)}`, head);
      if (byPlayer) {
        hits++;
        hitT = 0.12;
        hitHead = head;
        audio.play(head ? "head" : "hit");
      }
      if ((a.knockHp ?? 0) <= 0) killActor(a, byPlayer, by);
      return;
    }
    let left = dmg;
    if (a.shield > 0) {
      const s = Math.min(a.shield, left);
      a.shield -= s;
      left -= s;
    }
    a.hp -= left;
    a.flash = 0.42;
    a.aggro = Math.max(a.aggro, 8);
    floatAt(a.x, a.y + 1.8, a.z, `${Math.round(dmg)}`, head);
    if (byPlayer) {
      hits++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      hitT = 0.12;
      hitHead = head;
      audio.play(head ? "head" : "hit");
      if (a.target) {
        aimScore += head ? 2 : 1;
        aimStreak++;
      }
    }
    if (a.hp <= 0) {
      // duos: down, not out, while a teammate is still standing
      if (squads && !a.target && teamUp(a.team, a)) {
        knockActor(a, byPlayer, by);
        return;
      }
      killActor(a, byPlayer, by);
    }
  }

  /** Is anyone on this team still standing (alive and not knocked), leaving out `except`? */
  function teamUp(team: number, except?: Actor | "player") {
    if (except !== "player" && player.team === team && player.alive && !player.knocked) return true;
    return actors.some((o) => o !== except && o.team === team && o.alive && !o.knocked && !o.target);
  }

  function knockActor(a: Actor, byPlayer: boolean, by?: string) {
    a.knocked = true;
    a.hp = 0;
    a.shield = 0;
    a.knockHp = 100;
    a.reviveT = 0;
    netBotDown(a, true, byPlayer, by);
    if (byPlayer) {
      audio.play("elim");
      pushFeed(`You knocked ${a.name}`);
    } else pushFeed(by ? `${by} knocked ${a.name}` : `${a.name} was knocked`);
    wipeCheck(a.team);
  }

  /** A team with nobody left standing is out: everyone still knocked on it is eliminated. */
  function wipeCheck(team: number) {
    if (!squads || teamUp(team)) return;
    for (const o of actors) if (o.team === team && o.alive && o.knocked && !o.ctl) killActor(o, false, "");
    if (player.team === team && player.alive && player.knocked) {
      player.knocked = false;
      playerDies("Your team was eliminated");
    }
  }

  function killActor(a: Actor, byPlayer: boolean, by?: string) {
    if (a.ctl) {
      // its own browser decides (a message says when it's out)
      return;
    }
    netBotDown(a, false, byPlayer, by);
    {
      a.knocked = false;
      a.alive = false;
      a.hp = 0;
      a.respawn = mode.respawn || a.target ? (a.target ? 0.45 : 2.6) : 999;
      if (duel && !a.target) duelRoundEnd(true);
      if (byPlayer && !a.target) {
        elims++;
        gain("wood", 20);
        gain("brick", 10);
        gain("metal", 6);
        audio.play("elim");
        pushFeed(`You eliminated ${a.name}`);
        elimPop = { name: a.name, life: 2.6 };
        if (mode.teams) {
          if (player.team === 1) scoreBlue++;
          else scoreRed++;
        }
        // (no floating shield / wood diamonds any more: in battle royale the loot spills out instead)
      } else if (!a.target && !byPlayer && by !== "") {
        pushFeed(by ? (by === "the storm" ? `${a.name} was lost in the storm` : `${by} eliminated ${a.name}`) : `${a.name} down`);
      }
      if (island && !a.target) {
        // everything they carried spills out: their gun and its ammo, materials, heals and shields
        const drops: Item[] = [];
        if (a.gun) {
          drops.push({ t: "gun", slot: a.gun as GunSlot, r: a.rarity ?? 0 });
          const am = SLOT_AMMO[a.gun]!;
          drops.push({ t: "ammo", ammo: am, n: AMMO_N[am] });
        }
        drops.push({ t: "mats", mat: "wood", n: 30 + Math.floor(Math.random() * 60) });
        if (Math.random() < 0.5) drops.push({ t: "mats", mat: "brick", n: 20 + Math.floor(Math.random() * 40) });
        if ((a.heals ?? 0) > 0) drops.push({ t: "heal", n: Math.min(15, a.heals ?? 0) });
        if (Math.random() < 0.5) drops.push({ t: "shield", n: 50 });
        else if (Math.random() < 0.5) drops.push({ t: "shield", n: 25 });
        drops.forEach((it, k) => {
          const ang = (k / drops.length) * Math.PI * 2;
          spillItem(a.x + Math.sin(ang) * 0.9, a.y, a.z + Math.cos(ang) * 0.9, it);
        });
        if (a.glider) {
          a.glider.open = 0;
          a.glider.group.visible = false;
        }
      }
      if (a.target) {
        a.respawn = 0.4;
      }
      if (squads && !a.target) wipeCheck(a.team);
    }
  }

  let godMode = false;
  /** Tests: bots stand still and don't shoot. */
  let botsFrozen = false;
  const hurtDirs: { x: number; z: number; life: number }[] = [];
  let elimPop: { name: string; life: number } | null = null;
  function hurtPlayer(dmg: number, src: string, from?: { x: number; z: number }, healthOnly = false) {
    if (!player.alive || ended || godMode) return;
    if (preT > 0) return; // warm-up on the spawn island: no damage
    if (matchT < 3 && src !== "the void") return;
    if (from) {
      const old = hurtDirs.find((d) => Math.hypot(d.x - from.x, d.z - from.z) < 2);
      if (old) old.life = 1;
      else hurtDirs.push({ x: from.x, z: from.z, life: 1 });
      if (hurtDirs.length > 4) hurtDirs.shift();
    }
    if (player.knocked) {
      player.knockHp -= dmg;
      hurtT = 0.35;
      audio.play("hurt");
      if (player.knockHp <= 0) {
        player.knocked = false;
        playerDies(src);
      }
      return;
    }
    let left = dmg;
    if (player.shield > 0 && !healthOnly) {
      const s = Math.min(player.shield, left);
      player.shield -= s;
      left -= s;
    }
    player.hp -= left;
    hurtT = 0.35;
    shake = Math.min(0.4, shake + 0.12);
    healT = 0;
    audio.play("hurt");
    streak = 0;
    aimStreak = 0;
    if (player.hp <= 0) {
      player.hp = 0;
      // duos: knocked down while your teammate is still up; they can revive you
      if (squads && src !== "the void" && teamUp(player.team, "player")) {
        knockPlayer(src);
        return;
      }
      playerDies(src);
    }
  }

  function knockPlayer(src: string) {
    player.knocked = true;
    player.shield = 0;
    player.knockHp = 100;
    player.reviveT = 0;
    buildKind = null;
    if (editPiece >= 0) leaveEdit();
    emote = null;
    tacT = 0;
    say("Knocked! Your teammate can revive you");
    pushFeed(`${src} knocked you`);
    netSelfDown(true, src);
    wipeCheck(player.team);
  }

  /** Eliminated in the battle royale: your guns, ammo, materials, heals and shields spill out where you fell. */
  function dropEverything() {
    const items: Item[] = [];
    for (let id = 1; id <= 6; id++) if (invOwned[id]) items.push(...slotItems(id));
    for (const a of ["ar", "shotgun", "smg", "sniper"] as const) if (reserve[a] + mag[a] > 0) items.push({ t: "ammo", ammo: a, n: reserve[a] + mag[a] });
    if (!infinite) for (const m of MAT_ORDER) if (mats[m] > 0) items.push({ t: "mats", mat: m, n: mats[m] });
    items.forEach((it, k) => {
      const ang = (k / Math.max(1, items.length)) * Math.PI * 2;
      const [x, y, z] = landSpot(player.x, player.y, player.z, ang, 0.9 + (k % 2) * 0.6);
      spillItem(x, Math.max(y, surfaceAt(x, z, player.y + 1)), z, it, [player.x, player.y + 1, player.z]);
    });
    for (let id = 1; id <= 6; id++) clearSlot(id);
    for (const a of ["ar", "shotgun", "smg", "sniper"] as const) {
      reserve[a] = 0;
      mag[a] = 0;
    }
    if (!infinite) for (const m of MAT_ORDER) mats[m] = 0;
  }
  function playerDies(src: string) {
    player.hp = 0;
    player.knocked = false;
    player.alive = false;
    netSelfDown(false, src);
    if (duel) {
      duelRoundEnd(false, src);
      return;
    }
    killerName = src;
    if (island) {
      dropEverything();
      startSpectate();
    }
    if (teamPlay) {
      const mate = actors.some((a) => a.alive && a.team === player.team && !a.target);
      if (mate) {
        say("Eliminated: spectating your teammate");
        return;
      }
    }
    finish(false, src === "Your team was eliminated" ? src : `Eliminated by ${src}`);
  }

  /** Knocked players and bots bleed out over time (not while someone is reviving them). */
  function updateKnocks(dt: number) {
    if (!squads) return;
    if (player.alive && player.knocked && player.reviveT <= 0) {
      player.knockHp -= 3 * dt;
      if (player.knockHp <= 0) {
        player.knocked = false;
        playerDies("bleeding out");
      }
    }
    for (const a of actors) {
      if (!a.alive || !a.knocked || a.ctl) continue;
      if ((a.reviveT ?? 0) <= 0) a.knockHp = (a.knockHp ?? 0) - 3 * dt;
      if ((a.knockHp ?? 0) <= 0) killActor(a, false, "");
    }
  }

  /** You hold interact next to a knocked teammate to bring them back up. */
  let reviving: Actor | null = null;
  let revivePrompt = "";
  function updatePlayerRevive(dt: number) {
    revivePrompt = "";
    if (!squads || !player.alive || player.knocked || drop) {
      if (reviving) reviving.reviveT = 0;
      reviving = null;
      return;
    }
    let best: Actor | null = null;
    let bd = 2.4;
    for (const a of actors) {
      if (!a.alive || !a.knocked || a.team !== player.team) continue;
      const d = Math.hypot(a.x - player.x, a.z - player.z);
      if (d < bd && Math.abs(a.y - player.y) < 1.8) {
        bd = d;
        best = a;
      }
    }
    const held = isDown(opts.getSettings().binds.interact) || !!opts.pad.interact;
    if (best && held) {
      if (reviving && reviving !== best) reviving.reviveT = 0;
      reviving = best;
      best.reviveT = (best.reviveT ?? 0) + dt;
      revivePrompt = "";
      if (best.reviveT >= REVIVE_TIME) {
        reviveActor(best);
        pushFeed(`You revived ${best.name}`);
        reviving = null;
      }
    } else {
      if (reviving) reviving.reviveT = 0;
      reviving = null;
      if (best) revivePrompt = `Hold to revive ${best.name}`;
    }
  }

  function reviveActor(a: Actor) {
    if (a.ctl) netSend(a.net ? { t: "rvd" } : { t: "brv", id: a.id }, a.net ? { to: a.net } : { to: net?.start.hostId });
    a.knocked = false;
    a.knockHp = 0;
    a.reviveT = 0;
    a.hp = 30;
    a.shield = 0;
    audio.play("pickup");
  }

  function revivePlayer() {
    player.knocked = false;
    player.knockHp = 0;
    player.reviveT = 0;
    player.reviveBy = "";
    player.hp = 30;
    player.shield = 0;
    say("You're back up!");
    audio.play("pickup");
  }

  /** (Unused now: players no longer drop the floating diamonds.) */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function spawnDrop(x: number, y: number, z: number) {
    const kind = Math.random() < 0.5 ? "shield" : "wood";
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28),
      new THREE.MeshLambertMaterial({ color: kind === "shield" ? "#7ecbff" : "#e0a15c", emissive: kind === "shield" ? "#226" : "#420" }),
    );
    mesh.position.set(x, y + 0.8, z);
    scene.add(mesh);
    drops.push({ kind, x, y: y + 0.8, z, mesh, life: 18 });
  }

  void spawnDrop;
  function livingHostiles() {
    return actors.filter((a) => a.alive && !a.target && (teamPlay ? a.team !== player.team : true)).length;
  }

  function checkRound() {
    if (ended || mode.aim || duel || freeBuild) return;
    if (mode.teams && mode.scoreLimit && (scoreBlue >= mode.scoreLimit || scoreRed >= mode.scoreLimit)) {
      const win = scoreBlue >= mode.scoreLimit;
      finish(win, win ? "Blue holds the point" : "Red takes the round");
      return;
    }
    if (!mode.respawn && livingHostiles() === 0 && actors.some((a) => !a.target)) {
      finish(true, mode.teams ? "Enemy team wiped" : squads ? "Last team standing" : "Last builder standing");
    }
    if (teamPlay && !player.alive && !actors.some((a) => a.alive && a.team === player.team && !a.target)) {
      finish(false, "Team wiped");
    }
  }

  function fogFarNow() {
    return (scene.fog as THREE.Fog | null)?.far ?? 1e9;
  }
  /* ---------- spectating (battle royale, after you're out; state is at the top) ---------- */
  function dropState() {
    return drop;
  }
  function startSpectate() {
    if (spectating) return;
    spectating = true;
    specTarget = null;
    spectateTarget();
    if (specTarget) specYaw = (specTarget as Actor).yaw;
  }
  /** Who to watch: your teammate first, then whoever knocked you out, then anyone still in. */
  function spectateTarget() {
    const ok = (a: Actor | null) => !!a && a.alive && !a.target && a.drop !== "bus";
    if (ok(specTarget)) return specTarget;
    const live = actors.filter((a) => ok(a));
    specTarget = (teamPlay ? live.find((a) => a.team === player.team) : undefined) ?? live.find((a) => a.name === killerName) ?? live.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0] ?? null;
    if (specTarget) specYaw = specTarget.yaw;
    return specTarget;
  }
  function spectateNext() {
    if (!spectating) return;
    const live = actors.filter((a) => a.alive && !a.target && a.drop !== "bus");
    if (!live.length) return;
    const i = specTarget ? live.indexOf(specTarget) : -1;
    specTarget = live[(i + 1) % live.length]!;
    specYaw = specTarget.yaw;
  }

  function finish(win: boolean, subtitle: string) {
    if (ended) return;
    ended = true;
    // the match is over: give the mouse back so Play again / Lobby can be clicked
    mouse.l = mouse.r = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    const placement = win ? 1 : livingHostiles() + 1;
    // (a 1v1 pays 20 gold for the win; ranked 1v1 adds its own small rewards on top, see save.applyRanked)
    // (no gold for beating the bot: it's practice)
    const gold = mode.aim ? aimScore * 2 : duel ? (win && !vsBot ? DUEL_WIN_GOLD : 0) : (win ? 160 : 30) + elims * 28;
    const xp = mode.aim ? aimScore : (win ? 120 : 40) + elims * 20;
    if (win) audio.play("win");
    opts.onEnd({
      win,
      title: win ? "Victory" : "Eliminated",
      subtitle,
      elims,
      placement,
      shots,
      hits,
      streak: bestStreak,
      gold,
      xp,
      aimScore,
    });
  }

  function syncWeapon(rig: Rig, kind: "pick" | "ar" | "shotgun" | "smg" | "sniper" | "heal" | "build", color?: string, rarity = 0, style?: string) {
    const key = `${kind}:${color ?? ""}:${rarity}:${style ?? ""}`;
    if (rig.weapon.userData.vis === key) return;
    const first = rig.weapon.userData.vis === undefined;
    rig.weapon.userData.vis = key;
    fillWeapon(rig.weapon, kind, color, rarity, style);
    if (!first) rig.fx.equip = 1;
    // in build mode the hands are empty, so the pickaxe stays on the back
    rig.backPick.visible = kind !== "pick";
    rig.armed = kind === "ar" || kind === "shotgun" || kind === "smg" || kind === "sniper";
  }

  function weaponKind(): "pick" | "ar" | "shotgun" | "smg" | "sniper" | "heal" | "build" {
    if (buildKind) return "build";
    return (["pick", "ar", "shotgun", "smg", "sniper", "heal", "heal"] as const)[slot] ?? "ar";
  }

  function currentGun() {
    const k = weaponKind();
    if (k === "ar") return { id: "ar" as const, cd: 0.1, dmg: 24, spread: 0.02, auto: true, pellets: 1, range: 90, mag: "ar" as const };
    if (k === "shotgun") return { id: "shotgun" as const, cd: 0.85, dmg: 11, spread: 0.12, auto: false, pellets: 8, range: 28, mag: "shotgun" as const };
    if (k === "smg") return { id: "smg" as const, cd: 0.07, dmg: 14, spread: 0.04, auto: true, pellets: 1, range: 55, mag: "smg" as const };
    if (k === "sniper") return { id: "sniper" as const, cd: 1.2, dmg: 98, spread: 0.002, auto: false, pellets: 1, range: 160, mag: "sniper" as const };
    return null;
  }

  let prevFire = false;

  function shoot() {
    const gun = currentGun();
    if (!gun || !player.alive || ended || drop) return;
    if (duel && (duel.freeze > 0 || duel.over > 0)) return;
    if (reloadT > 0) return;
    if (mag[gun.mag] <= 0) {
      if (reserve[gun.mag] > 0) startReload();
      else audio.play("empty");
      return;
    }
    if (shootCd > 0) return;
    shootCd = gun.cd;
    mag[gun.mag]--;
    shots++;
    bloom = Math.min(1, bloom + (gun.id === "shotgun" ? 0.5 : 0.18));
    const kick = gun.id === "sniper" ? 0.05 : gun.id === "shotgun" ? 0.045 : 0.012;
    camPitch = Math.min(PITCH_MAX, camPitch + kick);
    recoil += kick;
    kickWeapon(playerRig, gun.id === "sniper" ? 1.5 : gun.id === "shotgun" ? 1.25 : gun.id === "smg" ? 0.32 : 0.45);
    // aiming a scoped gun: no muzzle flash on the gun (it sits right in front of the camera and blocks the scope)
    const scopeView = scopedGun() && adsT > 0.2;
    if (scopeView) playerRig.fx.flash = 0;
    shake = Math.min(0.25, shake + kick);
    audio.play(gun.id === "shotgun" ? "shotgun" : gun.id === "sniper" ? "sniper" : gun.id === "smg" ? "smg" : "shot");
    muzzle = 0.22;
    // aiming down sights tightens the spread (snipers are pin-point when scoped, near useless from the hip)
    const adsK = gun.id === "sniper" ? 1 - adsT * 0.97 : gun.id === "shotgun" ? 1 - adsT * 0.25 : scopedGun() ? 1 - adsT * 0.85 : 1 - adsT * 0.62;
    const spread = (gun.id === "sniper" && adsT < 0.5 ? 0.05 : gun.spread) * (1 + bloom * (2 - adsT * 1.2)) * adsK;
    const origin = camera.position.clone();
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const advance = Math.max(0, origin.distanceTo(_v3.set(player.x, player.y + 1.4, player.z)) - 0.2);
    origin.addScaledVector(dir, advance);
    if (net) netShotBuf = [];
    for (let p = 0; p < gun.pellets; p++) {
      const d = dir.clone();
      d.x += (Math.random() - 0.5) * spread;
      d.y += (Math.random() - 0.5) * spread;
      d.z += (Math.random() - 0.5) * spread;
      d.normalize();
      const hit = queryShot(origin.x, origin.y, origin.z, d.x, d.y, d.z, gun.range, 0);
      const reach = hit ? hit.t : Math.min(40, gun.range);
      const end = origin.clone().addScaledVector(d, reach);
      // through a scope the tracer starts a few metres out, so it never covers the middle of the scope
      const from = scopeView ? Math.min(6, reach * 0.5) : 0;
      // the bullet leaves the gun's muzzle (through a scope: a few metres out along the view)
      const flash = playerRig.weapon.userData.flash as THREE.Object3D | undefined;
      if (!scopeView && flash) {
        flash.getWorldPosition(_v3);
        if (_v3.distanceTo(end) > 1) spawnTracer(_v3.x, _v3.y, _v3.z, end.x, end.y, end.z);
      } else if (reach - from > 1) spawnTracer(origin.x + d.x * from, origin.y + d.y * from, origin.z + d.z * from, end.x, end.y, end.z);
      if (!hit) {
        if (gun.pellets === 1) {
          streak = 0;
          aimStreak = 0;
        }
        continue;
      }
      if (hit.kind === "actor") {
        const a = actors.find((ac) => ac.id === hit.id);
        const mult = hit.head ? 1.75 : 1;
        if (a) hurtActor(a, gun.dmg * mult * (island ? RAR_MULT[invRarity[slot]!]! : 1), hit.head, true);
      } else if (hit.kind === "build") {
        const piece = pieces[hit.index];
        if (piece && (piece.owner !== 0 || slot === 0)) {
          hitPiece(piece, gun.id === "shotgun" ? 18 : gun.dmg, hit.x, hit.y, hit.z);
          if (piece.hp <= 0) {
            audio.play("break");
            if (piece.owner === 0) gain(piece.mat, 4);
          }
        }
      } else if (hit.veh != null) damageVehicle(vehicles[hit.veh]!, gun.dmg * (gun.id === "shotgun" ? 0.6 : 1), hit.x, hit.y, hit.z);
      else if (hit.box && patchOf(hit.box)) hitPatch(patchOf(hit.box)!, gun.dmg * (gun.id === "shotgun" ? 0.6 : 1), hit.x, hit.y, hit.z);
      else if (!shatter(hit.box)) spawnDecal(hit.x, hit.y, hit.z);
    }
    if (netShotBuf) {
      netSend({ t: "f", k: gun.id, tr: netShotBuf }, { unreliable: true });
      netShotBuf = null;
    }
    if (mag[gun.mag] <= 0 && reserve[gun.mag] > 0) startReload();
    checkRound();
  }

  function startReload() {
    const gun = currentGun();
    if (!gun || reloadT > 0 || mag[gun.mag] >= (gun.mag === "ar" ? 30 : gun.mag === "shotgun" ? 5 : gun.mag === "smg" ? 25 : 1)) return;
    if (reserve[gun.mag] <= 0) return;
    reloadT = gun.id === "sniper" ? 2.1 : gun.id === "shotgun" ? 1.7 : gun.id === "smg" ? 1.3 : 1.5;
    reloadDur = reloadT;
    audio.play(gun.id === "sniper" ? "reloadSniper" : gun.id === "shotgun" ? "reloadShotgun" : gun.id === "smg" ? "reloadSmg" : "reload");
  }

  function finishReload() {
    const gun = currentGun();
    if (!gun) return;
    const cap = gun.mag === "ar" ? 30 : gun.mag === "shotgun" ? 5 : gun.mag === "smg" ? 25 : 1;
    const need = cap - mag[gun.mag];
    const take = Math.min(need, reserve[gun.mag]);
    mag[gun.mag] += take;
    reserve[gun.mag] -= take;
  }

  /* ---------- harvesting weak points (Fortnite's blue circle) ---------- */
  const weak = { key: null as object | null, x: 0, y: 0, z: 0, life: 0, pop: 0, px: 0, py: 0, pz: 0 };
  const weakTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 10, 64, 64, 62);
    grd.addColorStop(0, "rgba(120,220,255,0.95)");
    grd.addColorStop(0.45, "rgba(40,150,255,0.75)");
    grd.addColorStop(0.75, "rgba(30,110,255,0.35)");
    grd.addColorStop(1, "rgba(30,110,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.lineWidth = 7;
    g.beginPath();
    g.arc(64, 64, 40, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(64, 64, 11, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const weakSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: weakTex, transparent: true, depthTest: false, depthWrite: false }));
  weakSprite.renderOrder = 5;
  weakSprite.visible = false;
  scene.add(weakSprite);
  const weakPop = new THREE.Sprite(new THREE.SpriteMaterial({ map: weakTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  weakPop.renderOrder = 5;
  weakPop.visible = false;
  scene.add(weakPop);
  /** Put the weak point on the side of a round object facing the player. */
  function placeWeakRound(key: object, cx: number, cz: number, r: number, y0: number, y1: number) {
    const ang = Math.atan2(player.x - cx, player.z - cz) + (Math.random() - 0.5) * 1.3;
    weak.key = key;
    weak.x = cx + Math.sin(ang) * r;
    weak.z = cz + Math.cos(ang) * r;
    weak.y = y0 + Math.random() * Math.max(0.1, y1 - y0);
    weak.life = 4.5;
  }
  /** Put the weak point on a flat surface around where it was hit. */
  function placeWeakFlat(key: object, x: number, y: number, z: number) {
    const dx = x - player.x;
    const dz = z - player.z;
    const l = Math.hypot(dx, dz) || 1;
    const tx = -dz / l;
    const tz = dx / l;
    const off = (Math.random() - 0.5) * 1.6;
    weak.key = key;
    weak.x = x + tx * off - (dx / l) * 0.06;
    weak.z = z + tz * off - (dz / l) * 0.06;
    weak.y = Math.max(player.y + 0.4, Math.min(player.y + 2.1, y + (Math.random() - 0.5) * 1.1));
    weak.life = 4.5;
  }
  /** True when the crosshair is on the current weak point of `key`. */
  function aimOnWeak(key: object) {
    if (weak.key !== key || weak.life <= 0) return false;
    viewRay(_rayO, _rayD);
    const lx = weak.x - _rayO.x;
    const ly = weak.y - _rayO.y;
    const lz = weak.z - _rayO.z;
    const t = lx * _rayD.x + ly * _rayD.y + lz * _rayD.z;
    if (t < 0) return false;
    const d = Math.hypot(lx - _rayD.x * t, ly - _rayD.y * t, lz - _rayD.z * t);
    return d < 0.42 + t * 0.02;
  }
  function weakCrit() {
    weak.pop = 0.3;
    weak.px = weak.x;
    weak.py = weak.y;
    weak.pz = weak.z;
    audio.play("weak");
  }
  function updateWeak(dt: number, time: number) {
    weak.life -= dt;
    if (weak.key && (weak.life <= 0 || Math.hypot(weak.x - player.x, weak.z - player.z) > 7)) weak.key = null;
    weakSprite.visible = !!weak.key && player.alive;
    if (weakSprite.visible) {
      weakSprite.position.set(weak.x, weak.y, weak.z);
      const s = 0.52 + Math.sin(time * 9) * 0.05;
      weakSprite.scale.set(s, s, 1);
      (weakSprite.material as THREE.SpriteMaterial).opacity = Math.min(1, weak.life * 2);
    }
    weak.pop = Math.max(0, weak.pop - dt);
    weakPop.visible = weak.pop > 0;
    if (weakPop.visible) {
      const k = 1 - weak.pop / 0.3;
      weakPop.position.set(weak.px, weak.py, weak.pz);
      weakPop.scale.setScalar(0.5 + k * 1.1);
      (weakPop.material as THREE.SpriteMaterial).opacity = 1 - k;
    }
  }

  let meleeLog = "";
  /** The pickaxe sound for what you hit: real wood, stone and metal hits (Kenney Impact Sounds, CC0). */
  const pickSfx = (m: BuildMat | string | undefined) => (m === "metal" ? "pickMetal" : m === "brick" ? "pickBrick" : "pickWood") as "pickWood" | "pickBrick" | "pickMetal";
  function melee() {
    if (swing > 0 || !player.alive || drop) return;
    swing = SWING;
    playerRig.fx.combo++;
    audio.play("swing");
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    if (island) {
      let done = false;
      for (const h of island.harvest) {
        if (!h.alive) continue;
        const dx = h.x - player.x;
        const dz = h.z - player.z;
        const d = Math.hypot(dx, dz);
        if (d > h.r + 1.5 || dx * fx + dz * fz < 0.15 * d || player.y > h.y + h.height + 1 || player.y + 2.2 < h.y) continue;
        const crit = aimOnWeak(h);
        meleeLog = `harvest ${h.kind}`;
        h.hp -= crit ? 2 : 1;
        h.hit(fx, fz);
        const give = crit ? h.give * 2 : h.give;
        gain(h.mat, give);
        floatAt(h.x, player.y + 1.8, h.z, `+${give}`, crit);
        if (crit) weakCrit();
        // the weak point appears after the first hit, then jumps to a new spot on every crit
        if (crit || weak.key !== h) {
          const yTop = Math.min(h.y + h.height * 0.85, player.y + 2.1);
          const yBot = Math.max(h.y + 0.35, player.y + 0.3);
          const r = h.kind === "tree" ? Math.max(0.3, h.r * 0.3) : h.kind === "car" ? 1.05 : h.kind === "rock" ? Math.max(0.6, h.r - 0.75) : 0.62;
          placeWeakRound(h, h.x, h.z, r, yBot, Math.max(yBot + 0.2, yTop));
        }
        spawnChunks(h.mat, player.x + fx * 1.1, player.y + 1.2, player.z + fz * 1.1, 4, 2.2, false);
        audio.play(pickSfx(h.mat));
        if (h.hp <= 0) {
          h.alive = false;
          h.hide();
          if (net) netSend({ t: "hv", i: island.harvest.indexOf(h) });
          if (weak.key === h) weak.key = null;
          audio.play("break");
          spawnChunks(h.mat, h.x, h.y + 1, h.z, 12, 3, true);
        }
        done = true;
        break;
      }
      if (!done) {
        // the swing goes where you look: low fences and benches, or a roof edge above you
        const lp = THREE.MathUtils.clamp(camPitch, -0.9, 0.9);
        const ddx = fx * Math.cos(lp);
        const ddy = Math.sin(lp);
        const ddz = fz * Math.cos(lp);
        let sh = queryShot(player.x, player.y + 1.3, player.z, ddx, ddy, ddz, 2.8, 0);
        meleeLog = sh ? `${sh.kind} t${sh.t.toFixed(2)} ${sh.kind === "ground" && sh.box ? `box ${(sh.box.maxX - sh.box.minX).toFixed(2)}x${(sh.box.maxY - sh.box.minY).toFixed(2)}x${(sh.box.maxZ - sh.box.minZ).toFixed(2)} brk ${breakable(sh.box)} glass ${!!sh.box.glass} door ${sh.box.door}` : ""}` : "nothing";
        // thin trim, frames and unbreakable bits in front of a wall don't stop the swing reaching the wall
        for (let k = 0; k < 3 && sh?.kind === "ground" && sh.box && sh.veh == null && !sh.box.glass && !patchOf(sh.box) && !breakable(sh.box) && sh.t < 2.7; k++) {
          const go = sh.t + 0.06;
          const nx = queryShot(player.x + ddx * go, player.y + 1.3 + ddy * go, player.z + ddz * go, ddx, ddy, ddz, 2.8 - go, 0);
          sh = nx ? { ...nx, t: nx.t + go } : null;
        }
        if (sh?.kind === "ground" && sh.veh != null) {
          const v = vehicles[sh.veh]!;
          const crit = aimOnWeak(v);
          gain("metal", crit ? 12 : 6);
          floatAt(sh.x, sh.y + 0.4, sh.z, crit ? "+12" : "+6", crit);
          if (crit) weakCrit();
          if (crit || weak.key !== v) placeWeakFlat(v, sh.x, sh.y, sh.z);
          damageVehicle(v, crit ? 60 : 30, sh.x, sh.y, sh.z);
          audio.play("pickMetal");
        } else if (sh?.kind === "ground" && sh.box?.glass) shatter(sh.box);
        else if (sh?.kind === "ground" && sh.box && patchOf(sh.box)) {
          // a wall you built into a broken house wall: it takes pickaxe hits like a build
          hitPatch(patchOf(sh.box)!, 50, sh.x, sh.y, sh.z);
          audio.play(pickSfx(patchOf(sh.box)!.mat));
        } else if (sh?.kind === "ground" && sh.box && breakable(sh.box)) {
          // everything standing on the island can be pickaxed down: house walls (just the section you
          // hit), fences, furniture, props. Floors, roofs and foundations stay so the ground stays whole.
          const box = sh.box;
          const crit = aimOnWeak(box);
          const m = box.mat ?? "wood";
          if (box.mat) {
            gain(box.mat, crit ? 8 : 4);
            floatAt(sh.x, sh.y + 0.4, sh.z, crit ? "+8" : "+4", crit);
          }
          if (crit) weakCrit();
          const left = (worldHp.get(box) ?? worldMaxHp(box)) - (crit ? 100 : 50);
          worldHp.set(box, left);
          spawnChunks(m, sh.x, sh.y, sh.z, 4, 2, false);
          audio.play(pickSfx(m));
          if (left <= 0) {
            const c = island.breakBox(box);
            if (c && box.wall) brokenPanels.add(box.wall);
            if (c && net) netSend({ t: "wb", i: island.boxes.indexOf(box) });
            if (weak.key === box) weak.key = null;
            if (c) {
              const big = Math.max(box.maxX - box.minX, box.maxZ - box.minZ, box.maxY - box.minY);
              spawnChunks(m, c[0], c[1], c[2], Math.min(22, 8 + Math.round(big * 2)), 3, true);
              audio.play("break");
            }
          } else if (crit || weak.key !== box) placeWeakFlat(box, sh.x, sh.y, sh.z);
        }
      }
    }
    for (const tree of trees) {
      if (tree.hp <= 0) continue;
      const dx = tree.x - player.x;
      const dz = tree.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.1 && dx * fx + dz * fz > 0.2) {
        tree.hp--;
        audio.play("pickWood");
        if (tree.hp <= 0) {
          tree.mesh.visible = false;
          if (net) netSend({ t: "tree", i: trees.indexOf(tree) });
          gain("wood", 35);
          say("+35 wood");
          audio.play("break");
        }
      }
    }
    // Box Fight: a reset button in front of you
    const rb = boxFight ? resetButtonAimed() : null;
    if (rb) {
      meleeLog = "reset button";
      if (rb.cd > 0) {
        say(`Reset ready in ${Math.ceil(rb.cd)}s`);
        audio.play("empty");
        return;
      }
      resetSide(rb.side, rb);
      if (net) netSend({ t: "rst", s: rb.side, z: rb.z });
      return;
    }
    for (const a of actors) {
      if (!a.alive) continue;
      const dx = a.x - player.x;
      const dz = a.z - player.z;
      if (Math.hypot(dx, dz) < 2.6 && dx * fx + dz * fz > 0.15) hurtActor(a, 28, false, true);
    }
    if (dirty) {
      /* builds */
    }
    const hit = queryShot(player.x, player.y + 1.2, player.z, fx, 0, fz, 3.2, 0);
    if (hit?.kind === "build") {
      const piece = pieces[hit.index];
      if (piece) {
        hitPiece(piece, 55, hit.x, hit.y, hit.z);
        audio.play(pickSfx(piece.mat));
        if (piece.hp <= 0) {
          audio.play("break");
          gain(piece.mat, 8);
        }
      }
    }
  }

  function isDown(code: string) {
    if (injected) return injected.has(code);
    return keys.has(code);
  }

  function readMove() {
    const binds = opts.getSettings().binds;
    let x = 0;
    let z = 0;
    if (isDown("KeyW") || isDown("ArrowUp") || isDown(binds.jump) && false) z += 1;
    if (isDown("KeyS") || isDown("ArrowDown")) z -= 1;
    if (isDown("KeyD") || isDown("ArrowRight")) x += 1;
    if (isDown("KeyA") || isDown("ArrowLeft")) x -= 1;
    if (!injected) {
      x += opts.pad.moveX;
      z += opts.pad.moveY;
    }
    return { x, z };
  }

  // yaw 0 faces world -Z. +yaw turns toward -X (screen-left from the chase cam).
  // forward = (-sin yaw, 0, -cos yaw), right = (cos yaw, 0, -sin yaw)
  // A strafes on -right, which is screen-left. Body yaw eases toward the
  // move vector so W+A increases yaw; aim and shots stay on camera yaw.
  function updatePlayer(dt: number) {
    if (player.knocked) {
      // knocked: no building, editing, emotes or sprinting; you can only crawl
      buildKind = null;
      if (editPiece >= 0) leaveEdit();
      emote = null;
      tacT = 0;
    }
    const st = opts.getSettings();
    const sens = (0.0004 + (st.mouseSens / 100) * 0.0042) * (adsT > 0.5 ? (st.adsSens / 100) * (scoped() ? 0.45 : 1) : 1);
    const lookX = opts.pad.lookX;
    const lookY = opts.pad.lookY;
    opts.pad.lookX = 0;
    opts.pad.lookY = 0;
    camYaw -= lookX * (0.004 + (st.gamepadSens / 100) * 0.01);
    const my = st.invertY ? -lookY : lookY;
    camPitch -= my * (0.0035 + (st.gamepadSens / 100) * 0.008);
    camPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, camPitch));
    if (recoil > 0) {
      const rec = recoil * Math.min(1, dt * 8);
      recoil -= rec;
      camPitch = Math.max(PITCH_MIN, camPitch - rec);
    }

    if (drop) {
      updateDrop(dt);
      return;
    }
    if (driving) {
      updateDriving(dt);
      return;
    }
    if (duel && (duel.freeze > 0 || duel.over > 0)) {
      // round countdown / round over: hold still (gravity still applies)
      player.vx = player.vz = 0;
      player.slide = 0;
      moveBody(player, dt, PLAYER_GRAVITY);
      return;
    }
    const wish = readMove();
    const forwardX = -Math.sin(camYaw);
    const forwardZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);
    let mx = forwardX * wish.z + rightX * wish.x;
    let mz = forwardZ * wish.z + rightZ * wish.x;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    // Speeds (m/s), close to Fortnite's (it runs about 5.5 and sprints about 6.5): run 5.6, sprint 7.2 (on its
    // own with "Sprint by default"), and holding the sprint key gives a faster sprint on top. Sprinting works
    // forward and sideways (not backwards); no sprinting while aiming, crouched, building or editing.
    const sprintKey = isDown(st.binds.sprint) || !!opts.pad.sprint;
    const sprintPress = sprintKey && !sprintWas;
    sprintWas = sprintKey;
    const autoSprint = st.sprintByDefault !== false;
    const crouchKey = isDown(st.binds.crouch) || !!opts.pad.crouch;
    const slideKey = isDown(st.binds.slide ?? "KeyG") || !!opts.pad.slide;
    const dirOk = wish.z > -0.3 && len > 0.4;
    const wasSprinting = sprinting;
    // like Fortnite, holding a build piece or editing drops you from a sprint to a steady run, so you don't
    // overshoot the piece you're building or editing
    const building = buildKind != null || editPiece >= 0;
    // Tactical sprint, like Fortnite: tap the sprint key (no holding) for a fast sprint that lasts up to
    // TAC_TIME seconds, with the weapon put away. Tap again, stop, go backwards, crouch, aim, shoot, swing,
    // build or edit and it ends.
    const triggerHeld = mouse.l || opts.pad.fire;
    if (sprintPress) tacT = tacT > 0 ? 0 : TAC_TIME;
    if (tacT > 0) {
      tacT -= dt;
      tacStill = len < 0.4 ? tacStill + dt : 0;
      if (building || crouchKey || adsT > 0.3 || wish.z < -0.3 || tacStill > 0.3 || emote) tacT = 0;
      else if (triggerHeld) {
        tacT = 0;
        // the weapon comes back out first: no shot or swing on the click that ended the sprint
        tacRaise = TAC_RAISE;
      }
    }
    const canSprint = !crouchKey && !building && adsT < 0.3 && dirOk && (player.grounded || sprinting || player.slide > 0);
    sprinting = (autoSprint || tacT > 0) && canSprint && !player.knocked;
    const fast = sprinting && tacT > 0 && wish.z > 0.3;
    if (fast) fastSprint = true;
    else if (player.grounded || !sprinting || tacT <= 0) fastSprint = false;
    // Slide, like Fortnite (on its own key): press it while sprinting. A burst of speed that fades out on flat
    // ground; down a slope it keeps going and picks up speed until the slope runs out. You can aim and shoot
    // while sliding, and jumping out of it keeps the speed.
    // (one press slides, no holding; pressing it again stands you back up)
    const slideTap = slideKey && !slideWas;
    const slidePress = slideTap && wasSprinting;
    slideWas = slideKey;
    slideCd = Math.max(0, slideCd - dt);
    const hspd = Math.hypot(player.vx, player.vz);
    if (slidePress && player.slide <= 0 && slideCd <= 0 && player.grounded && hspd > 5 && editPiece < 0) {
      player.slide = SLIDE_TIME;
      const boost = Math.max(hspd + 2.4, SLIDE_SPEED);
      player.vx = (player.vx / hspd) * boost;
      player.vz = (player.vz / hspd) * boost;
      slideGrad = 0;
      slideX = player.x;
      slideY = player.y;
      slideZ = player.z;
    }
    if (player.slide > 0) {
      // (going downhill the slide never runs out while you hold the key)
      if (slideGrad > -0.12) player.slide -= dt;
      const sp = Math.hypot(player.vx, player.vz);
      // press slide again, slow right down or start editing: the slide ends (crouch held, you stay crouched)
      if (player.slide <= 0 || (slideTap && player.slide < SLIDE_TIME - 0.15) || sp < 3.6 || editPiece >= 0) {
        player.slide = 0;
        slideCd = 0.25;
      }
    }
    const sliding = player.slide > 0;
    player.crouch = crouchKey || sliding || player.knocked;
    const speed = player.knocked ? 1.5 : sliding ? 0 : player.crouch ? 3.3 : fastSprint ? 8.8 : sprinting ? 7.2 : 5.6;
    const slow = (healT > 0 ? 0.45 : 1) * (island && player.y < 0.3 && island.wet(player.x, player.z) ? 0.62 : 1) * (1 - adsT * 0.42);
    let tx = mx * speed * slow;
    let tz = mz * speed * slow;
    if (sliding) {
      // the slide keeps its own momentum: friction slows it on the flat, a downhill speeds it up (and uphill
      // stops it quickly), the keys steer it
      const sp = Math.hypot(player.vx, player.vz);
      const g = THREE.MathUtils.clamp(slideGrad, -1.2, 1.2);
      const accel = player.grounded ? -g * 14 : 0;
      const ns = THREE.MathUtils.clamp(sp + (accel - (g < -0.12 ? 0.8 : SLIDE_DECEL)) * dt, 0, 17);
      let dx = player.vx / sp;
      let dz = player.vz / sp;
      if (len > 0.2) {
        const steer = Math.min(1, 3 * dt);
        dx += (mx - dx) * steer;
        dz += (mz - dz) * steer;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl;
        dz /= dl;
      }
      player.vx = dx * ns;
      player.vz = dz * ns;
      tx = player.vx;
      tz = player.vz;
    } else if (player.grounded) {
      const k = 1 - Math.exp(-16 * dt);
      player.vx += (tx - player.vx) * k;
      player.vz += (tz - player.vz) * k;
    } else {
      // in the air: good steering, and a jump keeps the speed it took off with (a slide jump stays fast)
      const cur = Math.hypot(player.vx, player.vz);
      const want = Math.hypot(tx, tz);
      if (cur > want && want > 0.1 && player.vx * tx + player.vz * tz > 0) {
        const keep = cur * Math.exp(-0.25 * dt);
        tx = (tx / want) * keep;
        tz = (tz / want) * keep;
      }
      const k = 1 - Math.exp(-7 * dt);
      player.vx += (tx - player.vx) * k;
      player.vz += (tz - player.vz) * k;
    }

    const moving = Math.hypot(tx, tz) > 0.4;
    // with a gun out the character keeps facing where the camera looks (strafing / backpedalling), so the
    // gun stays up in front instead of the body turning away and hiding it
    const gunOut = !!currentGun() && !buildKind;
    const aiming = mouse.r || opts.pad.aim || mouse.l || buildKind != null || gunOut;
    // moving, jumping, aiming, shooting or building stops an emote (like Fortnite)
    if (emote && (moving || mouse.r || opts.pad.aim || mouse.l || buildKind != null || editPiece >= 0 || !player.grounded || isDown("Space") || isDown(st.binds.jump) || opts.pad.jump)) emote = null;
    if (emote) {
      emote.t += dt;
      player.yaw += angDelta(player.yaw, emote.yaw) * Math.min(1, 10 * dt);
    } else {
      // like 1v1.LOL the character always faces where you look: pressing back backpedals and the side keys
      // strafe, instead of the body turning round to run toward the camera
      // (straight away: the body never lags behind the camera, so the arms don't swing across it as you turn)
      player.yaw = camYaw;
    }
    void aiming;

    const jumpPressed = isDown("Space") || isDown(st.binds.jump) || opts.pad.jump;
    if (jumpPressed) player.jumpBuf = 0.14;
    else player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    if (player.grounded) player.coyote = 0.12;
    else player.coyote = Math.max(0, player.coyote - dt);
    if (player.knocked) player.jumpBuf = 0;
    if (player.jumpBuf > 0 && player.coyote > 0) {
      player.vy = JUMP_SPEED;
      if (player.slide > 0) {
        player.slide = 0;
        slideCd = 0.35;
      }
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuf = 0;
      // (no jump sound)
    }
    const wasAir = !player.grounded;
    const vyBefore = player.vy;
    moveBody(player, dt, PLAYER_GRAVITY);
    if (arena) {
      // the 1v1 map's edge holds you in whatever pushed you (a wall going up, stairs lifting you)
      const lim = fightHalf - 0.45;
      if (Math.abs(player.x) > lim) {
        player.x = Math.sign(player.x) * lim;
        player.vx = 0;
      }
      if (Math.abs(player.z) > lim) {
        player.z = Math.sign(player.z) * lim;
        player.vz = 0;
      }
      if (boxFight) keepInHall(player);
    }
    if (player.slide > 0) {
      // measure the slope you're sliding on (smoothed over the last few steps)
      const run = Math.hypot(player.x - slideX, player.z - slideZ);
      if (player.grounded && run > 0.05) slideGrad += ((player.y - slideY) / run - slideGrad) * Math.min(1, 10 * dt);
      slideX = player.x;
      slideY = player.y;
      slideZ = player.z;
    }
    // fall damage (battle royale and 1v1, like Fortnite): a drop of about three build levels starts to hurt,
    // around eight levels is deadly; it comes off health only, shields don't stop it
    if (wasAir && player.grounded && !drop && !freeBuild && (island || duel)) {
      const impact = -vyBefore;
      if (impact > FALL_SAFE) {
        const dmg = Math.round((impact - FALL_SAFE) * FALL_DMG);
        if (dmg >= 1) {
          hurtPlayer(dmg, "a long fall", undefined, true);
        }
      }
    }
    airT = player.grounded ? 0 : airT + dt;
    if (player.y < -8 && player.alive && !ended) {
      if (preT > 0) {
        const [sx, sz] = spawnPoints(16)[0]!;
        player.x = sx;
        player.z = sz;
        player.y = groundHeight(sx, sz);
        player.vy = 0;
      } else if (mode.aim) {
        player.x = 0;
        player.z = 8;
        player.y = 2;
        player.vy = 0;
      } else if (freeBuild) {
        // Free Build: back to the spawn pad, no damage
        player.x = 0;
        player.z = ARENA_SPAWN;
        player.y = 0;
        player.vx = player.vy = player.vz = 0;
      } else hurtPlayer(100, "the void");
    }
  }

  function viewRay(origin: THREE.Vector3, dir: THREE.Vector3) {
    // always through the crosshair in the middle of the screen, like Fortnite (it used to follow the mouse
    // pointer whenever the mouse wasn't captured, so builds and edits jumped to wherever the pointer was)
    camera.getWorldDirection(dir);
    origin.copy(camera.position);
    const adv = Math.max(0, origin.distanceTo(_v2.set(player.x, player.y + 1.3, player.z)) - 0.15);
    origin.addScaledVector(dir, adv);
  }

  /**
   * Fortnite only lets you edit builds close to you (about a tile and a half away), never a wall across the
   * map that happens to be under the crosshair.
   */
  const EDIT_REACH = CELL * 1.6;
  function inEditReach(x: number, y: number, z: number) {
    return Math.hypot(x - player.x, y - (player.y + 1.2), z - player.z) <= EDIT_REACH;
  }

  function closestOwnPiece(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    let best = -1;
    let bestD = 3.8;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (!p || p.owner !== 0) continue;
      if (camPitch > -0.55 && underPlayer(p)) continue;
      const cx = (p.ix + 0.5) * CELL;
      const cy = p.base + (p.kind === "floor" ? 0.2 : CELL_H * 0.45);
      const cz = (p.iz + 0.5) * CELL;
      const [ax, az] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
      if (!inEditReach(ax, cy, az)) continue;
      const lx = cx - ox;
      const ly = cy - oy;
      const lz = cz - oz;
      const t = lx * dx + ly * dy + lz * dz;
      if (t < 0.3 || t > 18) continue;
      const d = Math.hypot(lx - dx * t, ly - dy * t, lz - dz * t);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function cellGround(ix: number, iz: number) {
    const cx = (ix + 0.5) * CELL;
    const cz = (iz + 0.5) * CELL;
    const center = island ? surfaceAt(cx, cz, player.y + 1.5) : groundHeight(cx, cz);
    if (center < -8) return center;
    const dx = player.x - cx;
    const dz = player.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const ex = cx + (dx / len) * CELL * 0.42;
    const ez = cz + (dz / len) * CELL * 0.42;
    const edge = island ? surfaceAt(ex, ez, player.y + 1.5) : groundHeight(ex, ez);
    return Math.max(Math.min(center, edge), center - 0.9);
  }

  /**
   * Which way a wall or stairs faces: set by the way the player is looking (snapped to the grid), with a
   * little stickiness so the piece doesn't flip back and forth when you look along a diagonal. It only
   * turns when the player turns (or rotates it with the wheel / middle mouse).
   */
  let lookRot = 0;
  function facingRot(_ix?: number, _iz?: number) {
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const ang = Math.atan2(fx, fz); // 0 = +z, +pi/2 = +x
    const cur = (lookRot * Math.PI) / 2;
    const off = Math.atan2(Math.sin(ang - cur), Math.cos(ang - cur));
    if (Math.abs(off) > Math.PI / 4 + 0.14) lookRot = ((Math.round(ang / (Math.PI / 2)) % 4) + 4) % 4;
    return lookRot;
  }

  /**
   * Highest ground (terrain or solid props, not builds) under a piece's footprint: the whole cell
   * for floors, ramps and cones, the wall's own edge for walls. A piece placed at this height sits on
   * the slope instead of sinking into it.
   */
  function groundFit(kind: BuildKind, ix: number, iz: number, rot: number) {
    const cx = (ix + 0.5) * CELL;
    const cz = (iz + 0.5) * CELL;
    const pts: [number, number][] = [];
    if (kind === "wall") {
      const yaw = rot * (Math.PI / 2);
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const lz = -CELL / 2 + TH / 2;
      for (let k = -2; k <= 2; k++) {
        const lx = (k / 2) * CELL * 0.46;
        pts.push([cx + lz * sn + lx * c, cz + lz * c - lx * sn]);
      }
    } else for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) pts.push([cx + i * CELL * 0.46, cz + j * CELL * 0.46]);
    let hi = -Infinity;
    for (const [x, z] of pts) {
      let h = groundHeight(x, z);
      if (island) h = Math.max(h, staticTop(x, z, player.y + 1.5, true));
      if (h > -8) hi = Math.max(hi, h);
    }
    return hi;
  }

  function connectBase(ix: number, iz: number, kind: BuildKind, rot: number, dy: number) {
    const fit = groundFit(kind, ix, iz, rot);
    const g = cellGround(ix, iz);
    // looking steeply up builds a level higher (floors/cones over your head, walls above)
    const lift = 0;
    const grounded = g > -8 && player.y < g + 1.1;
    let base: number;
    let best: number;
    if (grounded && fit > -8) {
      // on the ground: sit the piece on the terrain under it
      base = Math.max(fit, 0) + lift;
      best = 0;
    } else if (island && player.grounded && !cellPieces(Math.floor(player.x / CELL), Math.floor(player.z / CELL)).some((p) => p.kind !== "wall" && Math.abs((pieceTop(p, player.x, player.z)?.top ?? -99) - player.y) < 0.3)) {
      // standing on the world (a house floor, a roof, a dock), not on builds: pieces start where you stand,
      // not on the 4 m grid of build levels
      base = player.y;
      best = 0.3;
    } else {
      // (falling - a waterfall - your level is the one you're dropping onto, below you, not the one you just left)
      const hint = grounded ? Math.max(g, 0) + lift : player.y + (player.vy < -1 ? -1.2 : 0.35) + lift;
      base = snapBase(hint);
      best = Math.abs(base - hint);
    }
    const floorY = fit > -8 ? Math.max(fit, 0) + lift : -Infinity;
    const target = base;
    let matched = false;
    // neighbours are judged by where pieces really are (a wall's middle is on its edge), so the four walls
    // of a box, the floor inside it and the stairs next to it all count as touching and share one level
    const [ax, az] = pieceAnchor(kind, ix, iz, rot);
    for (const p of pieces) {
      const [bx, bz] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
      const gap = Math.hypot(ax - bx, az - bz);
      if (gap > CELL * 1.05) continue;
      const manh = gap < CELL * 0.3 || (p.ix === ix && p.iz === iz) ? 0 : 1;
      if (p.hp <= 0) continue;
      // on the ground: a build next to (or in) this square sets the level - the storey of its levels nearest the
      // terrain here (sunk a little into a slope or raised over it on a foundation), so pieces built side by side
      // always line up, however the ground slopes between them
      if (grounded && fit > -8) {
        const lv = levelNear(phaseOf(p.base), floorY);
        const d = Math.abs(lv - floorY) + gap * 0.01;
        if (!matched || d < best) {
          base = lv;
          best = d;
          matched = true;
        }
        continue;
      }
      if (manh === 0) continue;
      // off the ground: the neighbour's storey nearest where you're building (its own level or its top
      // edge, or any storey of it), never pulling a piece down into the ground
      const lv = phaseOf(p.base) + Math.floor((target - phaseOf(p.base) + CELL_H * 0.5) / CELL_H) * CELL_H;
      if (lv < floorY - 2.15) continue;
      const d = Math.abs(lv - target) + gap * 0.01;
      if (d <= CELL_H * 0.6 && (!matched || d < best)) {
        base = lv;
        best = d;
        matched = true;
      }
    }
    // nothing right beside it, but builds close by (a square or so away): their levels, so it still lines up
    if (!matched) {
      const ph = nearPhase(ax, az, base);
      if (ph != null) base = levelNear(ph, grounded && fit > -8 ? floorY : base);
    }
    // (never deeper than 2 m into the ground: a storey up)
    if (fit > -8) while (base < Math.max(fit, 0) - 2.15) base += CELL_H;
    return Math.round(base * 1000) / 1000;
  }

  /** Where the line of sight from the head first meets something you can stand on (ground or builds). */
  let placeDebug: Record<string, boolean> | null = null;
  function lookDownHit(): { x: number; y: number; z: number } | null {
    // along the crosshair (from beside your head, where the view ray passes you), so the spot is the one you
    // see under the crosshair, holes in your builds included
    viewRay(_rayO, _rayD);
    const dx = _rayD.x;
    const dy = _rayD.y;
    const dz = _rayD.z;
    const ox = _rayO.x;
    const oy = _rayO.y;
    const oz = _rayO.z;
    for (let t = 0.1; t < 16; t += 0.15) {
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      const g = surfaceAt(x, z, y, false);
      if (g >= y - 0.02) return { x, y: g, z };
    }
    return null;
  }

  /**
   * The cone or stairs at about level `lv` that the crosshair looks into (on your square or next to it), when a
   * floor can go underneath it: [ix, iz, base].
   */
  function slopeAimed(lv: number): [number, number, number] | null {
    const pcx = Math.floor(player.x / CELL);
    const pcz = Math.floor(player.z / CELL);
    for (let t = 0.2; t < CELL * 2; t += 0.15) {
      const x = _rayO.x + _rayD.x * t;
      const y = _rayO.y + _rayD.y * t;
      const z = _rayO.z + _rayD.z * t;
      const hx = Math.floor(x / CELL);
      const hz = Math.floor(z / CELL);
      if (Math.abs(hx - pcx) > 1 || Math.abs(hz - pcz) > 1 || y > lv + CELL_H + 0.2) break;
      for (const p of cellPieces(hx, hz)) {
        if ((p.kind !== "pyramid" && p.kind !== "ramp") || Math.abs(p.base - lv) > 0.6) continue;
        const top = pieceTop(p, x, z);
        if (!top || y > top.top + 0.05 || y < p.base - 0.2) continue;
        if (playerSupport("floor", hx, hz, 0, p.base) && !duplicate("floor", hx, hz, 0, p.base)) return [hx, hz, p.base];
        return null;
      }
    }
    return null;
  }

  /**
   * The level a new piece takes next to existing builds: the nearest build's level, plus or minus whole
   * storeys, never sunk more than about half a storey into the slope under it.
   */
  function localGrid(base: number, ix: number, iz: number, kind: BuildKind, rot: number) {
    const [ax, az] = pieceAnchor(kind, ix, iz, rot);
    let ref: Piece | null = null;
    let rd = CELL * 2.6;
    for (let gx = ix - 2; gx <= ix + 2; gx++)
      for (let gz = iz - 2; gz <= iz + 2; gz++)
        for (const p of cellPieces(gx, gz)) {
          if (p.hp <= 0 || p.mask === 0 || Math.abs(p.base - base) > CELL_H * 3) continue;
          const [bx, bz] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
          const d = Math.hypot(ax - bx, az - bz);
          if (d < rd) {
            rd = d;
            ref = p;
          }
        }
    if (!ref) return base;
    // the grid level at or a little above the spot (never a whole storey up into the air), sunk into the
    // slope rather than floating over it
    let lv = ref.base + Math.floor((base - ref.base + 1.0) / CELL_H) * CELL_H;
    const fit = groundFit(kind, ix, iz, rot);
    if (fit > -8) while (lv < fit - 3.5) lv += CELL_H;
    return Math.round(lv * 1000) / 1000;
  }

  /** Looking down through an edited hole in a floor or cone at your level (next to you or under you). */
  function lookThroughHole() {
    const hit = lookDownHit();
    if (!hit || hit.y > player.y - 1.2) return false;
    const pcx = Math.floor(player.x / CELL);
    const pcz = Math.floor(player.z / CELL);
    const hx = Math.floor(hit.x / CELL);
    const hz = Math.floor(hit.z / CELL);
    if (Math.abs(hx - pcx) + Math.abs(hz - pcz) > 1) return false;
    return cellPieces(hx, hz).some((p) => (p.kind === "floor" || p.kind === "pyramid") && p.mask !== fullMask(p.kind) && p.base < player.y + 0.6 && p.base > player.y - 1.6);
  }

  /**
   * Stairs down through a hole, like Fortnite: the edited floor or cone (at about your feet, on your square or
   * the one next to it) whose cut-out part the crosshair passes through, from wherever you stand - on that
   * floor or on the one beside it. Gives the square and the level below: [ix, iz, base].
   */
  function holeAimed(): [number, number, number] | null {
    viewRay(_rayO, _rayD);
    if (_rayD.y > -0.08) return null;
    const pcx = Math.floor(player.x / CELL);
    const pcz = Math.floor(player.z / CELL);
    const hit = lookDownHit();
    let best: [number, number, number] | null = null;
    let bestT = Infinity;
    for (let gx = pcx - 1; gx <= pcx + 1; gx++)
      for (let gz = pcz - 1; gz <= pcz + 1; gz++) {
        if (Math.abs(gx - pcx) + Math.abs(gz - pcz) > 1) continue;
        const here = cellPieces(gx, gz).filter((q) => q.kind === "floor" || q.kind === "pyramid");
        for (const p of here) {
          if (p.mask === fullMask(p.kind) || p.base > player.y + 0.6 || p.base < player.y - 1.6) continue;
          const t = (p.base + 0.05 - _rayO.y) / _rayD.y;
          if (t <= 0 || t >= bestT) continue;
          const x = _rayO.x + _rayD.x * t;
          const z = _rayO.z + _rayD.z * t;
          if (Math.floor(x / CELL) !== gx || Math.floor(z / CELL) !== gz) continue;
          // the crosshair crosses that level where nothing on the square is solid (cut out of the floor and the cone)
          // (a cone counts only where it comes right down to that level: higher up it's over your head, and the
          // crosshair passes under it)
          if (
            here.some((q) => {
              if (Math.abs(q.base - p.base) >= 0.1) return false;
              const top = pieceTop(q, x, z);
              return top != null && (q.kind !== "pyramid" || top.top < q.base + 0.35);
            })
          )
            continue;
          // ...and nothing solid in the way before it gets there
          if (hit && hit.y > p.base - 0.3 && Math.hypot(hit.x - _rayO.x, hit.z - _rayO.z) < Math.hypot(x - _rayO.x, z - _rayO.z) - 0.1) continue;
          bestT = t;
          best = [gx, gz, p.base];
        }
      }
    if (!best) return null;
    const [hx, hz, lv] = best;
    // (a storey down, or on the ground there - at a level of the same build, so it lines up)
    return [hx, hz, Math.max(lv - CELL_H, levelNear(phaseOf(lv), Math.max(0, groundFit("ramp", hx, hz, facingRot()))))];
  }

  function inFootprint(ix: number, iz: number) {
    return player.x > ix * CELL + 0.2 && player.x < (ix + 1) * CELL - 0.2 && player.z > iz * CELL + 0.2 && player.z < (iz + 1) * CELL - 0.2;
  }

  function wallHitsPlayer(ix: number, iz: number, base: number, rot: number) {
    const yaw = rot * (Math.PI / 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const lz = -CELL / 2 + TH / 2;
    const cx = (ix + 0.5) * CELL + lz * s;
    const cz = (iz + 0.5) * CELL + lz * c;
    const hx = (Math.abs(c) * CELL + Math.abs(s) * TH) / 2;
    const hz = (Math.abs(s) * CELL + Math.abs(c) * TH) / 2;
    const y0 = base;
    const y1 = base + CELL_H;
    if (player.y + 1.6 < y0 || player.y + 0.2 > y1) return false;
    const nx = Math.max(cx - hx, Math.min(player.x, cx + hx));
    const nz = Math.max(cz - hz, Math.min(player.z, cz + hz));
    return (nx - player.x) ** 2 + (nz - player.z) ** 2 < 0.42 ** 2;
  }

  function overlapsPlayer(kind: BuildKind, ix: number, iz: number, base: number, rot: number) {
    // stairs and cones can go on the square you stand in (like Fortnite): they lift you onto them
    if (kind === "floor" || kind === "ramp" || kind === "pyramid") return false;
    // a wall that would clip you still goes up (Fortnite): it nudges you back onto your side of it
    if (kind === "wall") return false;
    const head = player.y + (player.crouch ? 1.05 : 1.62);
    if (head < base + 0.25 || player.y > base + CELL_H - 0.05) return false;
    return inFootprint(ix, iz);
  }

  /**
   * Where the held piece goes. Like Fortnite and 1v1.LOL this is decided by where you stand and which way you
   * face, never by what the crosshair happens to hit, so the same aim always gives the same spot:
   *  - walls go on the edge of your own square that you are facing
   *  - floors, stairs and cones go on the square in front of you, or your own square when you look down
   *  - the level is the one you stand on (ground pieces sit on the terrain; up on builds they line up)
   */
  /**
   * The wall spots the crosshair looks through, nearest first (where its line crosses the grid's wall lines,
   * at the level of the crossing): the first that is free and passes `ok`, or null. A wall already standing
   * in the way ends the search (you can't see past it).
   */
  const _wo = new THREE.Vector3();
  const _wd = new THREE.Vector3();
  function wallThroughCrosshair(maxDist: number, ok: (ix: number, iz: number, base: number, rot: number) => boolean): [number, number, number, number] | null {
    viewRay(_wo, _wd);
    const hits: { t: number; plane: "x" | "z"; k: number }[] = [];
    const span = (o: number, dv: number, plane: "x" | "z") => {
      if (Math.abs(dv) < 1e-4) return;
      const reach = maxDist + 6;
      const a = o / CELL;
      const b = (o + dv * reach) / CELL;
      for (let k = Math.ceil(Math.min(a, b)); k <= Math.floor(Math.max(a, b)); k++) {
        const t = (k * CELL - o) / dv;
        if (t > 0.3) hits.push({ t, plane, k });
      }
    };
    span(_wo.x, _wd.x, "x");
    span(_wo.z, _wd.z, "z");
    hits.sort((p, q) => p.t - q.t);
    for (const h of hits) {
      const x = _wo.x + _wd.x * h.t;
      const y = _wo.y + _wd.y * h.t;
      const z = _wo.z + _wd.z * h.t;
      if (Math.hypot(x - player.x, z - player.z) > maxDist) break;
      // (the camera is behind you: grid lines between it and you don't count)
      if ((x - player.x) * _wd.x + (z - player.z) * _wd.z < 0.3 * Math.hypot(_wd.x, _wd.z)) continue;
      // (the level of the builds there, so it lines up with them)
      const wph = buildPhase(x, z, y);
      const kb = wph + Math.floor((y - wph + 0.05) / CELL_H) * CELL_H;
      // the wall spot on this grid line, written as you'd build it facing that way
      let kx: number, kz: number, kr: number;
      if (h.plane === "z") {
        kx = Math.floor(x / CELL);
        kz = _wd.z > 0 ? h.k : h.k - 1;
        kr = _wd.z > 0 ? 0 : 2;
      } else {
        kz = Math.floor(z / CELL);
        kx = _wd.x > 0 ? h.k : h.k - 1;
        kr = _wd.x > 0 ? 1 : 3;
      }
      if (duplicate("wall", kx, kz, kr, kb)) break;
      // (never a wall sunk in the ground: aiming down at the ground looks at nothing to build)
      const g = Math.max(cellGround(kx, kz), kr === 0 || kr === 2 ? cellGround(kx, kz - 1) : cellGround(kx - 1, kz));
      if (kb + CELL_H < g + 0.5 || kb < -2.05) continue;
      if (ok(kx, kz, kb, kr)) return [kx, kz, kb, kr];
    }
    return null;
  }

  function placement(): { ix: number; iy: number; iz: number; rot: number; base: number; ok: boolean; why: string } | null {
    if (!buildKind || drop) return null;
    const REACH = CELL * 1.9;
    const d = facingRot(); // 0 +z, 1 +x, 2 -z, 3 -x
    const DX = [0, 1, 0, -1];
    const DZ = [1, 0, -1, 0];
    const pcx = Math.floor(player.x / CELL);
    const pcz = Math.floor(player.z / CELL);
    const down = camPitch < -0.62 || (buildKind === "ramp" && camPitch < -0.3 && lookThroughHole());
    let ix = pcx + DX[d]!;
    let iz = pcz + DZ[d]!;
    let why = "front";
    let holeBase: number | null = null;
    const throughHole = buildKind === "ramp" && camPitch < -0.15 ? holeAimed() : null;
    if (throughHole) {
      ix = throughHole[0];
      iz = throughHole[1];
      holeBase = throughHole[2];
      why = "hole";
    } else if (buildKind !== "wall" && down) {
      // looking down: the build goes on the square the crosshair is really on. Follow the line of sight from
      // your head to the first surface it meets (ground, floor, stairs, cone): an edited hole in a floor or
      // cone has no surface, so looking down through it finds the level below, and the stairs go in there.
      const hit = lookDownHit();
      if (hit) {
        const hx = Math.floor(hit.x / CELL);
        const hz = Math.floor(hit.z / CELL);
        const manh = Math.abs(hx - pcx) + Math.abs(hz - pcz);
        const stoodOn = cellPieces(pcx, pcz).find((p) => p.kind !== "wall" && Math.abs((pieceTop(p, player.x, player.z)?.top ?? -99) - player.y) < 0.5) ?? cellPieces(pcx, pcz).find((p) => p.kind === "floor" && player.y > p.base - 0.3 && player.y < p.base + 0.7);
        // (only a real hole: an edited floor or cone at your level on that square; looking off the edge of
        // your builds onto the ground keeps building at your level, like Fortnite)
        const holed = !!stoodOn && cellPieces(hx, hz).some((p) => (p.kind === "floor" || p.kind === "pyramid") && Math.abs(p.base - stoodOn.base) < 0.1 && p.mask !== fullMask(p.kind));
        if (stoodOn && holed && hit.y < player.y - 1.2 && manh <= 1) {
          ix = hx;
          iz = hz;
          holeBase = Math.max(stoodOn.base - CELL_H, levelNear(phaseOf(stoodOn.base), Math.max(0, groundFit(buildKind, hx, hz, d))));
          why = "hole";
        } else if (manh === 0) {
          ix = pcx;
          iz = pcz;
          why = "under";
        } else if (manh === 1) {
          ix = hx;
          iz = hz;
          why = "front";
        }
      } else {
        ix = pcx;
        iz = pcz;
        why = "under";
      }
    }
    // a wall on the front edge of your square is the back edge of the square in front, facing you
    let rot = buildKind === "wall" || buildKind === "ramp" ? d : 0;
    rot = (rot + userRot) & 3;
    let base = holeBase ?? connectBase(ix, iz, buildKind, rot, 0);
    // standing on stairs: the piece ahead in the way they climb goes off their top (ramp rushing); pieces
    // to the sides or behind stay at the stairs' own level
    let onStairs = false;
    let stairsBase = 0;
    // (just stepped off the top of your stairs onto the next square, still standing on their top edge: that
    // counts as being on them, so the next stairs and wall still go on from their top)
    const ownStairs = cellPieces(pcx, pcz).filter((q) => q.kind === "ramp" && player.y >= q.base - 0.2 && player.y <= q.base + CELL_H + 0.3);
    const behindStairs =
      ownStairs.length || why !== "front"
        ? []
        : cellPieces(pcx - DX[d]!, pcz - DZ[d]!).filter((q) => q.kind === "ramp" && q.rot === d && !q.stair && q.mask === 0b1111 && player.y > q.base + CELL_H - 0.7 && player.y < q.base + CELL_H + 0.3);
    for (const p of ownStairs.length ? ownStairs : behindStairs) {
      if (!ownStairs.length) {
        ix = p.ix + DX[d]!;
        iz = p.iz + DZ[d]!;
      }
      onStairs = true;
      stairsBase = p.base;
      if (why !== "front") break;
      if (!p.stair && p.mask === 0b1111 && p.rot === d) {
        base = p.base + CELL_H;
        why = "ramp-top";
        if (buildKind === "wall") {
          // a wall from stairs, like Fortnite: first on the edge at the top of your stairs (at their level, the
          // stairs' top meets its top so you walk straight over it); with that one already there (ramp
          // rushing), at the far end of the next square, where the next stairs lean on it. That one is named
          // from the square beyond it, so its thickness stands past the stairs' top instead of making a lip
          // on their last step that you got stuck on
          // (only when you're up near the top of the stairs: standing low on them, or at their foot, with a wall
          // already at their top, the wall went a whole square further on and a level up, way in front of you)
          const nextUp = cellPieces(ix, iz).some((q) => q.kind === "ramp" && q.rot === d && Math.abs(q.base - (p.base + CELL_H)) < 0.05);
          // (only while really ramp rushing - the next stairs already going up from that wall - and never with a
          // floor over your stairs: editing the wall at the top of your stairs under a floor (a triple edit)
          // then holding a wall threw it a square ahead and a level up, way in front of you)
          const ceiling = cellPieces(pcx, pcz).some((q) => q.kind === "floor" && Math.abs(q.base - (p.base + CELL_H)) < 0.05);
          const rush = nextUp && !ceiling;
          // the first free spot, nearest first: the top of your own stairs, then (ramp rushing) the far end of the
          // next stairs. With both built, it stays on the near one (looking up stacks on it). It used to jump to
          // the far one even when that was built too, two squares away, and you couldn't place a wall at all
          // unless you were right up on it
          const endFree = !duplicate("wall", ix, iz, rot, p.base);
          const fwdFree = !duplicate("wall", ix + DX[d]!, iz + DZ[d]!, rot, p.base + CELL_H);
          if (endFree || !rush || !fwdFree) {
            base = p.base;
            why = "ramp-end";
          } else {
            ix += DX[d]!;
            iz += DZ[d]!;
          }
        }
      } else {
        base = p.base;
        why = "ramp-side";
        // 90s: turned sideways once you're past halfway up your stairs, the piece goes at your level (the stairs'
        // top), not down at their foot under your feet where you couldn't even see it
        if ((d - p.rot) & 1 && player.y >= p.base + CELL_H * 0.5) {
          base = p.base + CELL_H;
          why = "ramp-90";
          // (walls go on your square's edge that way; stairs, floors and cones in your own square, the next
          // turn of the spiral)
          if (buildKind !== "wall") {
            ix = p.ix;
            iz = p.iz;
          }
        }
      }
      break;
    }
    // standing on a floor and looking straight down, stairs go underneath it, like Fortnite (edit a hole in
    // the floor and drop down the stairs below); with stairs already there they go on top as before
    if (buildKind === "ramp" && why === "under" && !onStairs) {
      // (standing up on a cone over the floor counts too: stairs can't go through the cone, so they go below)
      const fl =
        cellPieces(pcx, pcz).find((p) => p.kind === "floor" && player.y > p.base - 0.3 && player.y < p.base + 0.7) ??
        cellPieces(pcx, pcz).find((p) => p.kind === "pyramid" && player.y > p.base - 0.3 && player.y < p.base + CELL_H + 0.3);
      if (fl) {
        const below = fl.base - CELL_H;
        const ground = Math.max(0, groundFit("ramp", ix, iz, rot));
        if (below >= ground - 0.3 && !duplicate("ramp", ix, iz, rot, below)) {
          base = below;
          why = "below";
        }
      }
    }
    // standing just in front of your stairs facing up them: a wall goes at their top (a wall at their foot would
    // only block them), so you don't have to climb on first to put up the wall for a triple edit
    if (buildKind === "wall" && why === "front" && !onStairs) {
      const st = cellPieces(ix, iz).find((q) => q.kind === "ramp" && (q.rot & 3) === d && !q.stair && Math.abs(q.base - (player.grounded ? player.y : snapBase(player.y + 0.35))) < 0.6);
      if (st && !duplicate("wall", ix + DX[d]!, iz + DZ[d]!, rot, st.base)) {
        ix += DX[d]!;
        iz += DZ[d]!;
        base = st.base;
        why = "stairs-top";
      }
    }
    // a wall already on the edge you face (inside a box): floors, stairs and cones go in your own square
    // instead of outside the wall
    // ...and the same at the edge of the 1v1 / Box Fight area: facing the hall wall (or the deck's edge), the square in
    // front is outside, so floors, stairs and cones go in your own square (they couldn't be placed at all there)
    if (buildKind !== "wall" && why === "front" && ((arena && !pieceInArena(buildKind, ix, iz, rot)) || wallOnEdge(ix, iz, d, player.y + 0.6))) {
      ix = pcx;
      iz = pcz;
      why = "inside";
      base = connectBase(ix, iz, buildKind, rot, 0);
    }
    // your own cone (you're standing in it, or up on it) with no floor under it yet: a floor goes under it unless
    // you aim it somewhere on purpose (up a level, a roof, under other stairs or a cone, down a hole) - it used to
    // go out in front, or a level up, and you couldn't put a floor in your own cone
    const myCone =
      buildKind === "floor" && !onStairs
        ? cellPieces(pcx, pcz).find((q) => q.kind === "pyramid" && player.y > q.base - 0.3 && player.y < q.base + CELL_H + 0.3 && playerSupport("floor", pcx, pcz, 0, q.base) && !duplicate("floor", pcx, pcz, 0, q.base))
        : undefined;
    if ((buildKind === "floor" || buildKind === "pyramid") && why !== "under") {
      // Floors and cones go where you aim, like Fortnite: when the crosshair points up at the next level, the
      // piece goes up there, on the square where your aim crosses that level (a roof over your head when you
      // look straight up, on top of the stairs you look at). Aiming lower keeps it at your level in front.
      viewRay(_rayO, _rayD);
      let myLv = onStairs ? stairsBase : snapBase(player.y + (!player.grounded && player.vy < -1 ? -1.2 : 0.35));
      if (!onStairs) {
        // your level is the one your builds around you are on: on sloping ground they sit at the ground's
        // height, not on the grid (a floor up off the top of your stairs has to line up with their top)
        let bestD = Infinity;
        const onGroundNow = player.grounded && !standingOnBuild();
        for (let gx = pcx - 1; gx <= pcx + 1; gx++)
          for (let gz = pcz - 1; gz <= pcz + 1; gz++)
            for (const p of cellPieces(gx, gz)) {
              const dd = Math.abs(p.base - player.y);
              // (a piece above your feet only counts when you stand on the ground beside it: on a slope the
              // stairs you built start a little above you. Standing on builds, only your own level counts, or
              // halfway up stairs the level above was taken and everything went one level too high)
              const above = onGroundNow ? 1.9 : 0.6;
              if (p.base > player.y - 1.2 && p.base < player.y + above && dd < bestD) {
                bestD = dd;
                myLv = p.base;
              }
            }
        if (bestD === Infinity && player.grounded && !standingOnBuild() && island) myLv = player.y;
      }
      const upBase = myLv + CELL_H;
      // a cone over your head (your square, the level above) with no floor under it: looking up builds that floor
      const coneAbove =
        buildKind === "floor" && _rayD.y > 0.06 && camPitch > 0.35
          ? cellPieces(pcx, pcz).find((q) => q.kind === "pyramid" && Math.abs(q.base - upBase) < 0.6 && playerSupport("floor", pcx, pcz, 0, q.base) && !duplicate("floor", pcx, pcz, 0, q.base))
          : undefined;
      // ...and a floor aimed at a cone or stairs at your level or the level above (from inside a cone over you,
      // or up into one over your head or the square next to you) goes under it, on its square at its level
      const slope = buildKind === "floor" && _rayD.y > 0.06 ? (slopeAimed(myLv) ?? slopeAimed(upBase)) : null;
      if (myCone && _rayD.y <= 0.06) {
        ix = pcx;
        iz = pcz;
        base = myCone.base;
        why = "under-cone";
      } else if (slope) {
        ix = slope[0];
        iz = slope[1];
        base = slope[2];
        why = "under-slope";
      } else if (coneAbove) {
        ix = pcx;
        iz = pcz;
        base = coneAbove.base;
        why = "under-cone";
      } else if (_rayD.y > 0.06) {
        const t = (upBase - _rayO.y) / _rayD.y;
        const hx = _rayO.x + _rayD.x * t;
        const hz = _rayO.z + _rayD.z * t;
        if (t > 0 && Math.hypot(hx - player.x, hz - player.z) < CELL * 1.6) {
          const ax = THREE.MathUtils.clamp(Math.floor(hx / CELL), pcx - 1, pcx + 1);
          const az = THREE.MathUtils.clamp(Math.floor(hz / CELL), pcz - 1, pcz + 1);
          let tx = ax;
          let tz = az;
          // boxed in: a wall between you and the square you look into keeps the piece in your own square
          const ddx = ax - pcx;
          const ddz = az - pcz;
          if (Math.abs(ddx) + Math.abs(ddz) === 1) {
            const dir = ddz === 1 ? 0 : ddx === 1 ? 1 : ddz === -1 ? 2 : 3;
            if (wallOnEdge(ax, az, dir, player.y + 0.6)) {
              tx = pcx;
              tz = pcz;
            }
          }
          const fits = (x: number, z: number) => (!arena || pieceInArena(buildKind!, x, z, rot)) && playerSupport(buildKind!, x, z, rot, upBase) && !duplicate(buildKind!, x, z, rot, upBase);
          // the square your aim crosses the next level in; failing that, the one in front of you up there (the
          // top of the stairs you're facing)
          const fx = pcx + DX[d]!;
          const fz = pcz + DZ[d]!;
          // (never the square in front when one of your walls stands between you and it: inside a box with a
          // roof already on, the floor or cone went out through the wall)
          const pick = fits(tx, tz) ? [tx, tz] : !wallOnEdge(fx, fz, d, player.y + 0.6) && fits(fx, fz) ? [fx, fz] : null;
          if (pick) {
            ix = pick[0]!;
            iz = pick[1]!;
            base = upBase;
            why = ix === pcx && iz === pcz ? "roof" : "up";
          } else if (camPitch > 1.25) {
            // looking straight up with nothing up there to hold it: show it up there (it can't be built);
            // otherwise nothing up there holds it, so it goes at your level in front, where it can be built
            ix = tx;
            iz = tz;
            base = upBase;
            why = "up";
          }
        }
      }
    } else if (camPitch > 0.18 && buildKind === "wall") {
      // looking up at a wall that was already there stacks the new one on top of it (one level); holding the
      // trigger never piles more walls on the one it just placed
      const under = dupPiece(buildKind, ix, iz, rot, base);
      if (under && !holdPlaced.has(under) && camPitch > 0.3) {
        base += CELL_H;
        why = "stack";
      }
    }
    if (myCone && !["up", "roof", "under-slope", "under-cone", "hole"].includes(why)) {
      ix = pcx;
      iz = pcz;
      base = myCone.base;
      why = "under-cone";
    }
    // a cone never goes underneath stairs: on a square that has stairs at that level it sits on their top
    if (buildKind === "pyramid")
      for (let k = 0; k < 3 && cellPieces(ix, iz).some((p) => p.kind === "ramp" && Math.abs(p.base - base) < 0.05); k++) base += CELL_H;
    // in the air (jumping, falling past your builds) your level is a guess between two floors: when nothing
    // holds the piece at that level, use the level below or above that does connect to your builds
    const dupHere = dupPiece(buildKind, ix, iz, rot, base);
    if (!player.grounded && (!playerSupport(buildKind, ix, iz, rot, base) || (dupHere && !holdPlaced.has(dupHere)))) {
      // (falling - a waterfall - only the level below you: never a piece over your head as you drop past it)
      for (const alt of player.vy < -1 ? [base - CELL_H] : [base - CELL_H, base + CELL_H]) {
        if (alt < -0.05) continue;
        if (playerSupport(buildKind, ix, iz, rot, alt) && !duplicate(buildKind, ix, iz, rot, alt) && !overlapsPlayer(buildKind, ix, iz, alt, rot)) {
          base = alt;
          why += "-air";
          break;
        }
      }
    }
    // on the island's hills every piece keeps to the same grid as the builds around it (Fortnite's one build
    // grid), so boxes, stairs and floors built on a slope always line up instead of each sitting at its own
    // height on the ground
    if (island && why !== "under-slope" && why !== "under-cone") base = localGrid(base, ix, iz, buildKind, rot);
    // standing on a roof or a deck next to something higher (a pitched roof, a ledge): when nothing holds the
    // piece up there, it goes at your feet instead, built out from what you stand on (like Fortnite) - it used
    // to show red a storey up and couldn't be placed
    if (island && player.grounded && (why === "front" || why === "inside") && !playerSupport(buildKind, ix, iz, rot, base)) {
      // (your builds close by: their level at your feet, so it lines up with them; on a roof or deck with no
      // builds around, your feet)
      const aph = nearPhase(player.x, player.z, player.y);
      const alt = Math.round((aph != null ? levelNear(aph, player.y - 0.15) : player.y) * 1000) / 1000;
      if (Math.abs(alt - base) < CELL_H && playerSupport(buildKind, ix, iz, rot, alt) && !duplicate(buildKind, ix, iz, rot, alt)) base = alt;
    }
    // (how far the piece is: for a wall, its edge's middle plus the half square it used to be measured to, so a
    // wall named from the square beyond the edge isn't counted a whole square further away)
    const [anX, anZ] = pieceAnchor(buildKind, ix, iz, rot);
    const dist = Math.hypot(anX - player.x, anZ - player.z) + (buildKind === "wall" && why !== "ramp-top" ? CELL / 2 : 0);
    const okAt = (kx: number, kz: number, kb: number, kr = rot) => {
      const [aX, aZ] = pieceAnchor(buildKind!, kx, kz, kr);
      const dd = Math.hypot(aX - player.x, aZ - player.z) + (buildKind === "wall" && why !== "ramp-top" ? CELL / 2 : 0);
      return (
        (!arena || pieceInArena(buildKind!, kx, kz, kr)) &&
        (!boxFight || fitsUnderRoof(buildKind!, kx, kz, kr, kb)) &&
        dd <= REACH + CELL * 0.35 &&
        playerSupport(buildKind!, kx, kz, kr, kb) &&
        !duplicate(buildKind!, kx, kz, kr, kb) &&
        // stairs never go over (through) a cone on the same square and level
        !(buildKind === "ramp" && cellPieces(kx, kz).some((q) => q.kind === "pyramid" && Math.abs(q.base - kb) < 0.05)) &&
        !overlapsPlayer(buildKind!, kx, kz, kb, kr)
      );
    };
    let ok = (infinite || preT > 0 || mats[curMat] >= 10) && okAt(ix, iz, base);
    // a wall whose spot is already built (or can't take it): the wall goes where the crosshair really is - the
    // first open gap in the grid it looks through (on stairs turned sideways the wall used to aim a level up at a
    // wall that was already there, and nothing could be placed in the gap you were looking at)
    if (!ok && buildKind === "wall" && (infinite || preT > 0 || mats[curMat] >= 10)) {
      const aim = wallThroughCrosshair(REACH + CELL, (kx, kz, kb, kr) => okAt(kx, kz, kb, kr));
      if (aim) {
        [ix, iz, base, rot] = aim;
        why += "-aim";
        ok = true;
      }
    }
    // the spot can't take a piece (nothing holds it there, the hall's edge, too far) but nothing's built there
    // either: rather than nothing at all, the nearest spot that can - a level up or down the way you're looking,
    // or in your own square - so a piece always goes near where you aim
    if (!ok && (infinite || preT > 0 || mats[curMat] >= 10) && !duplicate(buildKind, ix, iz, rot, base)) {
      const pcx2 = Math.floor(player.x / CELL);
      const pcz2 = Math.floor(player.z / CELL);
      const ups = camPitch > 0.15 ? [base + CELL_H, base - CELL_H] : [base - CELL_H, base + CELL_H];
      const cand: [number, number, number][] = [];
      for (const b of ups) if (b > -0.05 && !(player.vy < -1 && b > base)) cand.push([ix, iz, b]);
      if (buildKind !== "wall" && (ix !== pcx2 || iz !== pcz2)) cand.push([pcx2, pcz2, base], ...ups.filter((b) => b > -0.05).map((b) => [pcx2, pcz2, b] as [number, number, number]));
      const hit = cand.find(([kx, kz, kb]) => okAt(kx, kz, kb));
      if (hit) {
        [ix, iz, base] = hit;
        why += "-near";
        ok = true;
      }
    }
    if (placeDebug) placeDebug = { dist: dist <= REACH + CELL * 0.35, sup: playerSupport(buildKind, ix, iz, rot, base), dup: duplicate(buildKind, ix, iz, rot, base), mats: infinite || preT > 0 || mats[curMat] >= 10, over: overlapsPlayer(buildKind, ix, iz, base, rot) };
    return { ix, iy: Math.round(base / CELL_H), iz, rot, base, ok, why };
  }

  /* ---------- filling broken house walls ----------
   * Pickaxe a section of a house wall away and you can build a wall right into the gap: it is exactly the
   * size of the section that was there (not a grid wall), uses your material and can be shot or pickaxed
   * down again like any build.
   */
  type Patch = { g: WallGroup; mat: BuildMat; hp: number; max: number; mesh: THREE.Mesh; age: number };
  const brokenPanels = new Set<WallGroup>();
  const patches = new Map<WallGroup, Patch>();
  const patchByBox = new Map<StaticBox, Patch>();
  const patchGhostMat = new THREE.MeshBasicMaterial({ color: 0x6f7cff, transparent: true, opacity: 0.42, depthWrite: false });
  const patchGhost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), patchGhostMat);
  patchGhost.visible = false;
  patchGhost.renderOrder = 5;
  scene.add(patchGhost);
  const patchMats = new Map<BuildMat, THREE.MeshLambertMaterial>();
  function patchOf(box: StaticBox) {
    return patchByBox.get(box) ?? null;
  }
  /** The broken wall section the held wall would fill: close, in front of you, at your height. */
  function patchTarget(): WallGroup | null {
    if (!island || !brokenPanels.size) return null;
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    let best: WallGroup | null = null;
    let bd = 4.2;
    for (const g of brokenPanels) {
      if (patches.has(g) || pieces.some((p) => p.gap === g && p.hp > 0)) continue;
      const cx = (g.minX + g.maxX) / 2;
      const cz = (g.minZ + g.maxZ) / 2;
      // nearest point of the gap to you
      const nx = Math.max(g.minX, Math.min(player.x, g.maxX));
      const nz = Math.max(g.minZ, Math.min(player.z, g.maxZ));
      const d = Math.hypot(nx - player.x, nz - player.z);
      if (d > bd) continue;
      if (player.y > g.maxY - 0.5 || player.y + 1.8 < g.minY) continue;
      const tx = cx - player.x;
      const tz = cz - player.z;
      const tl = Math.hypot(tx, tz) || 1;
      if ((tx * fx + tz * fz) / tl < 0.35 && d > 0.8) continue;
      bd = d;
      best = g;
    }
    return best;
  }
  /** Where a build wall goes in a house-wall gap: centred on it, in the wall's plane, at the gap's floor. */
  function gapWallSpot(g: WallGroup) {
    const alongX = g.maxX - g.minX >= g.maxZ - g.minZ;
    const cx = (g.minX + g.maxX) / 2;
    const cz = (g.minZ + g.maxZ) / 2;
    return alongX ? { ix: cx / CELL - 0.5, iz: (cz - TH / 2) / CELL, rot: 0, base: g.minY, alongX, cx, cz } : { ix: (cx - TH / 2) / CELL, iz: cz / CELL - 0.5, rot: 1, base: g.minY, alongX, cx, cz };
  }
  /**
   * Build into a broken house wall: a real build wall (the same size as any other, and it can be edited, shot
   * and pickaxed like one), standing in the gap.
   */
  function addGapWall(g: WallGroup) {
    if (!island) return false;
    if (!(infinite || preT > 0) && !spend(10, curMat)) return false;
    const sp = gapWallSpot(g);
    const mat = curMat;
    const max = Math.round(160 * MAT_HP[mat]);
    const dur = 0;
    piecesVer++;
    const p: Piece = { kind: "wall", ix: sp.ix, iy: Math.round(sp.base / CELL_H), iz: sp.iz, rot: sp.rot, base: sp.base, mask: fullMask("wall"), hp: max, max, owner: 0, team: player.team, mat, buildT: dur, buildDur: dur, age: 0, hitT: 0, uid: `${netTag}${netSeq++}`, gap: g };
    pieces.push(p);
    holdPlaced.add(p);
    dirty = true;
    netPlaced(p, false);
    audio.play("build", mat === "wood" ? 1 : mat === "brick" ? 0.9 : 0.8);
    return true;
  }
  function addPatch(g: WallGroup, mat: BuildMat, mine: boolean) {
    if (patches.has(g) || !island) return;
    let m = patchMats.get(mat);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ map: lolTexture(mat) });
      patchMats.set(mat, m);
    }
    const w = g.maxX - g.minX;
    const h = g.maxY - g.minY;
    const d = g.maxZ - g.minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set((g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2, (g.minZ + g.maxZ) / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    const max = Math.round(160 * MAT_HP[mat]);
    const pt: Patch = { g, mat, hp: max, max, mesh, age: 0 };
    patches.set(g, pt);
    // the section's own colliders come back: it blocks you, bullets and bots exactly like the wall did
    for (const part of g.parts) {
      part.dead = false;
      patchByBox.set(part, pt);
    }
    if (mine) {
      audio.play("build", mat === "wood" ? 1 : mat === "brick" ? 0.9 : 0.8);
      if (net) netSend({ t: "pt", i: island.boxes.indexOf(g.parts[0]!), m: mat });
    }
  }
  function removePatch(pt: Patch) {
    patches.delete(pt.g);
    scene.remove(pt.mesh);
    pt.mesh.geometry.dispose();
    for (const part of pt.g.parts) {
      part.dead = true;
      patchByBox.delete(part);
    }
    const c = pt.mesh.position;
    spawnChunks(pt.mat, c.x, c.y, c.z, 14, 3.2, true);
    audio.play("break");
  }
  function hitPatch(pt: Patch, dmg: number, x: number, y: number, z: number, remote = false) {
    pt.hp -= dmg;
    spawnChunks(pt.mat, x, y, z, 3, 2.2, false);
    if (!remote && net && island) netSend({ t: "ptd", i: island.boxes.indexOf(pt.g.parts[0]!), d: Math.round(dmg * 10) / 10 });
    if (pt.hp <= 0) removePatch(pt);
  }

  function showGhost() {
    patchGhost.visible = false;
    const gap = buildKind === "wall" && player.alive && !ended ? patchTarget() : null;
    if (gap) {
      // a broken house wall in front of you: the wall fills that gap, the same size as what was there
      ghostWall.visible = false;
      ghostFloor.visible = false;
      ghostPyr.visible = false;
      rampGhost.visible = false;
      const ok = infinite || preT > 0 || mats[curMat] >= 10;
      patchGhostMat.color.setHex(ok ? 0x6f7cff : 0xff6b6b);
      const sp = gapWallSpot(gap);
      patchGhost.position.set(sp.cx, sp.base + CELL_H / 2, sp.cz);
      patchGhost.scale.set(sp.alongX ? CELL : TH + 0.02, CELL_H, sp.alongX ? TH + 0.02 : CELL);
      patchGhost.visible = true;
      return;
    }
    const spot = buildKind && player.alive && !ended ? placement() : null;
    ghostWall.visible = false;
    ghostFloor.visible = false;
    ghostPyr.visible = false;
    rampGhost.visible = false;
    if (!spot || !buildKind) return;
    // a steady see-through blue-violet preview (red when it can't go there); over a piece that's already built
    // there, just its outline (it shows where you're aiming without tinting your own build)
    const taken = !spot.ok && duplicate(buildKind, spot.ix, spot.iz, spot.rot, spot.base);
    const col = spot.ok ? 0x6f7cff : 0xff6b6b;
    for (const gm of [ghostMat, ghostWallMat]) {
      gm.color.setHex(col);
      gm.opacity = taken ? 0 : spot.ok ? 0.46 : 0.36;
    }
    ghostLine.color.setHex(taken ? 0xffffff : spot.ok ? 0xc9d0ff : 0xffd0d0);
    ghostLine.opacity = taken ? 0.85 : 0.45;
    if (ghostWallMat.map !== holoWallMaps[curMat]) {
      ghostWallMat.map = holoWallMaps[curMat];
      ghostMat.map = holoFlatMaps[curMat];
    }
    const cx = (spot.ix + 0.5) * CELL;
    const cz = (spot.iz + 0.5) * CELL;
    const yaw = spot.rot * (Math.PI / 2);
    const y = spot.base;
    if (buildKind === "wall") {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const lz = -CELL / 2 + TH / 2;
      ghostWall.position.set(cx + lz * s, y + CELL_H / 2, cz + lz * c);
      ghostWall.rotation.y = yaw;
      ghostWall.visible = true;
    } else if (buildKind === "floor") {
      ghostFloor.position.set(cx, y + TH / 2, cz);
      ghostFloor.visible = true;
    } else if (buildKind === "pyramid") {
      ghostPyr.position.set(cx, y, cz);
      ghostPyr.visible = true;
    } else {
      rampGhost.position.set(cx, y, cz);
      rampGhost.rotation.y = yaw;
      rampGhost.visible = true;
    }
  }

  function piecePoint(p: Piece, lx: number, ly: number, lz: number, out: THREE.Vector3) {
    const yaw = p.rot * (Math.PI / 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const cx = (p.ix + 0.5) * CELL;
    const cz = (p.iz + 0.5) * CELL;
    out.set(cx + lx * c + lz * s, p.base + ly, cz - lx * s + lz * c);
  }

  function paintCell(mesh: THREE.Mesh, bit: number, exists: boolean, pick = false, arrow = false, bad = false) {
    const mat = mesh.material as THREE.MeshLambertMaterial;
    const sel = (editMask & (1 << bit)) !== 0;
    const hover = bit === editHover;
    const map = arrow ? tileArrow : null;
    if (mat.map !== map) {
      mat.map = map;
      mat.needsUpdate = true;
    }
    let col: number;
    let op = 1;
    if (pick) {
      // stairs and cones: picked squares light up (the stair path / the corners that rise)
      col = sel ? 0xa8d8ff : hover ? 0x4f9dff : exists ? EDIT_BLUE : 0x0d4596;
    } else if (bad && sel) {
      // the selection isn't one of Fortnite's edits: shown red, and confirming it does nothing
      col = 0xff5a5a;
      op = 0.75;
    } else if (exists !== sel) {
      // this block stays after the edit
      col = hover ? 0x4f9dff : EDIT_BLUE;
    } else {
      // this block is cut out (or will be): a see-through light blue square, still there to click so a cut
      // part of the build can be put back
      col = hover ? 0xe2e5ee : 0xc3c8d6;
      op = hover ? 0.72 : 0.6;
    }
    mat.color.setHex(col);
    mat.emissive.setHex(op < 1 ? 0x000000 : 0x0a3a8c);
    if (mat.opacity !== op) {
      mat.opacity = op;
      mat.depthWrite = op >= 1;
    }
    mesh.visible = true;
  }

  function syncEditChrome() {
    const p = editPiece >= 0 ? pieces[editPiece] : undefined;
    if (!p) {
      for (const m of editBars) m.visible = false;
      for (const m of editCells) m.visible = false;
      for (const m of pyrCells) m.visible = false;
      return;
    }
    viewRay(_rayO, _rayD);
    editHover = tileOnPiece(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z);
    const yaw = p.rot * (Math.PI / 2);
    for (const m of editBars) m.visible = false;
    for (const m of editCells) m.visible = false;
    for (const m of pyrCells) m.visible = false;
    if (p.kind !== "pyramid" && p.kind !== "ramp" && throughConeMats.size) restoreDepth();
    const ts = CELL / 3;
    const tsy = CELL_H / 3;
    if (p.kind === "wall") {
      // nine blue blocks in the wall's place, with thin gaps between them
      const z = -CELL / 2 + TH / 2;
      const bad = editMask !== 0 && !wallEditOk(normalizeWallMask(p.mask ^ editMask));
      for (let bit = 0; bit < 9; bit++) {
        const tx = bit % 3;
        const ty = Math.floor(bit / 3);
        const mesh = editCells[bit]!;
        piecePoint(p, -CELL / 2 + (tx + 0.5) * ts, (ty + 0.5) * tsy, z, mesh.position);
        mesh.rotation.set(0, yaw, 0);
        mesh.scale.set(ts * 0.94, tsy * 0.94, 0.24);
        paintCell(mesh, bit, (p.mask & (1 << bit)) !== 0, false, false, bad);
      }
      return;
    }
    if (p.kind === "floor") {
      const fs = CELL / 2;
      for (let bit = 0; bit < 4; bit++) {
        const tx = bit % 2;
        const tz = bit >> 1;
        const mesh = editCells[bit]!;
        mesh.position.set((p.ix + 0.5) * CELL + -CELL / 2 + (tx + 0.5) * fs, p.base + TH / 2, (p.iz + 0.5) * CELL + -CELL / 2 + (tz + 0.5) * fs);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.set(fs * 0.96, TH + 0.06, fs * 0.96);
        paintCell(mesh, bit, (p.mask & (1 << bit)) !== 0);
      }
      return;
    }
    const hw = CELL / 2;
    if (p.kind === "ramp") {
      // stairs: a 3x3 grid of flat blue plates on the floor under them, like 1v1.LOL - four big corner squares
      // (the four quarters of the stairs, chevrons showing which way each part climbs) with narrow plates
      // between them to drag across
      for (let bit = 0; bit < 9; bit++) {
        const col = bit % 3;
        const row = Math.floor(bit / 3);
        const mesh = editCells[bit]!;
        piecePoint(p, STAIR_GRID_C[col]!, CONE_GRID_Y, STAIR_GRID_C[row]!, mesh.position);
        const q = stairGridQuad(bit);
        // arrow direction in piece space: full stairs climb +z; edited stairs follow their path
        const seg = q >= 0 ? p.stair?.find((sg) => sg.t === q) : undefined;
        const d = q < 0 ? -1 : p.stair ? (seg ? seg.d : -1) : 0;
        const turn = d === 1 ? -Math.PI / 2 : d === 2 ? 0 : d === 3 ? Math.PI / 2 : Math.PI;
        mesh.rotation.set(0, yaw + (d >= 0 ? turn : 0), 0);
        const wx = (col === 1 ? STAIR_GRID_MID : STAIR_GRID_BIG) - 0.12;
        const wz = (row === 1 ? STAIR_GRID_MID : STAIR_GRID_BIG) - 0.12;
        // (the arrow plates turn with their chevron, so swap the sides of a turned narrow plate)
        const side = d === 1 || d === 3;
        mesh.scale.set(side ? wz : wx, 0.08, side ? wx : wz);
        const exists = q >= 0 ? (p.mask & (1 << q)) !== 0 : true;
        paintCell(mesh, bit, exists, true, d >= 0);
        throughCone(mesh);
      }
      return;
    }
    // cone: four flat blue plates on the floor under it (seen through the cone)
    const cx = (p.ix + 0.5) * CELL;
    const cz = (p.iz + 0.5) * CELL;
    for (let q = 0; q < 4; q++) {
      const mesh = editCells[q]!;
      mesh.position.set(cx + (q % 2 === 0 ? -1 : 1) * (CELL / 4), p.base + CONE_GRID_Y, cz + (q < 2 ? -1 : 1) * (CELL / 4));
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(hw * 0.94, 0.08, hw * 0.94);
      paintCell(mesh, q, p.mask === 0b1111 || (p.mask & (1 << q)) === 0, true);
      throughCone(mesh);
    }
  }

  /**
   * Edit chrome for stairs and cones lies on the floor under them. The piece being edited turns see-through
   * (it writes no depth), so the grid shows through it while still being depth-tested: the player and
   * anything solid in front stay in front of it (drawing it over everything hid the player while editing).
   */
  function throughCone(m: THREE.Mesh) {
    m.renderOrder = 6;
  }
  const throughConeMats = new Set<THREE.Material>();
  function restoreDepth() {
    for (const mat of throughConeMats) {
      mat.depthTest = true;
      mat.needsUpdate = true;
    }
    throughConeMats.clear();
    for (const m of editCells) m.renderOrder = 3;
    for (const m of editBars) m.renderOrder = 4;
  }

  /** Place the held piece at the preview. `fresh` = a new click (only that buzzes when the spot is blocked). */
  function placePlayerBuild(fresh = true) {
    if (buildKind === "wall") {
      const gap = patchTarget();
      if (gap) {
        if (fresh) holdPlaced.clear();
        if (!addGapWall(gap) && fresh) audio.play("empty");
        return;
      }
    }
    if (fresh) holdPlaced.clear();
    const spot = placement();
    if (!spot || !buildKind || !spot.ok) {
      // holding the trigger (turbo build) keeps trying quietly: no error buzz for spots already built
      if (fresh && buildKind && spot && !spot.ok) audio.play("empty");
      return;
    }
    const placedOk = tryPlace(buildKind, spot.ix, spot.iz, spot.rot, 0, player.team, spot.base, false, curMat);
    if (placedOk) holdPlaced.add(pieces[pieces.length - 1]!);
    if (placedOk && buildKind === "wall" && wallHitsPlayer(spot.ix, spot.iz, spot.base, spot.rot)) {
      const yaw = spot.rot * (Math.PI / 2);
      const sn = Math.sin(yaw);
      const cs = Math.cos(yaw);
      const lz = -CELL / 2 + TH / 2;
      const cx = (spot.ix + 0.5) * CELL + lz * sn;
      const cz = (spot.iz + 0.5) * CELL + lz * cs;
      const o = (player.x - cx) * sn + (player.z - cz) * cs;
      let want = (o > 0.02 ? 1 : -1) * (TH / 2 + 0.4);
      // (never pushed out through the map's edge: then you go to the inside of the wall instead)
      const nx = player.x + sn * (want - o);
      const nz = player.z + cs * (want - o);
      if (arena && (Math.abs(nx) > fightHalf - 0.45 || Math.abs(nz) > fightHalf - 0.45)) want = -want;
      player.x += sn * (want - o);
      player.z += cs * (want - o);
    }
    if (placedOk && buildKind === "ramp" && inFootprint(spot.ix, spot.iz)) {
      // stairs placed over yourself lift you onto them (ramp rushing), but never up through a floor or cone
      // over your head. A cone built on your own square doesn't lift you: you're inside it, like Fortnite.
      dirty = true;
      const placed = pieces[pieces.length - 1];
      const pt = placed ? pieceTop(placed, player.x, player.z) : null;
      // (only stairs that start at your feet: not ones hung higher up that would carry you up into the air)
      if (pt && placed && placed.base <= player.y + 0.3 && pt.top > player.y && pt.top < player.y + CELL_H + 0.1 && ceilingAt(player.x, player.z, pt.top) - pt.top >= (player.crouch ? BODY_H_CROUCH : BODY_H)) {
        player.y = pt.top;
        player.vy = Math.max(0, player.vy);
      }
    }
  }

  /** The floor / stairs / cone the player is standing on (not something they mean to aim at). */
  function underPlayer(p: Piece) {
    if (p.kind === "wall") return false;
    if (Math.floor(player.x / CELL) !== p.ix || Math.floor(player.z / CELL) !== p.iz) return false;
    return player.y >= p.base - 0.4 && player.y <= p.base + (p.kind === "floor" ? 1.2 : CELL_H + 0.4);
  }

  /**
   * The build under the crosshair. It uses the pieces' real shapes (what you see is what you get), skips the
   * piece you are standing on unless you look down at your feet, and only then falls back to the nearest
   * build along the line of sight.
   */
  function pieceAimed(ownOnly: boolean, strict = false) {
    viewRay(_rayO, _rayD);
    const ox = _rayO.x;
    const oy = _rayO.y;
    const oz = _rayO.z;
    const dx = _rayD.x;
    const dy = _rayD.y;
    const dz = _rayD.z;
    const lookingDown = camPitch < -0.55;
    if (dirty && collisionSignature() !== collSig) rebuild();
    raycaster.set(_v2.set(ox, oy, oz), _v1.set(dx, dy, dz));
    raycaster.near = 0;
    raycaster.far = 18;
    const hits = raycaster.intersectObjects(
      buildMeshes.filter((m) => m.count > 0 && m.visible),
      false,
    );
    let under = -1;
    // a cone sitting on a floor is what you edit when you aim at it from above, even at the floor's corner or edge
    // peeking out under it (that used to pick the floor)
    // (only where the cone really covers the spot you aim at: an edited cone leaves the floor showing round it,
    // and aiming there edits the floor. A hit on the floor's rim is judged a little way in, where the cone is.)
    const coneOver = (i: number, hx: number, hy: number, hz: number) => {
      const p = pieces[i]!;
      if (p.kind !== "floor" || oy < p.base + 0.3) return i;
      const c = pieces.findIndex((q) => q.kind === "pyramid" && q.ix === p.ix && q.iz === p.iz && Math.abs(q.base - p.base) < 0.05 && (!ownOnly || q.owner === 0));
      if (c < 0) return i;
      const cx = (p.ix + 0.5) * CELL;
      const cz = (p.iz + 0.5) * CELL;
      const dl = Math.hypot(cx - hx, cz - hz) || 1;
      const k = Math.min(1.2, dl) / dl;
      const top = pieceTop(pieces[c]!, hx + (cx - hx) * k, hz + (cz - hz) * k);
      // (the cone has to be between your eye and the floor: an edited cone raised over your head, with the floor
      // showing under it, leaves the floor to edit)
      return top && top.top > Math.max(hy, p.base) + 0.12 && top.top < oy - 0.15 ? c : i;
    };
    for (const h of hits) {
      const i0 = pieceFromIntersect(h);
      if (i0 < 0) continue;
      const i = coneOver(i0, h.point.x, h.point.y, h.point.z);
      const p = pieces[i]!;
      if (ownOnly && p.owner !== 0) continue;
      if (!inEditReach(h.point.x, h.point.y, h.point.z)) break;
      // the build you stand on is skipped only where the line of sight just grazes it at your feet (aiming
      // past it at the wall in front); anywhere else the crosshair is really on it: a cone or stairs you
      // look at is the one that gets edited, never a build somewhere behind it
      if (!lookingDown && underPlayer(p) && Math.hypot(h.point.x - player.x, h.point.z - player.z) < 1.1) {
        if (under < 0) under = i;
        continue;
      }
      return i;
    }
    if (under >= 0) return under;
    // nothing solid under the crosshair: the nearest build along the line of sight
    let best = -1;
    let bestT = 1e9;
    const pad = 0.35;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i]!;
      if (ownOnly && p.owner !== 0) continue;
      if (!lookingDown && underPlayer(p)) continue;
      const bb = pieceBounds(p);
      const hit = rayAabb(ox, oy, oz, dx, dy, dz, bb[0] - pad, bb[1] - pad, bb[2] - pad, bb[3] + pad, bb[4] + pad, bb[5] + pad);
      if (hit && hit.t < bestT && hit.t < 18 && inEditReach(ox + dx * hit.t, oy + dy * hit.t, oz + dz * hit.t)) {
        bestT = hit.t;
        best = i;
      }
    }
    if (best >= 0) return coneOver(best, ox + dx * bestT, oy + dy * bestT, oz + dz * bestT);
    if (under >= 0) return under;
    if (!(ownOnly && !strict)) return -1;
    // (the crosshair isn't on anything: the nearest build to it - and if that's a floor with a cone on it, the cone)
    const cl = closestOwnPiece(ox, oy, oz, dx, dy, dz);
    if (cl >= 0 && pieces[cl]!.kind === "floor" && oy > pieces[cl]!.base + 0.3) {
      const f = pieces[cl]!;
      const c = pieces.findIndex((q) => q.kind === "pyramid" && q.ix === f.ix && q.iz === f.iz && Math.abs(q.base - f.base) < 0.05 && q.owner === 0 && q.mask !== 0);
      const ct = c >= 0 ? pieceTop(pieces[c]!, (f.ix + 0.5) * CELL, (f.iz + 0.5) * CELL) : null;
      if (c >= 0 && (!ct || ct.top < oy - 0.15)) return c;
    }
    return cl;
  }

  /** Leave edit mode applying whatever is selected (switching to a weapon or build piece mid-edit). */
  function finishEdit() {
    if (editPiece < 0) return;
    if (editMask) confirmEdit();
    leaveEdit();
  }

  /** Hold a build piece (keyboard build keys). */
  function selectBuild(kind: BuildKind) {
    finishEdit();
    buildKind = kind;
  }


  function leaveEdit() {
    editPiece = -1;
    editDrag = false;
    editPaint = 0;
    editMask = 0;
    editOrder = [];
    if (editPrevBuild) buildKind = editPrevBuild;
    editPrevBuild = null;
    dirty = true;
  }

  function toggleEdit() {
    if (editPiece >= 0) {
      if (editMask) confirmEdit();
      leaveEdit();
      audio.play("edit");
      return;
    }
    const own = pieceAimed(true);
    if (own >= 0) {
      editPiece = own;
      editDrag = false;
      editPaint = 0;
      editMask = 0;
      editOrder = [];
      editPrevBuild = buildKind;
      buildKind = null;
      dirty = true;
      audio.play("edit");
      // Quick Edit (like Fortnite's simple edit): pressing the edit key makes the edit straight away on the
      // part of the wall, floor, stairs or cone the crosshair is on - door, window, half wall, a corner off -
      // or puts an edited piece back when you look at a part that's already cut out
      if (opts.getSettings().quickEdit) {
        const p = pieces[own]!;
        viewRay(_rayO, _rayD);
        let t = tileOnPiece(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z);
        if (t < 0) t = nearestTile(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z);
        if (t >= 0) {
          quickEdit(p, t);
          // (the edit key isn't the trigger: nothing to wait for before firing again)
          pressLatch = false;
          editPaint = 0;
        }
      }
    }
  }

  function tileOnPiece(p: Piece, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const cx = (p.ix + 0.5) * CELL;
    const cz = (p.iz + 0.5) * CELL;
    const yaw = p.rot * (Math.PI / 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const ts = CELL / 3;
    if (p.kind === "pyramid") {
      // Fortnite-style: the cone's edit grid is four flat squares on the floor underneath it
      if (Math.abs(dy) < 0.02) return -1;
      const t = (p.base + CONE_GRID_Y - oy) / dy;
      if (t < 0.05 || t > 28) return -1;
      const x = ox + dx * t - cx;
      const z = oz + dz * t - cz;
      const lim = CELL / 2 + 0.7;
      if (Math.abs(x) > lim || Math.abs(z) > lim) return -1;
      return (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2);
    }
    if (p.kind === "floor") {
      if (Math.abs(dy) < 0.04) return -1;
      const t = (p.base + 0.2 - oy) / dy;
      if (t < 0.05 || t > 28) return -1;
      const lx = ox + dx * t - p.ix * CELL;
      const lz = oz + dz * t - p.iz * CELL;
      if (lx < -0.7 || lz < -0.7 || lx > CELL + 0.7 || lz > CELL + 0.7) return -1;
      const tx = lx < CELL / 2 ? 0 : 1;
      const tz = lz < CELL / 2 ? 0 : 1;
      return tz * 2 + tx;
    }
    if (p.kind === "ramp") {
      // stairs edit on a flat 3x3 grid laid on the floor under them, like 1v1.LOL: four big corner squares with
    // narrow ones between them (see stairGridTile)
      if (Math.abs(dy) < 0.02) return -1;
      const t = (p.base + CONE_GRID_Y - oy) / dy;
      if (t < 0.05 || t > 28) return -1;
      const x = ox + dx * t - cx;
      const z = oz + dz * t - cz;
      const localX = x * c - z * s;
      const localZ = x * s + z * c;
      if (Math.abs(localX) > CELL / 2 + 0.7 || Math.abs(localZ) > CELL / 2 + 0.7) return -1;
      return stairGridTile(localX, localZ);
    }
    const lz0 = -CELL / 2 + TH / 2;
    const px = cx + lz0 * s;
    const pz = cz + lz0 * c;
    const denom = dx * s + dz * c;
    if (Math.abs(denom) < 1e-4) return -1;
    const t = ((px - ox) * s + (pz - oz) * c) / denom;
    if (t < 0.05 || t > 28) return -1;
    const x = ox + dx * t;
    const y = oy + dy * t;
    const z = oz + dz * t;
    const localX = (x - cx) * c - (z - cz) * s;
    const localY = y - p.base;
    if (localY < -0.55 || localY > CELL_H + 0.55) return -1;
    if (Math.abs(localX) > CELL / 2 + 0.55) return -1;
    const tx = Math.max(0, Math.min(2, Math.floor((localX + CELL / 2) / ts)));
    const ty = Math.max(0, Math.min(2, Math.floor(localY / (CELL_H / 3))));
    return ty * 3 + tx;
  }

  function nearestTile(p: Piece, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
    const cx = (p.ix + 0.5) * CELL;
    const cz = (p.iz + 0.5) * CELL;
    const yaw = p.rot * (Math.PI / 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    let best = -1;
    let bestD = 2.4;
    const consider = (tile: number, x: number, y: number, z: number) => {
      const lx = x - ox;
      const ly = y - oy;
      const lz = z - oz;
      const t = lx * dx + ly * dy + lz * dz;
      if (t < 0.2) return;
      const d = Math.hypot(lx - dx * t, ly - dy * t, lz - dz * t);
      if (d < bestD) {
        bestD = d;
        best = tile;
      }
    };
    if (p.kind === "pyramid") {
      for (let q = 0; q < 4; q++) {
        consider(q, cx + (q % 2 === 0 ? -1 : 1) * CELL * 0.25, p.base + CONE_GRID_Y, cz + (q < 2 ? -1 : 1) * CELL * 0.25);
      }
      return best;
    }
    const ts = CELL / 3;
    if (p.kind === "ramp") {
      for (let bit = 0; bit < 9; bit++) {
        const lx = STAIR_GRID_C[bit % 3]!;
        const lz = STAIR_GRID_C[Math.floor(bit / 3)]!;
        consider(bit, cx + lx * c + lz * s, p.base + CONE_GRID_Y, cz - lx * s + lz * c);
      }
      return best;
    }
    if (p.kind === "wall") {
      for (let ty = 0; ty < 3; ty++) {
        for (let tx = 0; tx < 3; tx++) {
          const lx = -CELL / 2 + (tx + 0.5) * ts;
          const ly = (ty + 0.5) * (CELL_H / 3);
          const lz = -CELL / 2 + TH / 2;
          consider(ty * 3 + tx, cx + lx * c + lz * s, p.base + ly, cz - lx * s + lz * c);
        }
      }
      return best;
    }
    for (let tz = 0; tz < 2; tz++) {
      for (let tx = 0; tx < 2; tx++) {
        const lx = -CELL / 2 + (tx + 0.5) * (CELL / 2);
        const lz = -CELL / 2 + (tz + 0.5) * (CELL / 2);
        consider(tz * 2 + tx, cx + lx, p.base + TH / 2, cz + lz);
      }
    }
    return best;
  }

  function editClick() {
    if (editPiece < 0) return;
    const p = pieces[editPiece];
    if (!p) return;
    viewRay(_rayO, _rayD);
    const tile = tileOnPiece(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z);
    if (opts.getSettings().quickEdit && editPaint === 0) {
      const t = tile >= 0 ? tile : nearestTile(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z);
      if (t >= 0) quickEdit(p, t);
      return;
    }
    // once a drag is under way only tiles really under the crosshair count (no snapping to a near one)
    const picked = tile >= 0 ? tile : editPaint === 0 ? nearestTile(p, _rayO.x, _rayO.y, _rayO.z, _rayD.x, _rayD.y, _rayD.z) : -1;
    if (picked < 0) return;
    const on = (editMask & (1 << picked)) !== 0;
    // the press decides the drag: select tiles, or (pressing a selected tile) unselect them, like Fortnite
    if (editPaint === 0) editPaint = on ? -1 : 1;
    if (editPaint === 1 && !on) {
      editMask |= 1 << picked;
      editOrder.push(picked);
      dirty = true;
      audio.play("tile");
    } else if (editPaint === -1 && on) {
      editMask &= ~(1 << picked);
      editOrder = editOrder.filter((t) => t !== picked);
      dirty = true;
      audio.play("tile");
    }
  }

  /**
   * Quick Edit (one tap makes a whole common edit, like Fortnite's simple edit): on a wall the bottom tile makes
   * a door in that column, a middle tile a window, a top tile a half wall; on a floor or cone the tapped quarter
   * goes; stairs become half-width in the tapped column. Tapping a tile that's already cut away puts the piece
   * back to normal. The edit is applied straight away and you leave edit mode.
   */
  /** Where the crosshair meets the stairs' edit grid, across them (-2.5..2.5, 0 = the middle), or null. */
  function rampAcross(p: Piece) {
    viewRay(_rayO, _rayD);
    if (Math.abs(_rayD.y) < 0.02) return null;
    const t = (p.base + CONE_GRID_Y - _rayO.y) / _rayD.y;
    if (t < 0.05 || t > 28) return null;
    const x = _rayO.x + _rayD.x * t - (p.ix + 0.5) * CELL;
    const z = _rayO.z + _rayD.z * t - (p.iz + 0.5) * CELL;
    const yaw = p.rot * (Math.PI / 2);
    const lx = x * Math.cos(yaw) - z * Math.sin(yaw);
    const lz = x * Math.sin(yaw) + z * Math.cos(yaw);
    if (Math.abs(lx) > CELL / 2 + 0.7 || Math.abs(lz) > CELL / 2 + 0.7) return null;
    return lx;
  }
  function quickEdit(p: Piece, t: number) {
    // stairs: the crosshair on the middle of them turns them round to climb the other way (again turns them
    // back), the sides make half-width stairs
    if (p.kind === "ramp") {
      const across = rampAcross(p);
      if ((across != null && Math.abs(across) < STAIR_GRID_MID / 2) || (across == null && t % 3 === 1)) {
        pressLatch = true;
        editPaint = 1;
        p.stair = undefined;
        p.mask = fullMask("ramp");
        p.rot = (p.rot + 2) & 3;
        p.hitT = 0.1;
        audio.play("editDone");
        netShape(p);
        dirty = true;
        if (!opts.getSettings().quickEditStay) leaveEdit();
        return;
      }
    }
    pressLatch = true;
    editPaint = 1;
    const qs = opts.getSettings();
    const stay = !!qs.quickEditStay;
    const cut = p.kind === "ramp" ? false : (p.mask & (1 << t)) === 0;
    if (cut || (p.kind === "ramp" && p.stair)) {
      // (tapping an edited tile resets the piece, unless that's turned off in Settings -> Edit)
      if (qs.quickEditReset !== false) restoreFull(p);
      if (!stay) leaveEdit();
      return;
    }
    let tiles: number[];
    if (p.kind === "wall") {
      const r = Math.floor(t / 3);
      const c = t % 3;
      tiles = r === 0 ? [c, 3 + c] : r === 1 ? (qs.quickEditMiddle === "arch" ? [1, 3, 4, 5] : [3 + c]) : [6, 7, 8];
      // (keep only tiles still standing, so the edit adds to an earlier one)
      tiles = tiles.filter((k) => (p.mask & (1 << k)) !== 0);
    } else if (p.kind === "ramp") {
      // half-width stairs up the tapped side: the lower and upper corner of that column, in climbing order
      const col = t % 3 === 0 ? 0 : 2;
      tiles = [col, col + 3, col + 6];
    } else tiles = [t];
    if (!tiles.length) {
      if (!stay) leaveEdit();
      return;
    }
    editMask = tiles.reduce((m, k) => m | (1 << k), 0);
    editOrder = tiles;
    confirmEdit(!stay);
  }

  /** Doors of an edited wall follow its shape; doors that survive keep their state. */
  function syncDoors(p: Piece) {
    if (p.kind !== "wall") return;
    const cols = p.mask === 0b111111111 ? [] : wallShape(p.mask).doors;
    const old = p.doors ?? [];
    p.doors = cols.map((col) => old.find((d) => d.col === col) ?? { col, t: 0, open: false, dir: 1 });
    if (!p.doors.length) p.doors = undefined;
  }

  function confirmEdit(exitAfter = false) {
    const p = pieces[editPiece];
    editDrag = false;
    if (!p || editMask === 0) {
      editMask = 0;
      dirty = true;
      return;
    }
    // standing on this floor / stairs / cone? then after the edit you stay on its new surface (a cone
    // corner raised under you lifts you with it instead of you sinking through it)
    const before = p.kind !== "wall" ? pieceTop(p, player.x, player.z) : null;
    const standing = !!before && Math.abs(before.top - player.y) < 0.2;
    let ok = true;
    if (p.kind === "ramp") {
      const res = stairFromGrid(editOrder);
      if (!res) ok = false;
      else if ("redirect" in res) {
        // full stairs turned to face the drag
        p.rot = turnedRot(p.rot, res.redirect);
        p.stair = undefined;
        p.mask = fullMask("ramp");
      } else {
        p.stair = res.segs;
        p.mask = res.segs.reduce((m, sg) => m | (1 << sg.t), 0);
      }
    } else {
      const next = p.kind === "wall" ? normalizeWallMask(p.mask ^ editMask) : p.mask ^ editMask;
      // Fortnite won't let an edit remove every tile, and walls only take its real edit shapes
      if (next === 0 || (p.kind === "wall" && !wallEditOk(next))) ok = false;
      else {
        p.mask = next;
        syncDoors(p);
      }
    }
    editMask = 0;
    editOrder = [];
    if (ok && standing) {
      const after = pieceTop(p, player.x, player.z);
      if (after && after.top > player.y && after.top - player.y < CELL_H + 0.2) {
        player.y = after.top;
        player.vy = 0;
        player.grounded = true;
      }
    }
    if (ok) {
      // brief white flash on the reshaped piece
      p.hitT = 0.1;
      audio.play("editDone");
      netShape(p);
    } else {
      audio.play("empty");

    }
    if (exitAfter) leaveEdit();
    dirty = true;
  }

  /** The piece rotation that makes full stairs climb local direction `d` (0..3, the edit grid's) of a piece at `rot`. */
  function turnedRot(rot: number, d: number) {
    const yaw = rot * (Math.PI / 2);
    const [dx, dz] = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ][d]!;
    const wx = dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const wz = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
    return ((Math.round(Math.atan2(wx, wz) / (Math.PI / 2)) % 4) + 4) % 4;
  }

  /**
   * Edited stairs reset to full stairs facing the way they were edited, like Fortnite: a half stair (or an L
   * or U) climbing sideways comes back as full stairs climbing that same way.
   */
  function resetStairDir(p: Piece) {
    const first = p.kind === "ramp" ? p.stair?.[0] : undefined;
    if (first && first.d >= 0) p.rot = turnedRot(p.rot, first.d);
  }

  /** Scroll wheel while editing: first clears the pending selection, then stages a restore of the original full shape. */
  function resetEdit() {
    const p = editPiece >= 0 ? pieces[editPiece] : undefined;
    if (!p) return;
    const full = fullMask(p.kind);
    if (editMask !== 0) {
      editMask = 0;
      editOrder = [];
    } else if (p.kind === "ramp" || p.kind === "pyramid") {
      // stairs and cones snap straight back to their original shape
      if (p.mask === full && !p.stair) return;
      resetStairDir(p);
      p.mask = full;
      p.stair = undefined;
      p.hitT = 0.1;
      netShape(p);
    } else if (p.mask !== full) editMask = full ^ p.mask;
    else return;
    dirty = true;
    audio.play("edit");
  }

  /** Put an edited piece back to its full, unedited shape. */
  function restoreFull(p: Piece) {
    const full = fullMask(p.kind);
    if (p.mask === full && !p.stair) return false;
    resetStairDir(p);
    p.mask = full;
    p.stair = undefined;
    syncDoors(p);
    p.hitT = 0.1;
    dirty = true;
    piecesVer++;
    audio.play("editDone");
    netShape(p);
    return true;
  }

  /** Reset the player's own edited build under the crosshair (scroll wheel / reset key). */
  function resetAimedEdit() {
    if (!player.alive || drop || driving) return false;
    const edited = (p: Piece) => p.owner === 0 && (p.mask !== fullMask(p.kind) || !!p.stair);
    const i = pieceAimed(true, true);
    // only the build under the crosshair resets, never an edited build next to it
    return i >= 0 && edited(pieces[i]!) ? restoreFull(pieces[i]!) : false;
  }

  function addBot(team: number, x: number, z: number, name: string, target = false, skinId?: string, labelColor?: string) {
    const botSkin = skinById(skinId ?? BOT_SKINS[actors.length % BOT_SKINS.length]!);
    const rig = createCharacter(botSkin, null, null);
    scene.add(rig.group);
    const label = makeLabel(name, labelColor ?? (target ? "#ffe08a" : team === 2 ? "#ffb4b0" : team === 1 ? "#b9d6ff" : "#ffffff"));
    scene.add(label);
    const y = Math.max(0, groundHeight(x, z));
    actors.push({
      id: nextId++,
      name,
      team,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: target ? 45 : 100,
      shield: target ? 0 : mode.shield > 0 ? 50 : 0,
      alive: true,
      respawn: 0,
      mats: 180,
      shootCd: 0.4 + Math.random(),
      think: Math.random(),
      strafe: Math.random() < 0.5 ? -1 : 1,
      coverCd: 1,
      aggro: mode.passive ? 0 : 99,
      flash: 0,
      grounded: true,
      rig,
      label,
      target,
      patrol: Math.random() * 10,
      homeX: x,
      homeZ: z,
    });
  }

  if (mode.aim) {
    for (let i = 0; i < 6; i++) {
      addBot(2, -10 + (i % 3) * 8, -8 - Math.floor(i / 3) * 8, `Target ${i + 1}`, true);
    }
  }

  let stormX = 0;
  let stormZ = 0;
  let stormR = mode.storm ? mode.stormRadius : 0;
  let stormTarget = stormR;
  let phaseI = 0;
  let phaseT = mode.stormDelay;
  let shrinking = false;
  const stormPhases = mode.storm
    ? [
        { r: mode.stormRadius, dps: 1 },
        { r: Math.max(18, mode.stormRadius * 0.62), dps: 2 },
        { r: Math.max(12, mode.stormRadius * 0.38), dps: 4 },
        { r: 8, dps: 8 },
      ]
    : [];
  const stormRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.045, 6, 64),
    new THREE.MeshBasicMaterial({ color: 0xd7ecff, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  stormRing.rotation.x = Math.PI / 2;
  stormRing.visible = mode.storm;
  scene.add(stormRing);
  // the storm wall: a towering wall of swirling purple cloud, like Fortnite's. It ignores fog so it can
  // be seen from anywhere on the island, even while it is still out past the coast.
  const stormTex = (() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#c48cff");
    grd.addColorStop(0.5, "#8d4be0");
    grd.addColorStop(1, "#b77cff");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // soft cloud blobs and long diagonal streaks (wraps cleanly left-right)
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 12 + rnd() * 34;
      for (const ox of [-256, 0, 256]) {
        const rg = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
        const light = rnd() < 0.5;
        rg.addColorStop(0, light ? "rgba(235,205,255,0.45)" : "rgba(70,20,140,0.4)");
        rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg;
        g.fillRect(x + ox - r, y - r, r * 2, r * 2);
      }
    }
    g.strokeStyle = "rgba(240,220,255,0.35)";
    g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 256;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 30, 80, x - 30, 170, x + 10, 256);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 3);
    return t;
  })();
  const stormMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 50, 96, 1, true),
    new THREE.MeshBasicMaterial({ map: stormTex, color: 0xffffff, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false, fog: false }),
  );
  stormMesh.renderOrder = 5;
  stormMesh.position.y = 22;
  stormMesh.visible = mode.storm;
  scene.add(stormMesh);

  function updateStorm(dt: number) {
    if (island) {
      updateStormBR(dt);
      return;
    }
    if (!mode.storm) return;
    phaseT -= dt;
    if (phaseT <= 0 && phaseI < stormPhases.length - 1) {
      if (!shrinking) {
        shrinking = true;
        phaseI++;
        stormTarget = stormPhases[phaseI]!.r;
        phaseT = 12;
        stormX += (Math.random() - 0.5) * 10;
        stormZ += (Math.random() - 0.5) * 10;
      } else {
        shrinking = false;
        phaseT = 22;
      }
    }
    if (shrinking) stormR += (stormTarget - stormR) * Math.min(1, dt * 0.35);
    stormMesh.scale.set(Math.max(1, stormR), 1, Math.max(1, stormR));
    stormMesh.position.x = stormX;
    stormMesh.position.z = stormZ;
    stormRing.scale.set(Math.max(1, stormR), Math.max(1, stormR), 1);
    stormRing.position.set(stormX, 0.35, stormZ);
    const dps = stormPhases[Math.min(phaseI, stormPhases.length - 1)]?.dps ?? 1;
    stormTick -= dt;
    const px = Math.hypot(player.x - stormX, player.z - stormZ);
    if (px > stormR && player.alive && stormTick <= 0) {
      hurtPlayer(dps, "the storm", undefined, true);
      audio.play("storm");
    }
    for (const a of actors) {
      if (!a.alive || a.target) continue;
      if (Math.hypot(a.x - stormX, a.z - stormZ) > stormR) a.hp -= dps * dt;
      if (a.hp <= 0) hurtActor(a, 5, false, false);
    }
    if (stormTick <= 0) stormTick = 0.8;
  }

  /* =================================================================
   * Battle royale (Driftwood Isle): drop ship, skydive + glider, loot,
   * rarity, storm circles and 15 AI opponents.
   * ================================================================= */
  type GunSlot = 1 | 2 | 3 | 4;
  type AmmoKind = "ar" | "shotgun" | "smg" | "sniper";
  type Item = { t: "gun"; slot: GunSlot; r: number } | { t: "ammo"; ammo: AmmoKind; n: number } | { t: "heal"; n: number } | { t: "medkit"; n: number } | { t: "shield"; n: number } | { t: "mats"; mat: BuildMat; n: number };
  type LootItem = {
    spot: LootSpot;
    open: boolean;
    item: Item | null;
    vis: number;
    ring: number;
    bob: number;
    openAt?: number;
    fly?: { x: number; y: number; z: number; start: number };
    uid?: string;
    /** Dropped by you: it stays on the floor until you pick it up on purpose (interact). */
    held?: boolean;
  };

  const RARITY_NAMES = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];
  const RARITY_COLORS = ["#b8bec6", "#5fd35a", "#3d9df5", "#b25cf2", "#f5a524"];
  const RAR_MULT = [1, 1.08, 1.16, 1.25, 1.35];
  const SLOT_NAMES = ["Pickaxe", "Assault Rifle", "Shotgun", "SMG", "Sniper Rifle", "Heals", "Shields"];
  const SLOT_AMMO: AmmoKind[] = ["ar", "ar", "shotgun", "smg", "sniper", "ar", "ar"];
  const AMMO_N: Record<AmmoKind, number> = { ar: 40, shotgun: 8, smg: 45, sniper: 5 };
  const invOwned = [true, !island, !island, !island, !island, !island, false];
  const invRarity = [0, 1, 1, 1, 1, 0, 0];
  // 1v1 and Free Build hand out a full loadout: gold rifle, shotgun and sniper, a purple SMG
  if (!island) invRarity.splice(0, 7, 0, 4, 4, 3, 4, 0, 0);

  /* ---------- 1v1 Build Fights ---------- */
  function spawnRival() {
    addBot(2, spawnSpot(-1)[0], spawnSpot(-1)[1], "Rival");
    const r = actors[actors.length - 1]!;
    r.shield = 100;
    // (Box Fight: the bot gets the same 300 materials a round as you)
    r.mats = boxFight ? (mode.woodMats ?? mode.mats) : 999;
    r.gun = 1;
    r.rarity = 3;
    r.yaw = spawnSpot(-1)[2];
    r.duelAI = freshDuelAI();
  }
  // 1v1 is against real players; Box Fight can be played against the rival bot (its "Vs bot" switch), and
  // automated tests can ask for it with ?rival=1
  const vsBot = !!duel && !net && (!!opts.rival || /[?&]rival=1/.test(location.search));
  if (vsBot) spawnRival();
  let boxesBuilt = false;
  // Box Fight's arena: "Frostbite Lodge", a snowed-in log hall for winter (icy floor with candy-cane
  // lanes, log walls with icicles and string lights, frosted windows, ice-blocked doorways with wreaths,
  // a plank roof and snow drifting down inside). You can't see, move or build out of it.
  let hallTick: ((dt: number) => void) | null = null;
  if (boxFight) buildHall();
  /** Seconds into the barrier's drop (0 = standing, or gone for the round). */
  let barrierDrop = 0;
  const barrierMesh = boxFight ? makeBarrier() : null;
  /**
   * Box Fight's reset buttons: one on each long wall, a festive red button on a candy-cane panel. Hit one with the
   * pickaxe and every build players have put up in the hall goes (online too) - just the builds: the round, the
   * score and your materials stay as they are. Each button works once a minute (grey while it recharges).
   */
  const RESET_COOLDOWN = 60;
  type ResetButton = { x: number; z: number; side: number; knob: THREE.Mesh; mat: THREE.MeshLambertMaterial; push: number; cd: number };
  const resetButtons: ResetButton[] = boxFight ? makeResetButtons() : [];
  function makeResetButtons() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fbfdff";
    g.fillRect(0, 0, 256, 320);
    // candy-cane border
    g.save();
    g.beginPath();
    g.rect(0, 0, 256, 320);
    g.rect(20, 20, 216, 280);
    g.clip("evenodd");
    for (let k = -320; k < 600; k += 36) {
      g.fillStyle = "#d8263a";
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 18, 0);
      g.lineTo(k + 18 + 320, 320);
      g.lineTo(k + 320, 320);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.fillStyle = "#1f7a3c";
    g.font = "bold 52px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("RESET", 128, 66);
    g.fillStyle = "#4b5563";
    g.font = "bold 22px sans-serif";
    g.fillText("PICKAXE ME", 128, 282);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const panelMat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0x222222 });
    const out: ResetButton[] = [];
    for (const side of [1, -1])
      for (const z of [-10]) {
        const grp = new THREE.Group();
        // (a little smaller than it was, raised clear of the snow piled along the wall)
        grp.scale.setScalar(0.7);
        grp.position.set(side * fightHalf, 0.45, z);
        grp.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.12), panelMat);
        panel.position.set(0, 1.9, 0.06);
        grp.add(panel);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 24), new THREE.MeshLambertMaterial({ color: 0xf2c94c, emissive: 0x3a2a00 }));
        ring.position.set(0, 1.75, 0.14);
        grp.add(ring);
        const mat = new THREE.MeshLambertMaterial({ color: 0xe0303f, emissive: 0x5a0a12 });
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.26, 24).rotateX(Math.PI / 2), mat);
        knob.position.set(0, 1.75, 0.24);
        grp.add(knob);
        scene.add(grp);
        out.push({ x: side * (fightHalf - 0.25), z, side, knob, mat, push: 0, cd: 0 });
      }
    return out;
  }
  /** A reset button in reach in front of you (on the hall floor, facing it), or null. */
  function resetButtonAimed() {
    if (!resetButtons.length || player.y > 2.2) return null;
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    let best: ResetButton | null = null;
    let bd = 2.9;
    for (const bt of resetButtons) {
      const dx = bt.x - player.x;
      const dz = bt.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.45) {
        bd = d;
        best = bt;
      }
    }
    return best;
  }
  /** Clears every build in the hall (only builds: nothing else about the round changes). */
  function resetSide(side: number, bt?: ResetButton) {
    let n = 0;
    for (const p of pieces) {
      if (p.hp > 0) {
        p.hp = 0;
        n++;
      }
    }
    if (n) {
      dirty = true;
      piecesVer++;
    }
    const b = bt ?? resetButtons.find((q) => q.side === side);
    if (b) {
      b.push = 0.35;
      b.cd = RESET_COOLDOWN;
    }
    audio.play("built");
    say(n ? `Builds reset (${n})` : "Nothing to reset");
  }
  function updateResetButtons(dt: number) {
    for (const bt of resetButtons) {
      bt.cd = Math.max(0, bt.cd - dt);
      bt.push = Math.max(0, bt.push - dt);
      const k = bt.push > 0 ? Math.min(1, bt.push / 0.12) : 0;
      bt.knob.position.z = 0.24 - 0.12 * k;
      // green as it's pressed, grey while it recharges, red when it's ready again
      bt.mat.color.setHex(bt.push > 0 ? 0x3ddc6a : bt.cd > 0 ? 0x8a9099 : 0xe0303f);
      bt.mat.emissive.setHex(bt.push > 0 ? 0x0f5a24 : bt.cd > 0 ? 0x1c1f24 : 0x5a0a12);
    }
  }
  /**
   * The Box Fight barrier, snowy: a wall of frosted ice hexagons (some clear, some packed with frost, a few
   * with snowflakes) with snow piled along its foot and a frosty glow on top. It shimmers while it's up and
   * sinks into the floor when the round starts.
   */
  function makeBarrier() {
    const W = fightHalf * 2;
    const H = HALL_EAVE;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d")!;
    let sd = 99;
    const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.clearRect(0, 0, 512, 512);
    const R = 30;
    const hw = Math.sqrt(3) * R;
    const hex = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.closePath();
    };
    for (let row = -1; row < 512 / (R * 1.5) + 1; row++)
      for (let col = -1; col < 512 / hw + 1; col++) {
        const cx = col * hw + (row % 2 ? hw / 2 : 0);
        const cy = row * R * 1.5;
        const roll = rr();
        // icy cells: mostly see-through pale blue, some packed with frost, a few nearly clear
        const a = roll < 0.18 ? 0.88 : roll < 0.3 ? 0.18 : 0.42 + rr() * 0.2;
        const gr = g.createLinearGradient(cx, cy - R, cx, cy + R);
        gr.addColorStop(0, `rgba(232,246,255,${a})`);
        gr.addColorStop(1, `rgba(150,205,240,${a})`);
        hex(cx, cy, R - 2);
        g.fillStyle = gr;
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = "rgba(255,255,255,0.95)";
        hex(cx, cy, R - 2);
        g.stroke();
        // inner rim (a little depth) and a snowflake in some cells
        g.lineWidth = 1.5;
        g.strokeStyle = "rgba(120,190,235,0.7)";
        hex(cx, cy, R - 7);
        g.stroke();
        if (roll > 0.86) {
          g.strokeStyle = "rgba(255,255,255,0.95)";
          g.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            const an = (Math.PI / 3) * k;
            g.beginPath();
            g.moveTo(cx - Math.cos(an) * 13, cy - Math.sin(an) * 13);
            g.lineTo(cx + Math.cos(an) * 13, cy + Math.sin(an) * 13);
            g.stroke();
          }
        }
      }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(W / 7, H / 7);
    tex.colorSpace = THREE.SRGBColorSpace;
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    wall.position.y = H / 2;
    wall.renderOrder = 4;
    group.add(wall);
    // a frosty glow along the top, snow piled along the foot
    const glow = new THREE.Mesh(new THREE.BoxGeometry(W, 0.35, 0.3), new THREE.MeshBasicMaterial({ color: 0xe8f7ff }));
    glow.position.y = H - 0.2;
    group.add(glow);
    const drift = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf4f9ff, emissive: 0x2a3a4a }), 24);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) {
      const x = -fightHalf + (i + 0.5) * (W / 24);
      m4.compose(new THREE.Vector3(x, 0, (rr() - 0.5) * 0.3), new THREE.Quaternion(), new THREE.Vector3(0.9 + rr() * 0.6, 0.35 + rr() * 0.35, 0.55));
      drift.setMatrixAt(i, m4);
    }
    group.add(drift);
    // (it runs end to end down the middle, between the two long sides where you start)
    group.rotation.y = Math.PI / 2;
    scene.add(group);
    return { group, tex, mat };
  }
  function updateBarrier(dt: number) {
    if (!barrierMesh || !duel) return;
    if (barrierUp()) {
      barrierMesh.group.visible = true;
      barrierMesh.group.position.y = 0;
      barrierMesh.tex.offset.y = (barrierMesh.tex.offset.y + dt * 0.02) % 1;
      barrierMesh.mat.opacity = 0.9 + Math.sin(matchT * 3) * 0.06;
    } else if (barrierDrop > 0 && barrierDrop < 0.8) {
      // sinking into the floor
      barrierDrop += dt;
      const k = Math.min(1, barrierDrop / 0.8);
      barrierMesh.group.position.y = -HALL_EAVE * k * k;
      barrierMesh.mat.opacity = 0.9 * (1 - k * 0.5);
      if (barrierDrop >= 0.8) barrierMesh.group.visible = false;
    } else barrierMesh.group.visible = false;
  }
  function buildHall() {
    const S = fightHalf * 2;
    const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rx = 1, ry = 1) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d")!);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const hall = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.receiveShadow = true;
      hall.add(m);
      return m;
    };
    const _m = new THREE.Matrix4();
    const _q = new THREE.Quaternion();
    const _e = new THREE.Euler();
    const _p = new THREE.Vector3();
    const _s = new THREE.Vector3();
    const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; c?: number }[]) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => {
        _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
        _m.compose(_p.set(o.x, o.y, o.z), _q, _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
        im.setMatrixAt(i, _m);
        if (o.c !== undefined) im.setColorAt(i, new THREE.Color(o.c));
      });
      im.receiveShadow = true;
      hall.add(im);
      return im;
    };

    // floor: frozen-pond ice slabs with frost cracks, a candy-cane border lane and a snowflake in the middle
    const floorTex = canvasTex(1024, 1024, (g) => {
      const n = 12;
      const px = 1024 / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const k = rnd();
          g.fillStyle = `rgb(${Math.round(150 + k * 26)},${Math.round(190 + k * 20)},${Math.round(214 + k * 14)})`;
          g.fillRect(i * px, j * px, px, px);
          // frost cracks
          g.strokeStyle = "rgba(240,250,255,0.6)";
          g.lineWidth = 1.5;
          for (let c = 0; c < 2; c++) {
            let x = i * px + rnd() * px;
            let y = j * px + rnd() * px;
            g.beginPath();
            g.moveTo(x, y);
            for (let st = 0; st < 4; st++) {
              x += (rnd() - 0.5) * 30;
              y += (rnd() - 0.5) * 30;
              g.lineTo(x, y);
            }
            g.stroke();
          }
        }
      g.strokeStyle = "#dff1fb";
      g.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.moveTo(i * px, 0);
        g.lineTo(i * px, 1024);
        g.moveTo(0, i * px);
        g.lineTo(1024, i * px);
        g.stroke();
      }
      const m = 1024 / S; // pixels per metre
      // candy-cane lane: red and white dashes all the way round
      const inset = 1.6 * m;
      const L = 1024 - inset * 2;
      g.lineWidth = 0.55 * m;
      g.lineCap = "butt";
      const seg = L / 24;
      for (let side = 0; side < 4; side++)
        for (let d = 0; d < 24; d++) {
          g.strokeStyle = d % 2 ? "#ffffff" : "#d8263a";
          const a0 = d * seg;
          const a1 = a0 + seg;
          g.beginPath();
          if (side === 0) (g.moveTo(inset + a0, inset), g.lineTo(inset + a1, inset));
          if (side === 1) (g.moveTo(inset + a0, 1024 - inset), g.lineTo(inset + a1, 1024 - inset));
          if (side === 2) (g.moveTo(inset, inset + a0), g.lineTo(inset, inset + a1));
          if (side === 3) (g.moveTo(1024 - inset, inset + a0), g.lineTo(1024 - inset, inset + a1));
          g.stroke();
        }
      // centre line and a big snowflake
      g.strokeStyle = "#d8263a";
      g.lineWidth = 0.25 * m;
      g.beginPath();
      g.moveTo(inset, 512);
      g.lineTo(512 - 3.6 * m, 512);
      g.moveTo(512 + 3.6 * m, 512);
      g.lineTo(1024 - inset, 512);
      g.stroke();
      g.save();
      g.translate(512, 512);
      for (const [col, w] of [
        ["#2f6f9e", 0.5 * m],
        ["#ffffff", 0.2 * m],
      ] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineCap = "round";
        for (let k = 0; k < 6; k++) {
          g.save();
          g.rotate((k * Math.PI) / 3);
          const r = 3.2 * m;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, -r);
          for (const f of [0.45, 0.72]) {
            g.moveTo(0, -r * f);
            g.lineTo(-r * 0.22, -r * (f + 0.18));
            g.moveTo(0, -r * f);
            g.lineTo(r * 0.22, -r * (f + 0.18));
          }
          g.stroke();
          g.restore();
        }
      }
      g.restore();
    });
    const floor = add(new THREE.PlaneGeometry(S, S), new THREE.MeshLambertMaterial({ map: floorTex }), 0, 0.03, 0);
    floor.rotation.x = -Math.PI / 2;

    // walls: stacked logs
    const logDraw = (g: CanvasRenderingContext2D) => {
      const h = 256 / 8;
      for (let i = 0; i < 8; i++) {
        const y = i * h;
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, "#5e3a22");
        gr.addColorStop(0.18, "#9a6538");
        gr.addColorStop(0.55, "#b07646");
        gr.addColorStop(0.9, "#7a4a2a");
        gr.addColorStop(1, "#3a2414");
        g.fillStyle = gr;
        g.fillRect(0, y, 256, h);
        g.strokeStyle = "rgba(60,35,18,0.35)";
        g.lineWidth = 1;
        for (let k = 0; k < 4; k++) {
          const yy = y + 6 + rnd() * (h - 12);
          g.beginPath();
          g.moveTo(rnd() * 80, yy);
          g.lineTo(120 + rnd() * 136, yy + (rnd() - 0.5) * 2);
          g.stroke();
        }
      }
    };
    const wallMat = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, logDraw, S / 5, HALL_EAVE / 5) });
    const darkLog = new THREE.MeshLambertMaterial({ color: 0x4a2e1c });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff, emissive: 0x2a3a4a });
    const iceMat = new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x2d5f7d, transparent: true, opacity: 0.92 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const windowMat = new THREE.MeshBasicMaterial({
      map: canvasTex(256, 128, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, "#0f2348");
        gr.addColorStop(1, "#3c6aa8");
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 128);
        g.fillStyle = "#ffffff";
        for (let i = 0; i < 70; i++) {
          g.globalAlpha = 0.5 + rnd() * 0.5;
          g.beginPath();
          g.arc(rnd() * 256, rnd() * 128, 0.8 + rnd() * 1.8, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
        // frost creeping in from the corners
        for (const [cx2, cy2] of [
          [0, 0],
          [256, 0],
          [0, 128],
          [256, 128],
        ]) {
          const fr = g.createRadialGradient(cx2, cy2, 0, cx2, cy2, 60);
          fr.addColorStop(0, "rgba(235,248,255,0.95)");
          fr.addColorStop(1, "rgba(235,248,255,0)");
          g.fillStyle = fr;
          g.fillRect(0, 0, 256, 128);
        }
        g.fillStyle = "#4a2e1c";
        g.fillRect(0, 0, 256, 8);
        g.fillRect(0, 120, 256, 8);
        g.fillRect(0, 0, 8, 128);
        g.fillRect(248, 0, 8, 128);
        g.fillRect(124, 0, 8, 128);
        g.fillRect(0, 60, 256, 7);
      }),
    });
    const sides: [number, number, number][] = [
      [0, -fightHalf, 0],
      [0, fightHalf, Math.PI],
      [fightHalf, 0, -Math.PI / 2],
      [-fightHalf, 0, Math.PI / 2],
    ];
    const drifts: Parameters<typeof instanced>[2] = [];
    const icicles: Parameters<typeof instanced>[2] = [];
    const bulbs: Parameters<typeof instanced>[2] = [];
    const posts: Parameters<typeof instanced>[2] = [];
    const beams: Parameters<typeof instanced>[2] = [];
    const ice: Parameters<typeof instanced>[2] = [];
    const bulbCols = [0xff3b4e, 0x3dff7a, 0xffd23d, 0x46b4ff, 0xff8ad8];
    const beamY = HALL_EAVE - 4.2;
    for (const [cx, cz, ry] of sides) {
      const nx = -Math.sign(cx);
      const nz = -Math.sign(cz);
      const ax = Math.abs(cz) > 0 ? 1 : 0;
      const az = 1 - ax;
      const at = (along: number, inset: number) => [cx + ax * along + nx * inset, cz + az * along + nz * inset] as const;
      const [wx, wz] = at(0, -0.5);
      add(new THREE.BoxGeometry(S + 2, HALL_EAVE + 1, 1), wallMat, wx, HALL_EAVE / 2 - 0.5, wz, ry);
      // round log posts and a log beam, icicles hanging off the beam
      for (const p of [-fightHalf + 0.35, -5, 5, fightHalf - 0.35]) {
        const [px2, pz2] = at(p, 0.35);
        posts.push({ x: px2, y: HALL_EAVE / 2, z: pz2 });
      }
      const [bx, bz] = at(0, 0.38);
      beams.push({ x: bx, y: beamY, z: bz, rx: ax ? 0 : Math.PI / 2, rz: ax ? Math.PI / 2 : 0, sy: S / 10 });
      for (let p = -fightHalf + 0.6; p < fightHalf - 0.4; p += 0.55 + rnd() * 0.5) {
        const [ix, iz] = at(p, 0.38 + (rnd() - 0.5) * 0.3);
        const len = 0.4 + rnd() * rnd() * 1.6;
        icicles.push({ x: ix, y: beamY - 0.3 - len / 2, z: iz, rx: Math.PI, sy: len, sx: 0.8 + rnd() * 0.5, sz: 0.8 + rnd() * 0.5 });
      }
      // string lights sagging between the posts, just under the lower beam line
      const stops = [-fightHalf + 0.35, -5, 5, fightHalf - 0.35];
      let ci = 0;
      for (let k = 0; k < stops.length - 1; k++) {
        const a0 = stops[k]!;
        const a1 = stops[k + 1]!;
        for (let t = 0.06; t < 0.97; t += 0.07) {
          const along = a0 + (a1 - a0) * t;
          const [lx, lz] = at(along, 0.62);
          bulbs.push({ x: lx, y: 7 - Math.sin(t * Math.PI) * 1.1, z: lz, c: bulbCols[ci++ % bulbCols.length] });
        }
      }
      // snow drifted up against the wall
      for (let p = -fightHalf; p <= fightHalf; p += 1.1 + rnd() * 0.9) {
        const [sx, sz] = at(p, 0.2);
        drifts.push({ x: sx, y: 0, z: sz, sx: 1.2 + rnd() * 1.2, sy: 0.35 + rnd() * 0.45, sz: 0.55 + rnd() * 0.3, ry });
      }
      // frosted windows up high
      for (const p of [-10, 0, 10]) {
        const [gx, gz] = at(p, 0.04);
        add(new THREE.PlaneGeometry(6, 2.2), windowMat, gx, HALL_EAVE - 2.3, gz, ry);
        const [sx, sz] = at(p, 0.25);
        add(new THREE.BoxGeometry(6.4, 0.35, 0.5), snowMat, sx, HALL_EAVE - 3.55, sz, ry);
      }
      // doorways on the end walls, frozen shut with ice blocks, a wreath over each
      if (Math.abs(cz) > 0)
        for (const p of [-10, 10]) {
          for (const s2 of [-1, 1]) {
            const [jx, jz] = at(p + s2 * 2.4, 0.3);
            posts.push({ x: jx, y: 3.7, z: jz, sy: 7.4 / HALL_EAVE });
          }
          const [hx, hz] = at(p, 0.3);
          beams.push({ x: hx, y: 7.4, z: hz, rx: ax ? 0 : Math.PI / 2, rz: ax ? Math.PI / 2 : 0, sy: 5.4 / S });
          for (let row = 0; row < 7; row++)
            for (let col = 0; col < 4; col++) {
              const off = row % 2 ? 0.55 : 0;
              const along = p - 1.65 + col * 1.1 + off;
              if (along > p + 2.1) continue;
              const [ix, iz] = at(along, 0.08 + rnd() * 0.12);
              ice.push({ x: ix, y: 0.5 + row * 1, z: iz, ry, sx: 0.98, sy: 0.94, sz: 1, c: rnd() < 0.5 ? 0xd4f1ff : 0xaedcf5 });
            }
          const [rx2, rz2] = at(p, 0.45);
          add(new THREE.TorusGeometry(0.75, 0.26, 8, 18), new THREE.MeshLambertMaterial({ color: 0x1f7a3c, emissive: 0x0b2a14 }), rx2, 8.9, rz2, ry);
          const [bw, bwz] = at(p, 0.62);
          add(new THREE.BoxGeometry(0.55, 0.4, 0.2), new THREE.MeshLambertMaterial({ color: 0xd8263a, emissive: 0x3a0a10 }), bw, 8.25, bwz, ry);
        }
    }
    instanced(new THREE.CylinderGeometry(0.34, 0.38, HALL_EAVE, 10), darkLog, posts);
    instanced(new THREE.CylinderGeometry(0.3, 0.3, 10, 10), darkLog, beams);
    instanced(new THREE.ConeGeometry(0.12, 1, 6), iceMat, icicles);
    instanced(new THREE.SphereGeometry(0.11, 6, 5), bulbMat, bulbs);
    instanced(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), snowMat, drifts);
    instanced(new THREE.BoxGeometry(1.1, 1, 0.6), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x3a6f92 }), ice);

    // log gables and a plank roof with log rafters, lights strung along the tie beams
    const gable = new THREE.Shape();
    gable.moveTo(-fightHalf - 1, 0);
    gable.lineTo(fightHalf + 1, 0);
    gable.lineTo(0, HALL_RIDGE - HALL_EAVE + 0.6);
    gable.closePath();
    const gableMat = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, logDraw, 0.2, 0.2) });
    const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 1, bevelEnabled: false });
    for (const z of [-fightHalf - 1, fightHalf]) add(gableGeo, gableMat, 0, HALL_EAVE - 0.5, z);
    const rise = HALL_RIDGE - HALL_EAVE;
    const slope = Math.hypot(fightHalf, rise);
    const tilt = Math.atan2(rise, fightHalf);
    const plankTex = canvasTex(
      256,
      256,
      (g) => {
        for (let i = 0; i < 8; i++) {
          const k = rnd();
          g.fillStyle = `rgb(${Math.round(150 + k * 30)},${Math.round(104 + k * 22)},${Math.round(66 + k * 16)})`;
          g.fillRect(0, i * 32, 256, 32);
          g.fillStyle = "#4a2e1c";
          g.fillRect(0, i * 32, 256, 2);
          g.fillRect(rnd() * 256, i * 32, 2, 32);
        }
      },
      2,
      S / 4,
    );
    const roofMat = new THREE.MeshLambertMaterial({ map: plankTex, emissive: 0x3a2a1c });
    const rafterMat = new THREE.MeshLambertMaterial({ color: 0x4a2e1c, emissive: 0x1c110a });
    for (const sgn of [-1, 1]) {
      const r = add(new THREE.BoxGeometry(slope + 1.2, 0.6, S + 2), roofMat, (sgn * fightHalf) / 2, HALL_EAVE + rise / 2 + 0.3, 0);
      r.rotation.z = -sgn * tilt;
      for (let z = -fightHalf + 2.5; z < fightHalf; z += 5) {
        const rf = add(new THREE.CylinderGeometry(0.3, 0.3, slope, 8), rafterMat, (sgn * fightHalf) / 2, HALL_EAVE + rise / 2 - 0.2, z);
        rf.rotation.z = Math.PI / 2 - sgn * tilt;
      }
    }
    // (no tie beams across: they hung low enough to stop you building up near the roof; lights run up the rafters)
    const roofBulbs: Parameters<typeof instanced>[2] = [];
    let ci = 0;
    for (let z = -fightHalf + 2.5; z < fightHalf; z += 5)
      for (let x = -fightHalf + 0.8; x < fightHalf; x += 1.2) roofBulbs.push({ x, y: hallCeil(x) - 0.12, z, c: bulbCols[ci++ % bulbCols.length] });
    instanced(new THREE.SphereGeometry(0.12, 6, 5), bulbMat, roofBulbs);
    const ridge = add(new THREE.CylinderGeometry(0.4, 0.4, S, 8), rafterMat, 0, HALL_RIDGE - 0.6, 0);
    ridge.rotation.x = Math.PI / 2;

    // cool winter light inside, and snow drifting down through the hall
    hall.add(new THREE.HemisphereLight(0xe6f4ff, 0xb7cfe0, 0.42));
    const N = 420;
    const pos = new Float32Array(N * 3);
    const drift = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * S;
      pos[i * 3 + 1] = rnd() * HALL_EAVE;
      pos[i * 3 + 2] = (rnd() - 0.5) * S;
      drift[i] = rnd() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const flakeTex = canvasTex(32, 32, (g) => {
      const fr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      fr.addColorStop(0, "rgba(255,255,255,1)");
      fr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = fr;
      g.fillRect(0, 0, 32, 32);
    });
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.16, map: flakeTex, transparent: true, depthWrite: false, color: 0xffffff }));
    snow.frustumCulled = false;
    hall.add(snow);
    let tt = 0;
    hallTick = (dt) => {
      tt += dt;
      for (let i = 0; i < N; i++) {
        let y = pos[i * 3 + 1]! - dt * (0.7 + (i % 5) * 0.12);
        if (y < 0) y += HALL_EAVE - 1;
        pos[i * 3 + 1] = y;
        pos[i * 3] = pos[i * 3]! + Math.sin(tt * 0.8 + drift[i]!) * dt * 0.25;
      }
      snowGeo.attributes.position!.needsUpdate = true;
    };
    scene.add(hall);
  }

  function duelRoundEnd(win: boolean, by?: string) {
    if (!duel || duel.over > 0 || ended) return;
    if (win) duel.you++;
    else duel.them++;
    duel.lastWin = win;
    duel.over = 3.4;
    banner = win ? `ROUND WON  ${duel.you} – ${duel.them}` : `ROUND LOST  ${duel.you} – ${duel.them}`;
    bannerT = 3;
    if (!win) {
      player.alive = false;
      player.hp = 0;
      if (by) pushFeed(`${by} won round ${duel.round}`);
    } else pushFeed(`You won round ${duel.round}`);
    audio.play(win ? "elim" : "hurt");
  }

  function resetDuelRound() {
    if (!duel) return;
    duel.round++;
    duel.freeze = boxFight ? 0 : 3.2;
    duel.barrier = boxFight ? BARRIER_TIME : 0;
    barrierDrop = 0;
    // builds reset every round, like Fortnite's build-fight maps
    pieces.length = 0;
    piecesVer++;
    if (editPiece >= 0) leaveEdit();
    buildKind = null;
    dirty = true;
    player.x = spawnSpot(duelSide)[0];
    player.z = spawnSpot(duelSide)[1];
    player.y = 0;
    player.vx = player.vy = player.vz = 0;
    player.hp = 100;
    player.shield = 100;
    player.alive = true;
    player.crouch = false;
    player.slide = 0;
    player.yaw = spawnSpot(duelSide)[2];
    camYaw = player.yaw;
    camPitch = -0.06;
    mats.wood = mode.woodMats ?? mode.mats;
    mats.brick = mode.mats;
    mats.metal = mode.mats;
    Object.assign(mag, { ar: 30, shotgun: 5, smg: 25, sniper: 1 });
    Object.assign(reserve, { ar: 150, shotgun: 20, smg: 100, sniper: 15 });
    reloadT = 0;
    heals = 3;
    medkits = 0;
    minis = 0;
    bigPots = 0;
    healT = 0;
    slot = 0;
    adsT = 0;
    for (const a of actors) {
      if (!a.duelAI) continue;
      a.alive = true;
      a.hp = 100;
      a.shield = 100;
      a.mats = boxFight ? (mode.woodMats ?? mode.mats) : 999;
      a.x = spawnSpot(-1)[0];
      a.z = spawnSpot(-1)[1];
      a.y = 0;
      a.vx = a.vy = a.vz = 0;
      a.yaw = spawnSpot(-1)[2];
      a.gun = 1;
      a.rig.group.rotation.x = 0;
      a.label.visible = true;
      a.duelAI = freshDuelAI();
    }
    say(`Round ${duel.round} · first to ${mode.scoreLimit}`);
  }

  /*
   * Box Fight: at the start of every round each player is boxed in: four brick walls and a cone roof round
   * their square. Your own box is built by you (so you can edit it, and online it reaches the other player
   * like any build); the practice rival's box is built for it.
   */
  function boxAround(x: number, z: number, owner: number, team: number) {
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    // (both players build both boxes themselves, named the same on both sides - "box<round><N|S><k>" - so edits
    // and damage to them still reach the other player, without a box arriving after the round reset)
    const tag = `box${duel?.round ?? 1}${z > 0 ? "N" : "S"}`;
    const was = netApplying;
    netApplying = true;
    let k = 0;
    const add = (ok: boolean) => {
      if (ok) pieces[pieces.length - 1]!.uid = `${tag}${k}`;
      k++;
    };
    for (const r of [0, 1, 2, 3]) add(tryPlace("wall", ix, iz, r, owner, team, 0, true, "brick"));
    add(tryPlace("pyramid", ix, iz, 0, owner, team, CELL_H, true, "brick"));
    netApplying = was;
    dirty = true;
  }
  function buildBoxes() {
    if (!boxFight) return;
    boxAround(spawnSpot(duelSide)[0], spawnSpot(duelSide)[1], 0, player.team);
    const foe = actors.find((a) => (a.duelAI || a.net) && !a.target);
    boxAround(spawnSpot(-duelSide)[0], spawnSpot(-duelSide)[1], foe ? foe.id : 999, foe ? foe.team : 2);
  }

  function updateDuel(dt: number) {
    // Box Fight: the rival bot is held in the hall the same way you are
    if (boxFight) for (const a of actors) if (!a.net && a.alive) keepInHall(a, [spawnSpot(-1)[0], spawnSpot(-1)[1]]);
    if (!duel || ended) return;
    // round 1's boxes go up on the first frame (once the other player is in the match)
    // (Box Fight starts empty: no boxes are built for you)
    void boxesBuilt;
    void buildBoxes;
    if (duel.over > 0) {
      duel.over -= dt;
      if (duel.over <= 0) {
        if (duel.you >= mode.scoreLimit || duel.them >= mode.scoreLimit) finish(duel.you >= mode.scoreLimit, `1v1 · ${duel.you} – ${duel.them}`);
        else resetDuelRound();
      }
      return;
    }
    if (duel.freeze > 0) {
      duel.freeze -= dt;
      if (duel.freeze <= 0) {
        say("FIGHT!");
        audio.play("storm");
      }
    }
    if (duel.barrier > 0) {
      duel.barrier -= dt;
      if (duel.barrier <= 0) {
        duel.barrier = 0;
        barrierDrop = 0.001;
        say("FIGHT!");
        audio.play("storm");
      }
    }
  }

  /**
   * The 1v1 rival: pushes with the AR, swaps to the pump up close, answers damage with a wall and a
   * ramp rush (wall + ramp, again and again, to take height), boxes up to heal when it's low, and
   * shoots through your builds when you hide behind them.
   */
  function updateDuelBot(a: Actor, ai: DuelAI, dt: number) {
    if (!a.alive) {
      a.rig.group.rotation.x += (1.3 - a.rig.group.rotation.x) * Math.min(1, dt * 4);
      a.label.visible = false;
      return;
    }
    a.flash = Math.max(0, a.flash - dt);
    const dx = player.x - a.x;
    const dz = player.z - a.z;
    const d = Math.hypot(dx, dz) || 1;
    const fx = dx / d;
    const fz = dz / d;
    a.yaw = Math.atan2(-dx, -dz);
    const tot = a.hp + a.shield;
    if (tot < ai.prevHp - 0.5) ai.hurtAgo = 0;
    else ai.hurtAgo += dt;
    ai.prevHp = tot;
    const body = { x: a.x, y: a.y, z: a.z, vx: 0, vy: a.vy, vz: 0, grounded: a.grounded, crouch: false };
    const settle = () => {
      moveBody(body, dt);
      a.x = body.x;
      a.y = body.y;
      a.z = body.z;
      a.vy = body.vy;
      a.grounded = body.grounded;
      a.vx = body.vx;
      a.vz = body.vz;
    };
    if (!duel || duel.freeze > 0 || duel.over > 0 || !player.alive) {
      settle();
      return;
    }
    ai.buildCd -= dt;
    ai.boxCd -= dt;
    ai.jumpCd -= dt;
    ai.switchT -= dt;
    a.shootCd -= dt;
    a.think -= dt;
    if (a.think <= 0) {
      a.think = 0.5 + Math.random() * 0.7;
      if (Math.random() < 0.45) a.strafe = -a.strafe;
    }
    // pump up close, AR at range
    const wantGun = d < 10 ? 2 : 1;
    if (a.gun !== wantGun && ai.switchT <= 0) {
      a.gun = wantGun;
      ai.switchT = 0.45;
      a.rarity = wantGun === 2 ? 4 : 3;
    }
    const cellX = Math.floor(a.x / CELL);
    const cellZ = Math.floor(a.z / CELL);
    const level = Math.max(0, Math.round(a.y / CELL_H) * CELL_H);
    const faceRot = ((Math.round(Math.atan2(fx, fz) / (Math.PI / 2)) % 4) + 4) % 4;
    let mx = 0;
    let mz = 0;
    let speed = 0;
    if (ai.boxT > 0) {
      // boxed up: heal (shield pots), then open the wall facing you with an edit and push out
      ai.boxT -= dt;
      if (ai.boxT < 2.8) a.shield = Math.min(100, a.shield + dt * 32);
      if (ai.boxT < 1.2) a.hp = Math.min(100, a.hp + dt * 12);
      if (ai.boxT <= 0) {
        const want = (faceRot + 2) & 3;
        const wall = pieces.find((pc) => pc.kind === "wall" && pc.owner === a.id && pc.ix === cellX && pc.iz === cellZ && pc.rot === want && Math.abs(pc.base - level) < 1);
        if (wall) {
          wall.mask = 0b111000000;
          dirty = true;
        }
        ai.boxCd = 9;
      }
    } else if (tot < 95 && ai.boxCd <= 0 && d > 5 && a.grounded) {
      for (let r = 0; r < 4; r++) tryPlace("wall", cellX, cellZ, r, a.id, a.team, level, false, "brick");
      tryPlace("pyramid", cellX, cellZ, 0, a.id, a.team, level + CELL_H, false, "brick");
      ai.boxT = 3.6;
      ai.climbing = false;
    } else if (ai.climbing) {
      // up our own ramp; keep adding wall + ramp while we're behind on height
      const rx = Math.round(Math.sin(ai.rot * (Math.PI / 2)));
      const rz = Math.round(Math.cos(ai.rot * (Math.PI / 2)));
      mx = rx;
      mz = rz;
      speed = 6.4;
      if (a.y > ai.rampBase + CELL_H * 0.55 && ai.buildCd <= 0) {
        if (ai.ramps >= 5 || a.y > player.y + 5 || d < 5) ai.climbing = false;
        else {
          const nx = ai.cx + rx;
          const nz = ai.cz + rz;
          const base = ai.rampBase + CELL_H;
          tryPlace("wall", nx, nz, (ai.rot + 2) & 3, a.id, a.team, base, false, "wood");
          if (tryPlace("ramp", nx, nz, ai.rot, a.id, a.team, base, false, "wood")) {
            ai.cx = nx;
            ai.cz = nz;
            ai.rampBase = base;
            ai.ramps++;
          } else ai.climbing = false;
          ai.buildCd = 0.28;
        }
      }
      if (a.grounded && a.y < ai.rampBase - 0.8) ai.climbing = false;
    } else {
      const behindOnHeight = player.y > a.y + 1.6 && d < 26;
      const underFire = ai.hurtAgo < 0.5 && d > 8 && d < 32;
      // now and then push in with wall + ramp even when nothing forces it
      const push = d > 13 && d < 34 && Math.random() < dt * 0.3;
      if ((behindOnHeight || underFire || push) && ai.buildCd <= 0 && a.grounded) {
        const rx = Math.round(Math.sin(faceRot * (Math.PI / 2)));
        const rz = Math.round(Math.cos(faceRot * (Math.PI / 2)));
        const nx = cellX + rx;
        const nz = cellZ + rz;
        tryPlace("wall", nx, nz, (faceRot + 2) & 3, a.id, a.team, level, false, "wood");
        if (tryPlace("ramp", nx, nz, faceRot, a.id, a.team, level, false, "wood")) {
          ai.climbing = true;
          ai.rampBase = level;
          ai.ramps = 1;
          ai.cx = nx;
          ai.cz = nz;
          ai.rot = faceRot;
          ai.buildCd = 0.3;
        } else ai.buildCd = 0.8;
      }
      if (d > 9) {
        mx = fx + -fz * a.strafe * 0.35;
        mz = fz + fx * a.strafe * 0.35;
        speed = 7.2;
      } else {
        mx = -fz * a.strafe + fx * (d > 5 ? 0.3 : -0.4);
        mz = fx * a.strafe + fz * (d > 5 ? 0.3 : -0.4);
        speed = 6;
      }
      if (ai.jumpCd <= 0 && a.grounded) {
        if (Math.random() < 0.55) a.vy = 8.6;
        ai.jumpCd = 0.9 + Math.random() * 1.6;
      }
    }
    const ml = Math.hypot(mx, mz) || 1;
    body.vx = (mx / ml) * speed;
    body.vz = (mz / ml) * speed;
    body.vy = a.vy;
    settle();
    a.vx = (mx / ml) * speed;
    a.vz = (mz / ml) * speed;
    // shooting (through your builds if you hide: the shots chip the walls down)
    if (a.shootCd <= 0 && ai.switchT <= 0 && matchT > 1 && ai.boxT < 2.4) {
      const pump = a.gun === 2;
      if (pump && d > 16) a.shootCd = 0.2;
      else {
        a.shootCd = pump ? 0.9 + Math.random() * 0.25 : 0.2 + Math.random() * 0.14;
        kickWeapon(a.rig, pump ? 1.2 : 0.5);
        const ox = a.x;
        const oy = a.y + 1.45;
        const oz = a.z;
        const aimX = player.x - ox;
        const aimY = player.y + 1.15 - oy;
        const aimZ = player.z - oz;
        const al = Math.hypot(aimX, aimY, aimZ) || 1;
        const moving = Math.hypot(player.vx, player.vz) > 3 ? 0.012 : 0;
        const spread = pump ? 0.085 : 0.02 + d * 0.0007 + moving;
        const pellets = pump ? 8 : 1;
        const hear = Math.hypot(a.x - player.x, a.z - player.z);
        audio.play(pump ? "shotgun" : "shot", Math.max(0.2, Math.min(0.8, 1.1 - hear / 45)));
        for (let k = 0; k < pellets; k++) {
          const ddx = aimX / al + (Math.random() - 0.5) * spread;
          const ddy = aimY / al + (Math.random() - 0.5) * spread;
          const ddz = aimZ / al + (Math.random() - 0.5) * spread;
          const dl = Math.hypot(ddx, ddy, ddz) || 1;
          const hit = queryShot(ox, oy, oz, ddx / dl, ddy / dl, ddz / dl, 120, a.id);
          if (k === 0) spawnTracer(ox, oy, oz, ox + (ddx / dl) * (hit ? hit.t : 40), oy + (ddy / dl) * (hit ? hit.t : 40), oz + (ddz / dl) * (hit ? hit.t : 40));
          const dmg = pump ? (d < 6 ? 11 : d < 11 ? 8 : 4) : 10;
          if (hit?.kind === "actor" && hit.id === 0) hurtPlayer(dmg * (hit.head ? 1.6 : 1), a.name, a);
          else if (hit?.kind === "build") {
            const piece = pieces[hit.index];
            if (piece && piece.owner !== a.id) hitPiece(piece, dmg * 1.5, hit.x, hit.y, hit.z);
          }
        }
      }
    }
  }
  if (island) {
    mag.ar = mag.shotgun = mag.smg = mag.sniper = 0;
    reserve.ar = reserve.shotgun = reserve.smg = reserve.sniper = 0;
    heals = 0;
    medkits = 0;
    slot = 0;
  }

  function rollRarity(boost: number) {
    const r = Math.min(0.999, Math.random() + boost);
    return r < 0.38 ? 0 : r < 0.68 ? 1 : r < 0.88 ? 2 : r < 0.97 ? 3 : 4;
  }
  function rollGun(boost: number): Item {
    const s = ([1, 1, 2, 2, 3, 4] as const)[Math.floor(Math.random() * 6)]!;
    return { t: "gun", slot: s, r: rollRarity(boost) };
  }
  function rollFloor(kind: LootSpot["kind"]): Item {
    if (kind === "ammo") {
      const a = (["ar", "ar", "shotgun", "smg", "sniper"] as const)[Math.floor(Math.random() * 5)]!;
      return { t: "ammo", ammo: a, n: AMMO_N[a] };
    }
    const r = Math.random();
    if (r < 0.52) return rollGun(0);
    if (r < 0.62) return { t: "heal", n: 3 };
    if (r < 0.68) return { t: "medkit", n: 1 };
    if (r < 0.86) return { t: "shield", n: Math.random() < 0.6 ? 25 : 50 };
    const a = (["ar", "shotgun", "smg"] as const)[Math.floor(Math.random() * 3)]!;
    return { t: "ammo", ammo: a, n: AMMO_N[a] };
  }

  /* ---------- loot visuals ---------- */
  // this match's loot: the island's spots plus chests in three random shipping containers (new ones each round)
  const unseedLoot = net ? seedRandom(net.start.seed ^ 0x10070) : null;
  const roundLoot: LootSpot[] = island ? [...island.loot] : [];
  if (island) {
    const pool = [...island.containerSpots];
    for (let i = 0; i < 3 && pool.length; i++) roundLoot.push({ ...pool.splice(Math.floor(Math.random() * pool.length), 1)[0]! });
  }
  const lootChestCount = roundLoot.filter((l) => l.kind === "chest").length;
  // (room for what chests spill and for everything eliminated players drop)
  const SPARE = 260 + lootChestCount * 3;
  /** Chests and ammo boxes are containers you open; everything else is an item lying on the floor. */
  const isBox = (s: LootSpot) => s.kind === "chest" || s.kind === "ammo";
  const lootItems: LootItem[] = island ? roundLoot.map((spot, i) => ({ spot, open: false, item: isBox(spot) ? null : rollFloor(spot.kind), vis: -1, ring: -1, bob: Math.random() * 6, uid: `L${i}` })) : [];
  unseedLoot?.();
  const chestCount = lootItems.filter((l) => l.spot.kind === "chest").length;
  const ammoBoxCount = lootItems.filter((l) => l.spot.kind === "ammo").length;
  const floorCount = lootItems.length - chestCount + SPARE;
  let lootClock = 0;
  const lootMat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const ringMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75, depthWrite: false });
  /** Small vertex-coloured box for hand-built props. */
  const vcBox = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
    const c = new THREE.Color(color);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // a touch of top-down shading so the boxes read as chunky shapes
      const k = 0.86 + 0.14 * (g.attributes.normal!.getY(i) > 0.5 ? 1 : g.attributes.normal!.getY(i) < -0.5 ? -1 : 0.3);
      col[i * 3] = c.r * k;
      col[i * 3 + 1] = c.g * k;
      col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.deleteAttribute("uv");
    return g;
  };
  const vcPaint = (g: THREE.BufferGeometry, color: string) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute("uv");
    const c = new THREE.Color(color);
    const n = f.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    f.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return f;
  };
  const vcMerge = (parts: THREE.BufferGeometry[]) => {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    for (const p of parts) {
      pos.push(...(p.attributes.position!.array as Float32Array));
      nor.push(...(p.attributes.normal!.array as Float32Array));
      col.push(...(p.attributes.color!.array as Float32Array));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  // Treasure chest: wooden body with gold straps, corners and lock; domed lid hinged at the back.
  const WOOD = "#9a5f2e";
  const WOOD_D = "#6e3f1c";
  const GOLD = "#f6c544";
  const chestBaseGeo = vcMerge([
    vcBox(1.02, 0.56, 0.64, 0, 0.31, 0, WOOD),
    vcBox(1.03, 0.025, 0.65, 0, 0.22, 0, WOOD_D),
    vcBox(1.03, 0.025, 0.65, 0, 0.41, 0, WOOD_D),
    vcBox(0.1, 0.6, 0.7, -0.3, 0.31, 0, GOLD),
    vcBox(0.1, 0.6, 0.7, 0.3, 0.31, 0, GOLD),
    vcBox(1.1, 0.07, 0.72, 0, 0.035, 0, GOLD),
    vcBox(1.08, 0.05, 0.7, 0, 0.6, 0, GOLD),
    ...([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => vcBox(0.09, 0.6, 0.09, sx * 0.52, 0.31, sz * 0.33, GOLD))),
    vcBox(0.22, 0.24, 0.05, 0, 0.47, 0.345, GOLD),
    vcBox(0.05, 0.09, 0.02, 0, 0.45, 0.375, "#3a2410"),
    vcBox(0.98, 0.02, 0.6, 0, 0.585, 0, "#ffe58a"),
  ]);
  const lidDome = (r: number, len: number, color: string) => vcPaint(new THREE.CylinderGeometry(r, r, len, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.78, 1).translate(0, 0, 0.36), color);
  const chestLidGeo = vcMerge([
    lidDome(0.355, 1.04, WOOD),
    lidDome(0.375, 0.1, GOLD).translate(-0.3, 0, 0),
    lidDome(0.375, 0.1, GOLD).translate(0.3, 0, 0),
    lidDome(0.37, 0.07, GOLD).translate(-0.52, 0, 0),
    lidDome(0.37, 0.07, GOLD).translate(0.52, 0, 0),
    vcBox(1.08, 0.06, 0.05, 0, 0.02, 0.715, GOLD),
    vcBox(0.16, 0.14, 0.05, 0, 0.06, 0.735, GOLD),
  ]);
  const chestMat = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, emissive: new THREE.Color("#5a3a06"), emissiveIntensity: 0.45 });
  // floor guns use the real gun models (one instanced mesh per kind, tinted by rarity)
  const gunGeos = GUN_KIND_LIST.map((k) => gunLootGeometry(k));
  const fallbackGunGeo = vcBox(0.8, 0.16, 0.1, 0, 0, 0, "#ffffff").rotateY(Math.PI / 2);
  const gunLootMat = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  // rarity light beam: soft vertical gradient, additive
  const beamTex = (() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.55, "rgba(255,255,255,0.35)");
    grd.addColorStop(1, "rgba(255,255,255,0.9)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const beamMat = new THREE.MeshBasicMaterial({ color: "#ffffff", map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  /* item models, styled after Fortnite's (built here; no free models matched the look) */
  const itemMat = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  const shieldMat = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, emissive: new THREE.Color("#1f6fd6"), emissiveIntensity: 0.55 });
  const ammoBoxMat = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  const vcCyl = (rt: number, rb: number, h: number, seg: number, color: string) => vcPaint(new THREE.CylinderGeometry(rt, rb, h, seg), color);
  const vcLathe = (pts: [number, number][], seg: number, color: string) => vcPaint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), color);
  /** Shield Potion: a chunky round glass jug of glowing blue liquid with a silver screw cap. */
  function shieldBigGeo() {
    return vcMerge([
      vcLathe([[0.001, -0.2], [0.12, -0.2], [0.18, -0.15], [0.205, -0.06], [0.2, 0.04], [0.16, 0.12], [0.095, 0.17], [0.085, 0.2], [0.001, 0.2]], 18, "#3a9bff"),
      // pale highlight band and a white label
      vcLathe([[0.207, -0.02], [0.207, 0.02]], 18, "#bfe6ff"),
      vcBox(0.16, 0.12, 0.02, 0, -0.06, 0.2, "#f2f8ff"),
      vcBox(0.04, 0.09, 0.025, 0, -0.06, 0.205, "#2f7fe0"),
      vcBox(0.09, 0.035, 0.025, 0, -0.06, 0.205, "#2f7fe0"),
      // silver cap with ridges
      vcCyl(0.105, 0.105, 0.08, 14, "#cfd6de").translate(0, 0.24, 0),
      vcCyl(0.11, 0.11, 0.02, 14, "#9aa4ae").translate(0, 0.215, 0),
      vcCyl(0.07, 0.09, 0.03, 14, "#e8edf2").translate(0, 0.295, 0),
    ]);
  }
  /** Small Shield Potion: a little bottle of blue liquid with a cap. */
  function shieldSmallGeo() {
    return vcMerge([
      vcLathe([[0.001, -0.14], [0.075, -0.14], [0.085, -0.1], [0.085, 0.04], [0.06, 0.08], [0.04, 0.1], [0.04, 0.12], [0.001, 0.12]], 14, "#4aa8ff"),
      vcBox(0.09, 0.07, 0.015, 0, -0.04, 0.084, "#f2f8ff"),
      vcBox(0.025, 0.05, 0.02, 0, -0.04, 0.088, "#2f7fe0"),
      vcBox(0.05, 0.02, 0.02, 0, -0.04, 0.088, "#2f7fe0"),
      vcCyl(0.05, 0.05, 0.05, 12, "#cfd6de").translate(0, 0.145, 0),
    ]).scale(1.25, 1.25, 1.25);
  }
  /** Med Kit: a white hard case with a red cross, grey carry handle, latches and red corner trim. */
  function medkitGeo() {
    const W = 0.56;
    const H = 0.36;
    const D = 0.22;
    return vcMerge([
      vcBox(W, H, D, 0, 0, 0, "#f4f6f8"),
      vcBox(W + 0.01, 0.035, D + 0.01, 0, 0.02, 0, "#d33a32"),
      // red cross on both faces
      ...[1, -1].flatMap((f) => [vcBox(0.07, 0.22, 0.012, 0, -0.02, (f * (D + 0.012)) / 2, "#e2342c"), vcBox(0.22, 0.07, 0.012, 0, -0.02, (f * (D + 0.012)) / 2, "#e2342c")]),
      // handle on top
      vcBox(0.04, 0.07, 0.05, -0.12, H / 2 + 0.035, 0, "#6b7682"),
      vcBox(0.04, 0.07, 0.05, 0.12, H / 2 + 0.035, 0, "#6b7682"),
      vcBox(0.28, 0.035, 0.06, 0, H / 2 + 0.08, 0, "#4b545e"),
      // latches
      vcBox(0.05, 0.06, 0.02, -0.18, 0.05, D / 2 + 0.01, "#9aa4ae"),
      vcBox(0.05, 0.06, 0.02, 0.18, 0.05, D / 2 + 0.01, "#9aa4ae"),
      // corner bumpers
      ...([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sy) => vcBox(0.05, 0.05, D + 0.02, (sx * (W - 0.03)) / 2, (sy * (H - 0.03)) / 2, 0, "#c9302a"))),
    ]);
  }
  /** Bandages: two rolled bandages with a loose tail and a red stripe. */
  function bandageGeo() {
    const roll = (x: number, z: number) => [
      vcCyl(0.085, 0.085, 0.19, 16, "#f7f3ea").rotateZ(Math.PI / 2).translate(x, 0, z),
      vcCyl(0.088, 0.088, 0.035, 16, "#e2453c").rotateZ(Math.PI / 2).translate(x, 0, z),
      vcCyl(0.03, 0.03, 0.195, 10, "#d8d2c4").rotateZ(Math.PI / 2).translate(x, 0, z),
    ];
    return vcMerge([...roll(0, -0.05), ...roll(0.03, 0.11).map((g) => g.translate(0, 0.0, 0)), vcBox(0.17, 0.008, 0.16, 0.0, -0.08, -0.2, "#f2ede2")]).translate(0, 0.08, 0);
  }
  /** Ammo pickups, one look per ammo type (like Fortnite's light, medium, heavy and shells). */
  function ammoGeo(kind: "ar" | "smg" | "shotgun" | "sniper") {
    const parts: THREE.BufferGeometry[] = [];
    if (kind === "shotgun") {
      // a handful of red shells with brass heads
      for (let i = 0; i < 4; i++) {
        const z = -0.12 + i * 0.08;
        parts.push(vcCyl(0.035, 0.035, 0.2, 10, "#c8322b").rotateZ(Math.PI / 2).translate(0.02, 0.035, z));
        parts.push(vcCyl(0.038, 0.038, 0.05, 10, "#d9b04a").rotateZ(Math.PI / 2).translate(-0.1, 0.035, z));
      }
      parts.push(vcCyl(0.035, 0.035, 0.2, 10, "#c8322b").rotateZ(Math.PI / 2).translate(0.02, 0.1, -0.04));
      parts.push(vcCyl(0.038, 0.038, 0.05, 10, "#d9b04a").rotateZ(Math.PI / 2).translate(-0.1, 0.1, -0.04));
      return vcMerge(parts);
    }
    const box = kind === "ar" ? "#5d7a3a" : kind === "smg" ? "#6f7d8c" : "#3d4a5a";
    const W = kind === "sniper" ? 0.34 : 0.3;
    const Dp = kind === "smg" ? 0.16 : 0.2;
    parts.push(vcBox(W, 0.14, Dp, 0, 0.07, 0, box));
    parts.push(vcBox(W + 0.01, 0.03, Dp + 0.01, 0, 0.11, 0, "#e8c15a"));
    // rounds standing in the open box, brass with copper or black tips
    const n = kind === "sniper" ? 3 : 4;
    const len = kind === "sniper" ? 0.22 : kind === "smg" ? 0.1 : 0.15;
    const rad = kind === "sniper" ? 0.026 : kind === "smg" ? 0.016 : 0.02;
    const tip = kind === "sniper" ? "#2b2b2b" : "#c46a3a";
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++) {
        const x = -W / 2 + ((i + 0.5) * W) / n;
        const z = (j - 0.5) * (Dp * 0.5);
        parts.push(vcCyl(rad, rad, len, 8, "#e0b84c").translate(x, 0.14 + len / 2, z));
        parts.push(vcPaint(new THREE.ConeGeometry(rad, rad * 2.6, 8), tip).translate(x, 0.14 + len + rad * 1.3, z));
      }
    return vcMerge(parts);
  }
  /** A stack of building materials (planks / bricks / metal sheets, tinted per material) dropped by players. */
  function matsGeo() {
    return vcMerge([
      vcBox(0.62, 0.1, 0.3, 0, 0.05, 0, "#ffffff"),
      vcBox(0.62, 0.1, 0.3, 0.04, 0.155, 0.03, "#e6e6e6"),
      vcBox(0.62, 0.1, 0.3, -0.03, 0.26, -0.02, "#ffffff"),
      vcBox(0.64, 0.02, 0.32, 0, 0.105, 0, "#9a9a9a"),
      vcBox(0.64, 0.02, 0.32, 0.02, 0.21, 0.01, "#9a9a9a"),
    ]);
  }
  /** Ammo box: an olive military ammo case with a yellow band, latches and a lid that flips open. */
  function ammoBoxBaseGeo() {
    const OL = "#56663a";
    const OD = "#3f4c2a";
    return vcMerge([
      vcBox(0.86, 0.42, 0.44, 0, 0.21, 0, OL),
      vcBox(0.88, 0.04, 0.46, 0, 0.02, 0, OD),
      vcBox(0.87, 0.07, 0.45, 0, 0.27, 0, "#e3b93a"),
      // stencil blocks on the band
      ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) => vcBox(0.06, 0.04, 0.005, x, 0.27, 0.228, "#2a2a22")),
      // ribs and latches
      vcBox(0.04, 0.42, 0.46, -0.36, 0.21, 0, OD),
      vcBox(0.04, 0.42, 0.46, 0.36, 0.21, 0, OD),
      vcBox(0.08, 0.1, 0.03, -0.22, 0.38, 0.23, "#9aa4ae"),
      vcBox(0.08, 0.1, 0.03, 0.22, 0.38, 0.23, "#9aa4ae"),
      vcBox(0.8, 0.02, 0.4, 0, 0.415, 0, "#2a3220"),
    ]);
  }
  function ammoBoxLidGeo() {
    const OL = "#5f7040";
    return vcMerge([
      vcBox(0.88, 0.09, 0.46, 0, 0.045, 0.23, OL),
      vcBox(0.89, 0.02, 0.47, 0, 0.095, 0.23, "#4a5832"),
      // carry handle
      vcBox(0.05, 0.06, 0.05, -0.15, 0.13, 0.23, "#3b3f45"),
      vcBox(0.05, 0.06, 0.05, 0.15, 0.13, 0.23, "#3b3f45"),
      vcBox(0.34, 0.035, 0.06, 0, 0.17, 0.23, "#2c2f33"),
    ]);
  }
  const LV = {
    chestBase: new THREE.InstancedMesh(chestBaseGeo, chestMat, chestCount + 4),
    chestLid: new THREE.InstancedMesh(chestLidGeo, chestMat, chestCount + 4),
    gun1: new THREE.InstancedMesh(gunGeos[0] ?? fallbackGunGeo, gunLootMat, floorCount),
    gun2: new THREE.InstancedMesh(gunGeos[1] ?? fallbackGunGeo, gunLootMat, floorCount),
    gun3: new THREE.InstancedMesh(gunGeos[2] ?? fallbackGunGeo, gunLootMat, floorCount),
    gun4: new THREE.InstancedMesh(gunGeos[3] ?? fallbackGunGeo, gunLootMat, floorCount),
    heal: new THREE.InstancedMesh(bandageGeo(), itemMat, floorCount),
    medkit: new THREE.InstancedMesh(medkitGeo(), itemMat, floorCount),
    shield: new THREE.InstancedMesh(shieldSmallGeo(), shieldMat, floorCount),
    shieldBig: new THREE.InstancedMesh(shieldBigGeo(), shieldMat, floorCount),
    ammo: new THREE.InstancedMesh(ammoGeo("ar"), itemMat, floorCount),
    ammoSmg: new THREE.InstancedMesh(ammoGeo("smg"), itemMat, floorCount),
    ammoShell: new THREE.InstancedMesh(ammoGeo("shotgun"), itemMat, floorCount),
    ammoHeavy: new THREE.InstancedMesh(ammoGeo("sniper"), itemMat, floorCount),
    mats: new THREE.InstancedMesh(matsGeo(), itemMat, floorCount),
    ammoBoxBase: new THREE.InstancedMesh(ammoBoxBaseGeo(), ammoBoxMat, ammoBoxCount + 2),
    ammoBoxLid: new THREE.InstancedMesh(ammoBoxLidGeo(), ammoBoxMat, ammoBoxCount + 2),
    ring: new THREE.InstancedMesh(new THREE.RingGeometry(0.42, 0.62, 24).rotateX(-Math.PI / 2), ringMat, floorCount),
    beam: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.5, 2.6, 16, 1, true).translate(0, 1.3, 0), beamMat, floorCount),
  };
  type LvKey = keyof typeof LV;
  const lvUsed = Object.fromEntries(Object.keys(LV).map((k) => [k, 0])) as Record<LvKey, number>;
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const m of Object.values(LV)) {
    m.count = m.instanceMatrix.count;
    for (let i = 0; i < m.count; i++) m.setMatrixAt(i, _zero);
    m.frustumCulled = false;
    m.castShadow = m !== LV.ring && m !== LV.beam;
    m.visible = !!island;
    scene.add(m);
  }
  const _lc = new THREE.Color();
  function itemKey(it: Item): LvKey {
    if (it.t === "gun") return (["gun1", "gun2", "gun3", "gun4"] as const)[it.slot - 1]!;
    if (it.t === "shield") return it.n >= 50 ? "shieldBig" : "shield";
    if (it.t === "mats") return "mats";
    if (it.t === "ammo") return it.ammo === "smg" ? "ammoSmg" : it.ammo === "shotgun" ? "ammoShell" : it.ammo === "sniper" ? "ammoHeavy" : "ammo";
    return it.t;
  }
  function itemColor(it: Item) {
    if (it.t === "gun") return GUN_RARITY_BODY[it.r]!;
    if (it.t === "mats") return it.mat === "wood" ? "#c8955a" : it.mat === "brick" ? "#b5523b" : "#a7b0ba";
    return "#ffffff";
  }
  function assignVis(li: LootItem) {
    if (li.spot.kind === "ammo") {
      li.vis = lvUsed.ammoBoxBase++;
      LV.ammoBoxBase.setColorAt(li.vis, _lc.set("#ffffff"));
      LV.ammoBoxLid.setColorAt(li.vis, _lc.set("#ffffff"));
      return;
    }
    if (li.spot.kind === "chest") {
      li.vis = lvUsed.chestBase++;
      LV.chestBase.setColorAt(li.vis, _lc.set("#ffffff"));
      LV.chestLid.setColorAt(li.vis, _lc.set("#ffffff"));
      return;
    }
    const it = li.item;
    if (!it) return;
    const key = itemKey(it);
    li.vis = lvUsed[key]++;
    LV[key].setColorAt(li.vis, _lc.set(itemColor(it)));
    li.ring = lvUsed.ring++;
    const rc = it.t === "gun" ? RARITY_COLORS[it.r]! : "#ffffff";
    LV.ring.setColorAt(li.ring, _lc.set(rc));
    LV.beam.setColorAt(li.ring, _lc.set(rc).multiplyScalar(it.t === "gun" ? (it.r === 0 ? 0.22 : 0.5 + it.r * 0.12) : 0.2));
  }
  for (const li of lootItems) assignVis(li);
  const _lm = new THREE.Matrix4();
  const _lm2 = new THREE.Matrix4();
  const _lq = new THREE.Quaternion();
  const _lp = new THREE.Vector3();
  const _ls = new THREE.Vector3(1, 1, 1);
  const _le = new THREE.Euler();
  /** True once an item spilled from a chest has landed and can be picked up. */
  function lootReady(li: LootItem) {
    return !li.fly || lootClock - li.fly.start > 0.7;
  }
  // chest glow: a pulsing halo sprite and drifting sparkles on the closest unopened chests
  const GLOW_N = 6;
  const glowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,236,150,0.9)");
    grd.addColorStop(0.4, "rgba(255,200,60,0.35)");
    grd.addColorStop(1, "rgba(255,180,40,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const sparkTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(255,240,170,1)";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 3 : 15;
      g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
    }
    g.fill();
    return new THREE.CanvasTexture(c);
  })();
  const chestHalos: THREE.Sprite[] = [];
  for (let i = 0; i < GLOW_N; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.visible = false;
    scene.add(sp);
    chestHalos.push(sp);
  }
  const SPARK_PER = 9;
  const sparkPos = new Float32Array(GLOW_N * SPARK_PER * 3 + 40 * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: sparkTex, size: 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: "#ffe9a0" }));
  sparks.frustumCulled = false;
  sparks.visible = !!island;
  scene.add(sparks);
  // gold burst when a chest opens
  const bursts: { x: number; y: number; z: number; t: number }[] = [];
  const _near: LootItem[] = [];
  function drawLoot(time: number) {
    _near.length = 0;
    for (const li of lootItems) {
      if (li.vis < 0) continue;
      const s = li.spot;
      if (s.kind === "ammo") {
        let sc = 1;
        let lid = 0;
        if (li.openAt !== undefined) {
          const t = lootClock - li.openAt;
          lid = 1.75 * (1 - Math.exp(-t * 8) * Math.cos(t * 12));
          if (t > 3.4) sc = Math.max(0, 1 - (t - 3.4) / 0.35);
        }
        if (sc <= 0) {
          LV.ammoBoxBase.setMatrixAt(li.vis, _zero);
          LV.ammoBoxLid.setMatrixAt(li.vis, _zero);
          continue;
        }
        _lq.setFromAxisAngle(_up, s.yaw);
        _lm.compose(_lp.set(s.x, s.y, s.z), _lq, _ls.set(sc, sc, sc));
        LV.ammoBoxBase.setMatrixAt(li.vis, _lm);
        _lm2.makeTranslation(0, 0.42, -0.23);
        _lm.multiply(_lm2);
        _lm.multiply(_lm2.makeRotationX(-lid));
        LV.ammoBoxLid.setMatrixAt(li.vis, _lm);
        continue;
      }
      if (s.kind === "chest") {
        let sc = 1;
        let lid = 0;
        if (li.openAt !== undefined) {
          const t = lootClock - li.openAt;
          lid = 1.95 * (1 - Math.exp(-t * 7) * Math.cos(t * 13));
          if (t > 3.4) sc = Math.max(0, 1 - (t - 3.4) / 0.35);
        } else {
          // closed chests hum: a tiny lid rattle
          lid = Math.max(0, Math.sin(time * 5 + li.bob)) * 0.05;
          const dc = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
          if (dc < 55) _near.push(li);
        }
        if (sc <= 0) {
          LV.chestBase.setMatrixAt(li.vis, _zero);
          LV.chestLid.setMatrixAt(li.vis, _zero);
          continue;
        }
        _lq.setFromAxisAngle(_up, s.yaw);
        _lm.compose(_lp.set(s.x, s.y, s.z), _lq, _ls.set(sc, sc, sc));
        LV.chestBase.setMatrixAt(li.vis, _lm);
        _lm2.makeTranslation(0, 0.62, -0.36);
        _lm.multiply(_lm2);
        _lm.multiply(_lm2.makeRotationX(-lid));
        LV.chestLid.setMatrixAt(li.vis, _lm);
        continue;
      }
      const it = li.item;
      if (!it) continue;
      const key = itemKey(it);
      if (li.open) {
        LV[key].setMatrixAt(li.vis, _zero);
        if (li.ring >= 0) {
          LV.ring.setMatrixAt(li.ring, _zero);
          LV.beam.setMatrixAt(li.ring, _zero);
        }
        continue;
      }
      let px = s.x;
      let py = s.y;
      let pz = s.z;
      let spin = time * 1.4 + li.bob;
      if (li.fly && !lootReady(li)) {
        // arc out of the chest
        const u = Math.min(1, (lootClock - li.fly.start) / 0.7);
        px = li.fly.x + (s.x - li.fly.x) * u;
        pz = li.fly.z + (s.z - li.fly.z) * u;
        py = li.fly.y + (s.y - li.fly.y) * u + Math.sin(u * Math.PI) * 1.3;
        spin += u * 9;
      }
      const bob = Math.sin(time * 2.2 + li.bob) * 0.08;
      _lq.setFromEuler(_le.set(it.t === "gun" ? 0.25 : 0, spin, 0, "YXZ"));
      const sc = it.t === "gun" ? 1.05 : 1;
      _lm.compose(_lp.set(px, py + 0.55 + bob, pz), _lq, _ls.set(sc, sc, sc));
      LV[key].setMatrixAt(li.vis, _lm);
      if (li.ring >= 0) {
        if (lootReady(li)) {
          _lm.makeTranslation(s.x, s.y + 0.06, s.z);
          LV.ring.setMatrixAt(li.ring, _lm);
          const pulse = 0.85 + Math.sin(time * 3 + li.bob) * 0.15;
          _lm.compose(_lp.set(s.x, s.y + 0.02, s.z), _lq.identity(), _ls.set(pulse, it.t === "gun" ? 0.8 + it.r * 0.12 : 0.45, pulse));
          LV.beam.setMatrixAt(li.ring, _lm);
        } else {
          LV.ring.setMatrixAt(li.ring, _zero);
          LV.beam.setMatrixAt(li.ring, _zero);
        }
      }
    }
    // only draw the instance slots in use (hidden slots would still cost vertex work)
    for (const k of Object.keys(LV) as LvKey[]) {
      const m = LV[k];
      m.count = Math.min(m.instanceMatrix.count, k === "chestLid" ? lvUsed.chestBase : k === "ammoBoxLid" ? lvUsed.ammoBoxBase : k === "beam" ? lvUsed.ring : lvUsed[k]);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // halos and sparkles on the nearest closed chests
    _near.sort((a, b) => Math.hypot(a.spot.x - camera.position.x, a.spot.z - camera.position.z) - Math.hypot(b.spot.x - camera.position.x, b.spot.z - camera.position.z));
    let sp = 0;
    for (let i = 0; i < GLOW_N; i++) {
      const li = _near[i];
      const halo = chestHalos[i]!;
      if (!li) {
        halo.visible = false;
        for (let k = 0; k < SPARK_PER; k++) sparkPos.set([0, -999, 0], (i * SPARK_PER + k) * 3);
        continue;
      }
      const s = li.spot;
      halo.visible = true;
      halo.position.set(s.x, s.y + 0.55, s.z);
      const pulse = 2.3 + Math.sin(time * 3.2 + li.bob) * 0.35;
      halo.scale.set(pulse, pulse * 0.8, 1);
      for (let k = 0; k < SPARK_PER; k++) {
        const ph = (time * 0.45 + k / SPARK_PER + li.bob) % 1;
        const a = k * 2.399 + li.bob + time * 0.6;
        const r = 0.45 + 0.25 * Math.sin(k * 1.7);
        sparkPos.set([s.x + Math.cos(a) * r, s.y + 0.4 + ph * 1.5, s.z + Math.sin(a) * r], sp * 3);
        sp++;
      }
    }
    sp = GLOW_N * SPARK_PER;
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]!;
      const t = lootClock - b.t;
      if (t > 1.1) {
        bursts.splice(i, 1);
        continue;
      }
    }
    // up to 40 burst particles shared by recent bursts
    for (let k = 0; k < 40; k++) {
      const b = bursts[k % Math.max(1, bursts.length)];
      if (!b) {
        sparkPos.set([0, -999, 0], (sp + k) * 3);
        continue;
      }
      const t = lootClock - b.t;
      const a = k * 2.399;
      const v = 1.4 + (k % 5) * 0.45;
      sparkPos.set([b.x + Math.cos(a) * v * t, b.y + 0.7 + (3.2 - 4.5 * t) * t + (k % 3) * 0.1, b.z + Math.sin(a) * v * t], (sp + k) * 3);
    }
    sparkGeo.attributes.position!.needsUpdate = true;
  }
  /** Drop an item on the floor (eliminated players spill their gun, chests pop items out). */
  function spillItem(x: number, y: number, z: number, item: Item, from?: [number, number, number]) {
    if (!island) return null;
    const key = itemKey(item);
    if (lvUsed[key] >= floorCount || lvUsed.ring >= floorCount) return null;
    const li: LootItem = { spot: { kind: "floor", x, y, z, yaw: 0 }, open: false, item, vis: -1, ring: -1, bob: Math.random() * 6, uid: netSpillUid ?? `${netTag}s${netSeq++}` };
    if (from) li.fly = { x: from[0], y: from[1], z: from[2], start: lootClock };
    assignVis(li);
    lootItems.push(li);
    if (net && !netApplying) netSend({ t: "sp", u: li.uid, p: [r2(x), r2(y), r2(z)], it: item, f: from ? from.map(r2) : 0 });
    return li;
  }
  /** A clear landing spot `dist` metres from a chest at angle `ang`, pulled in before walls. */
  function landSpot(x: number, y: number, z: number, ang: number, dist: number): [number, number, number] {
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const hit = queryShot(x, y + 0.45, z, dx, 0, dz, dist + 0.5, 0);
    const d = hit && hit.kind !== "actor" ? Math.max(0.35, Math.min(dist, hit.t - 0.45)) : dist;
    return [x + dx * d, y, z + dz * d];
  }

  /* ---------- granting items ---------- */
  function gunName(it: { slot: number; r: number }) {
    return `${RARITY_NAMES[it.r]} ${SLOT_NAMES[it.slot]}`;
  }
  /** Gives an item to the player. Returns a short message, or "" when it was not useful (left on the floor). */
  /**
   * Drop the gun in your hands (the drop key, or Drop in the backpack): it lands in front of you and stays there
   * until you pick it up on purpose, so walking over it doesn't grab it straight back.
   */
  /** The items in a slot, as loot (a gun; the heals or the shields in a heals / shields slot). */
  function slotItems(which: number): Item[] {
    if (which >= 1 && which <= 4) return invOwned[which] ? [{ t: "gun", slot: which as GunSlot, r: invRarity[which]! }] : [];
    const out: Item[] = [];
    if (which === 5) {
      if (heals > 0) out.push({ t: "heal", n: heals });
      for (let i = 0; i < medkits; i++) out.push({ t: "medkit", n: 1 });
    } else if (which === 6) {
      for (let i = 0; i < bigPots; i++) out.push({ t: "shield", n: 50 });
      for (let i = 0; i < minis; i++) out.push({ t: "shield", n: 25 });
    }
    return out;
  }
  function clearSlot(which: number) {
    invOwned[which] = false;
    if (which === 5) heals = medkits = 0;
    if (which === 6) minis = bigPots = 0;
  }
  function dropHeld(which = slot) {
    if (!island || !player.alive || player.knocked || drop || which < 1 || which > 6 || !invOwned[which]) return false;
    const items = slotItems(which);
    if (!items.length) return false;
    const fwd = player.yaw + Math.PI;
    let first: LootItem | null = null;
    items.forEach((it, k) => {
      const [x, y, z] = landSpot(player.x, player.y, player.z, fwd + (k - (items.length - 1) / 2) * 0.35, 1.4);
      const li = spillItem(x, Math.max(y, surfaceAt(x, z, player.y + 1)), z, it, [player.x, player.y + 1.2, player.z]);
      if (li) li.held = true;
      first ??= li;
    });
    if (!first) return false;
    clearSlot(which);
    if (reloadT > 0 && slot === which) reloadT = 0;
    if (slot === which) {
      // like Fortnite: on to the next thing you're carrying, else the pickaxe
      const next = hotOrder.find((s) => s !== 0 && invOwned[s]);
      slot = next ?? 0;
    }
    audio.play("pickup");
    return true;
  }

  /**
   * A place in the hotbar for this kind of item (a gun type, the heals, the shields), like Fortnite: 5 slots
   * besides the pickaxe and every item in its own. The one it already has, else the first empty slot, else -1.
   */
  function slotFor(id: number) {
    const at = hotOrder.indexOf(id);
    if (at > 0) return at;
    const free = hotOrder.findIndex((x, p) => p > 0 && (x < 0 || !invOwned[x]));
    if (free > 0) hotOrder[free] = id;
    return free;
  }
  /** Room for this kind of item: a free slot, or (all full) swap out what's in your hands for it. */
  function makeRoom(id: number) {
    if (slotFor(id) > 0) return true;
    const held = slot;
    const pos = hotOrder.indexOf(held);
    if (held === 0 || pos <= 0 || !invOwned[held]) {
      grantFail = "Inventory full: hold the item to swap";
      return false;
    }
    dropHeld(held);
    hotOrder[pos] = id;
    return true;
  }
  let grantFail = "";
  function grantPlayer(it: Item, force = false): string {
    grantFail = "";
    if (it.t === "gun") {
      const id = it.slot;
      if (invOwned[id] && invRarity[id] === it.r) {
        if (!force) {
          grantFail = "You already have this one";
          return "";
        }
        reserve[SLOT_AMMO[id]!] += Math.round(AMMO_N[SLOT_AMMO[id]!] / 2);
        return "+Ammo";
      }
      let fresh = !invOwned[id];
      if (invOwned[id]) {
        // same kind of gun, any rarity: swap yours for it (yours drops, like Fortnite)
        const fwd = player.yaw + Math.PI;
        const [x, y, z] = landSpot(player.x, player.y, player.z, fwd, 1.2);
        const li = spillItem(x, Math.max(y, surfaceAt(x, z, player.y + 1)), z, { t: "gun", slot: id, r: invRarity[id]! }, [player.x, player.y + 1.2, player.z]);
        if (li) li.held = true;
        fresh = false;
      } else if (!makeRoom(id)) {
        if (!force) return "";
        reserve[SLOT_AMMO[id]!] += Math.round(AMMO_N[SLOT_AMMO[id]!] / 2);
        return "+Ammo";
      }
      invOwned[id] = true;
      invRarity[id] = it.r;
      const a = SLOT_AMMO[id]!;
      const cap = a === "ar" ? 30 : a === "shotgun" ? 5 : a === "smg" ? 25 : 1;
      if (fresh) {
        mag[a] = Math.max(mag[a], cap);
        reserve[a] += AMMO_N[a];
      }
      slot = id;
      buildKind = null;
      return gunName(it);
    }
    if (it.t === "mats") {
      gain(it.mat, it.n);
      return `+${it.n} ${it.mat}`;
    }
    if (it.t === "ammo") {
      reserve[it.ammo] += it.n;
      return `+${it.n} ${it.ammo === "ar" ? "rifle" : it.ammo} ammo`;
    }
    if (it.t === "heal") {
      if (heals >= 15 && !force) return "";
      if (!invOwned[5] && !makeRoom(5)) return "";
      heals = Math.min(15, heals + it.n);
      invOwned[5] = true;
      return `+${it.n} Bandages`;
    }
    if (it.t === "medkit") {
      if (medkits >= MAX_MEDKITS) return "";
      if (!invOwned[5] && !makeRoom(5)) return "";
      medkits = Math.min(MAX_MEDKITS, medkits + it.n);
      invOwned[5] = true;
      return `+${it.n} Med Kit`;
    }
    // shields have their own slot (never the heals' one): up to 6 minis and 3 big pots
    if (it.n >= 50) {
      if (bigPots >= MAX_BIGS) return "";
      if (!invOwned[6] && !makeRoom(6)) return "";
      bigPots++;
      invOwned[6] = true;
      return "+1 Shield Potion";
    }
    if (minis >= MAX_MINIS) return "";
    if (!invOwned[6] && !makeRoom(6)) return "";
    minis++;
    invOwned[6] = true;
    return "+1 Mini Shield";
  }
  const BOT_GUN: Record<GunSlot, { cd: [number, number]; dmg: number; range: number; spread: number; pellets: number; pref: number; kind: "ar" | "shotgun" | "smg" | "sniper" }> = {
    1: { cd: [0.38, 0.62], dmg: 8, range: 75, spread: 0.06, pellets: 1, pref: 22, kind: "ar" },
    2: { cd: [0.95, 1.25], dmg: 7, range: 16, spread: 0.13, pellets: 6, pref: 4, kind: "shotgun" },
    3: { cd: [0.18, 0.3], dmg: 5.5, range: 40, spread: 0.09, pellets: 1, pref: 9, kind: "smg" },
    4: { cd: [2.1, 2.7], dmg: 55, range: 150, spread: 0.012, pellets: 1, pref: 45, kind: "sniper" },
  };
  function botScore(a: Actor) {
    return a.gun ? 1 + (a.rarity ?? 0) * 0.3 + (a.gun === 1 ? 0.3 : a.gun === 2 ? 0.4 : 0) : 0;
  }
  function grantBot(a: Actor, it: Item) {
    if (it.t === "gun") {
      const cur = a.gun ? 1 + (a.rarity ?? 0) * 0.3 : 0;
      if (1 + it.r * 0.3 >= cur) {
        a.gun = it.slot;
        a.rarity = it.r;
      }
    } else if (it.t === "shield") a.shield = Math.min(100, a.shield + it.n);
    else if (it.t === "heal" || it.t === "medkit") a.heals = (a.heals ?? 0) + it.n;
  }
  function openChest(li: LootItem, who: Actor | null) {
    if (li.open) return;
    li.open = true;
    li.openAt = lootClock;
    const s = li.spot;
    if (netApplying) {
      // opened by another player: what's inside arrives as its own messages
      if (Math.hypot(s.x - player.x, s.z - player.z) < 30) audio.play("chest");
      return;
    }
    if (net && li.uid) netSend({ t: "ch", u: li.uid });
    if (s.kind === "ammo") {
      // ammo box: two or three stacks of ammo, favouring the guns the player carries
      if (Math.hypot(s.x - player.x, s.z - player.z) < 30) audio.play("chest");
      if (who) return;
      const carried = ([1, 2, 3, 4] as const).filter((k) => invOwned[k]).map((k) => SLOT_AMMO[k]!);
      const pickAmmo = (): AmmoKind => (carried.length && Math.random() < 0.7 ? carried[Math.floor(Math.random() * carried.length)]! : (["ar", "ar", "shotgun", "smg", "sniper"] as const)[Math.floor(Math.random() * 5)]!);
      const from: [number, number, number] = [s.x, s.y + 0.5, s.z];
      const n = Math.random() < 0.4 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = pickAmmo();
        const it: Item = { t: "ammo", ammo: a, n: AMMO_N[a] };
        const [x, y, z] = landSpot(s.x, s.y, s.z, s.yaw + (k - (n - 1) / 2) * 0.7, 1.3);
        if (!spillItem(x, y, z, it, from)) grantPlayer(it, true);
      }
      return;
    }
    bursts.push({ x: s.x, y: s.y, z: s.z, t: lootClock });
    const gun = rollGun(0.12);
    const xr = Math.random();
    const extra: Item = xr < 0.35 ? { t: "heal", n: 3 } : xr < 0.5 ? { t: "medkit", n: 1 } : { t: "shield", n: xr < 0.75 ? 25 : 50 };
    const near = Math.hypot(s.x - player.x, s.z - player.z) < 30;
    if (near) audio.play("chest");
    if (!who) {
      // Fortnite-style: the loot pops out of the chest and lands in front of it
      const from: [number, number, number] = [s.x, s.y + 0.7, s.z];
      const ammo: Item = { t: "ammo", ammo: SLOT_AMMO[(gun as { slot: number }).slot]!, n: AMMO_N[SLOT_AMMO[(gun as { slot: number }).slot]!] };
      const items: [Item, number, number][] = [
        [gun, 0, 1.55],
        [ammo, -0.75, 1.35],
        [extra, 0.75, 1.35],
      ];
      for (const [it, da, dist] of items) {
        const [x, y, z] = landSpot(s.x, s.y, s.z, s.yaw + da, dist);
        if (!spillItem(x, y, z, it, from)) grantPlayer(it, true);
      }
      const m = MAT_ORDER[Math.floor(Math.random() * 3)]!;
      gain(m, 30);
      floatAt(s.x, s.y + 1.4, s.z, `+30 ${m}`);
      return;
    }
    grantBot(who, gun);
    grantBot(who, extra);
    who.mats += 30;
  }

  /* ---------- drop ship ---------- */
  const unseedBus = net ? seedRandom(net.start.seed ^ 0x5151) : null;
  // every match the ship flies a new line: any heading, over a random spot of the island (not always the middle)
  const busAng = Math.random() * Math.PI * 2;
  // (sideways offset of the flight line: anywhere from one side of the island to the other)
  const busOff = (Math.random() * 2 - 1) * (island ? island.landRadius * 0.7 : 55);
  unseedBus?.();
  const bdx = Math.cos(busAng);
  const bdz = Math.sin(busAng);
  const BUS_LEN = island ? island.mapHalf * 1.05 : 255;
  /** Seconds after the drop ship sets off before anyone can jump. */
  const BUS_WAIT = 10;
  /** Thanked the driver this match (the emote key on the drop ship, once). */
  let thankedDriver = false;
  /** On the drop ship the emote button thanks the driver instead (once a match), like Fortnite. */
  function thankDriver() {
    if (emoteWheel) setEmoteWheel(false);
    if (thankedDriver || drop !== "bus") return;
    thankedDriver = true;
    const who = myStart?.name ?? "You";
    pushFeed(`${net ? who : "You"} thanked the driver`);
    say("You thanked the driver!");
    audio.play("ui");
    if (net) netSend({ t: "thx", n: who });
  }
  const bus = {
    x0: -bdx * BUS_LEN - bdz * busOff,
    z0: -bdz * BUS_LEN + bdx * busOff,
    x1: bdx * BUS_LEN - bdz * busOff,
    z1: bdz * BUS_LEN + bdx * busOff,
    t: 0,
    dur: (BUS_LEN * 2) / 30,
    // way up over the island like the Battle Bus, so the skydive is a proper one
    y: 380,
  };
  function busXZ(t = bus.t): [number, number] {
    const u = Math.min(1, Math.max(0, t / bus.dur));
    return [bus.x0 + (bus.x1 - bus.x0) * u, bus.z0 + (bus.z1 - bus.z0) * u];
  }
  const ferry = buildFerry();
  const busModel = ferry.group;
  busModel.rotation.y = Math.atan2(-bdz, bdx);
  busModel.visible = !!island;
  scene.add(busModel);
  function makeGlider(id: string) {
    const gear = gearById(id);
    const g = buildGlider(gear.kind === "glider" ? gear : gearById("glider"));
    scene.add(g.group, ...g.trails);
    return g;
  }
  const playerGlider = makeGlider(opts.gliderId ?? "glider");
  const BOT_GLIDERS = GEAR.filter((g) => g.kind === "glider").map((g) => g.id);
  let drop: "bus" | "fall" | "glide" | null = island && preT <= 0 ? "bus" : null;
  if (spawnIsle) {
    // start on the spawn island, facing the countdown board
    const [sx, sz, syaw] = spawnPoints(16)[net ? Math.max(0, net.start.players.findIndex((p) => p.id === net.myId)) : 0]!;
    player.x = sx;
    player.z = sz;
    player.y = groundHeight(sx, sz);
    camYaw = syaw;
    player.yaw = syaw;
  }
  let jumpWas = false;
  let bigMap = false;

  function nearestPoi(x: number, z: number) {
    if (!island) return "";
    let best = "";
    let bd = 1e9;
    for (const p of island.pois) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < p.r && d < bd) {
        bd = d;
        best = p.name;
      }
    }
    return best;
  }

  /** Skydiving and gliding for the player. */
  /** Skydive pose state: seconds since jumping, body pitch (forward lean), roll (turn lean), dive blend. */
  let skyT = 0;
  let skyPitch = 0;
  let skyRoll = 0;
  let skyDive = 0;
  function updateDrop(dt: number) {
    const st = opts.getSettings();
    const jump = isDown("Space") || isDown(st.binds.jump) || opts.pad.jump;
    const pressed = jump && !jumpWas;
    jumpWas = jump;
    if (drop === "bus") {
      const [bx, bz] = busXZ();
      player.x = bx;
      player.z = bz;
      player.y = bus.y - 4;
      player.vx = player.vy = player.vz = 0;
      // (nobody can jump for the first BUS_WAIT seconds of the flight)
      if ((pressed && bus.t > BUS_WAIT) || bus.t > bus.dur * 0.9) {
        // leap off the deck like jumping out of the Battle Bus: a hop up and out, then into the dive
        drop = "fall";
        player.vx = bdx * 14;
        player.vz = bdz * 14;
        player.vy = 6.5;
        skyT = 0;
        skyPitch = 0;
        skyRoll = 0;
        skyDive = 0;
        // (no jump sound)
      }
      return;
    }
    const wish = readMove();
    const fx = -Math.sin(camYaw);
    const fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    let mx = fx * wish.z + rx * wish.x;
    let mz = fz * wish.z + rz * wish.x;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }
    const ground = surfaceAt(player.x, player.z, player.y);
    const above = player.y - ground;
    if (drop === "fall" && (above < 32 || (pressed && above < 70))) {
      drop = "glide";
      audio.play("ui");
    }
    const dive = drop === "fall" && wish.z > 0.5;
    // skydive pose: tip forward into a belly-down fall (steeper while diving), lean into turns
    skyT += dt;
    if (drop === "fall") {
      const wantPitch = skyT < 0.35 ? -0.15 : dive ? 1.5 : 1.25 + Math.max(0, wish.z) * 0.1 - Math.max(0, -wish.z) * 0.3;
      skyPitch += (wantPitch - skyPitch) * Math.min(1, dt * (skyT < 0.9 ? 3.2 : 4.5));
      skyRoll += (-wish.x * 0.42 - skyRoll) * Math.min(1, dt * 4);
      skyDive += ((dive ? 1 : 0) - skyDive) * Math.min(1, dt * 4);
    } else {
      skyPitch += (0.12 - skyPitch) * Math.min(1, dt * 5);
      skyRoll += (-wish.x * 0.18 - skyRoll) * Math.min(1, dt * 4);
    }
    // skydiving like Fortnite: let go of the keys and you float down slowly; steer any way with WASD; hold
    // forward to dive (much faster down, and forward)
    const hs = drop === "fall" ? (dive ? 24 : 20) : 12;
    const vt = drop === "fall" ? (dive ? -44 : -13) : -7.5;
    const kh = 1 - Math.exp(-3 * dt);
    player.vx += (mx * hs - player.vx) * kh;
    player.vz += (mz * hs - player.vz) * kh;
    player.vy += (vt - player.vy) * (1 - Math.exp(-2 * dt));
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    player.y += player.vy * dt;
    // (well out past the island the sky ends; the storm already hurts out there)
    const lim = (island?.radius ?? 200) + 140;
    const rr = Math.hypot(player.x, player.z);
    if (rr > lim) {
      player.x *= lim / rr;
      player.z *= lim / rr;
    }
    player.yaw += angDelta(player.yaw, camYaw) * Math.min(1, 6 * dt);
    const floor = surfaceAt(player.x, player.z, player.y + 1);
    if (player.y <= floor) {
      player.y = floor;
      player.vy = 0;
      player.grounded = true;
      drop = null;
      audio.play("build", 0.6);
      const where = nearestPoi(player.x, player.z);
      if (where) say(`Landed at ${where}`);
    }
  }

  /* ---------- storm circles ---------- */
  const BR_PHASES = [
    // the storm waits about a minute, then moves to its next random spot
    { wait: 60, shrink: 40, r: 230, dps: 1 },
    { wait: 60, shrink: 34, r: 150, dps: 1 },
    { wait: 60, shrink: 30, r: 95, dps: 2 },
    { wait: 60, shrink: 26, r: 56, dps: 4 },
    { wait: 60, shrink: 22, r: 30, dps: 6 },
    { wait: 60, shrink: 18, r: 12, dps: 8 },
    { wait: 60, shrink: 24, r: 0, dps: 12 },
  ];
  let brPhase = 0;
  let brStage: "pre" | "wait" | "shrink" | "done" = "pre";
  let brT = 0;
  let fromX = 0;
  let fromZ = 0;
  let fromR = 240;
  let toX = 0;
  let toZ = 0;
  let toR = 150;
  function pickNext() {
    const ph = BR_PHASES[brPhase]!;
    const room = Math.max(0, stormR - ph.r) * 0.85;
    let nx = stormX;
    let nz = stormZ;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * room;
      nx = stormX + Math.cos(a) * d;
      nz = stormZ + Math.sin(a) * d;
      if (Math.hypot(nx, nz) + ph.r * 0.35 < (island?.landRadius ?? 130) && groundHeight(nx, nz) > 1) break;
    }
    toX = nx;
    toZ = nz;
    toR = ph.r;
  }
  if (island) {
    stormX = 0;
    stormZ = 0;
    stormR = island.radius + 15;
    pickNext();
    stormMesh.scale.set(stormR, 8, stormR);
    stormMesh.position.y = 120;
  }
  function stormDps() {
    return BR_PHASES[Math.min(brPhase, BR_PHASES.length - 1)]!.dps;
  }
  function updateStormBR(dt: number) {
    if (brStage === "pre") {
      if (bus.t >= bus.dur) {
        brStage = "wait";
        brT = BR_PHASES[0]!.wait;
      }
    } else if (brStage === "wait") {
      brT -= dt;
      if (brT <= 0) {
        brStage = "shrink";
        brT = BR_PHASES[brPhase]!.shrink;
        fromX = stormX;
        fromZ = stormZ;
        fromR = stormR;
        say("The storm is closing in!");
        audio.play("storm");
      }
    } else if (brStage === "shrink") {
      brT -= dt;
      const ph = BR_PHASES[brPhase]!;
      const u = 1 - Math.max(0, brT) / ph.shrink;
      stormX = fromX + (toX - fromX) * u;
      stormZ = fromZ + (toZ - fromZ) * u;
      stormR = fromR + (toR - fromR) * u;
      if (brT <= 0) {
        brPhase++;
        if (brPhase < BR_PHASES.length) {
          pickNext();
          brStage = "wait";
          brT = BR_PHASES[brPhase]!.wait;
        } else brStage = "done";
      }
    }
    stormMesh.scale.set(Math.max(1, stormR), 8, Math.max(1, stormR));
    stormMesh.position.set(stormX, 120, stormZ);
    // the clouds swirl round the wall and roll upward
    stormTex.offset.x = (matchT * 0.0035) % 1;
    stormTex.offset.y = (matchT * 0.02) % 1;
    stormRing.scale.set(Math.max(1, stormR), Math.max(1, stormR), 1);
    stormRing.position.set(stormX, 2.5, stormZ);
    const dps = stormDps();
    stormTick -= dt;
    // the storm hurts from the moment you leave the drop ship: skydiving or gliding out past it (back toward
    // the spawn island) costs health too
    if (player.alive && drop !== "bus" && preT <= 0 && Math.hypot(player.x - stormX, player.z - stormZ) > stormR && stormTick <= 0) {
      // (heading back out to sea before the storm has even formed is punished harder)
      // (the storm takes health only, like Fortnite: shields don't stop it)
      hurtPlayer(drop || brStage === "pre" ? Math.max(dps, 5) : dps, "the storm", undefined, true);
      audio.play("storm");
    }
    if (stormTick <= 0) stormTick = 0.8;
    for (const a of actors) {
      // (nobody takes storm damage on the spawn island while waiting for the drop ship)
      if (!a.alive || a.drop || a.ctl || preT > 0) continue;
      if (Math.hypot(a.x - stormX, a.z - stormZ) > stormR) {
        a.hp -= dps * dt;
        if (a.hp <= 0) hurtActor(a, 1, false, false, "the storm");
      }
    }
  }

  /* ---------- bots ---------- */
  const BOT_NAMES = ["Pixel_Pete", "Tidewalker", "Nova", "Buckshot Bea", "Mossy", "Kettle", "Rook77", "Juniper", "Sparrow", "Chomper", "Vex", "Lumen", "Grit", "Hazel_K", "Pogo", "Ember", "Quill", "Drift"];
  const LAND_SPOTS = island ? [...island.pois.map((p) => [p.x, p.z, p.r * 0.6] as const), [0, 0, 120] as const] : [];
  function addRoyaleBots(n: number) {
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
      const [bx, bz] = busXZ(0);
      // duos: the first bot is your teammate (team 1), the rest pair up into teams of two
      addBot(net ? netBotTeam(i) : squads ? (i === 0 ? 1 : 2 + Math.floor((i - 1) / 2)) : 2, bx, bz, names[i % names.length]!);
      const a = actors[actors.length - 1]!;
      const spot = LAND_SPOTS[Math.floor(Math.random() * LAND_SPOTS.length)]!;
      const ang = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * spot[2];
      a.tx = spot[0] + Math.cos(ang) * rr;
      a.tz = spot[1] + Math.sin(ang) * rr;
      // jump when the ship is closest to the chosen landing spot
      const px = a.tx - bus.x0;
      const pz = a.tz - bus.z0;
      const along = (px * (bus.x1 - bus.x0) + pz * (bus.z1 - bus.z0)) / ((BUS_LEN * 2) ** 2);
      a.dropAt = Math.min(bus.dur * 0.88, Math.max(BUS_WAIT + 0.3, along * bus.dur - 2 + Math.random() * 2));
      a.drop = "bus";
      a.gun = null;
      a.rarity = 0;
      a.mats = 0;
      a.shield = 0;
      a.heals = 0;
      a.y = bus.y;
      a.goalT = 0;
      a.stuckT = 0;
      a.px = a.x;
      a.pz = a.z;
      a.foe = -1;
      a.react = 0;
      a.lootI = -1;
      a.skip = new Set();
      a.glider = makeGlider(BOT_GLIDERS[(i * 7 + 3) % BOT_GLIDERS.length]!);
      a.label.material.depthTest = true;
    }
  }

  /** The nearest teammate still on their feet (the player or a bot). */
  function standingMate(a: Actor): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bd = Infinity;
    if (player.team === a.team && player.alive && !player.knocked) {
      bd = Math.hypot(player.x - a.x, player.z - a.z);
      best = { x: player.x, z: player.z };
    }
    for (const o of actors) {
      if (o === a || o.team !== a.team || !o.alive || o.knocked || o.target) continue;
      const d = Math.hypot(o.x - a.x, o.z - a.z);
      if (d < bd) {
        bd = d;
        best = { x: o.x, z: o.z };
      }
    }
    return best;
  }

  /** A knocked teammate within reach (the player or a bot): where they are and how far. */
  function downedMate(a: Actor): { who: Actor | "player"; x: number; z: number; d: number } | null {
    let best: { who: Actor | "player"; x: number; z: number; d: number } | null = null;
    if (player.team === a.team && player.alive && player.knocked) {
      const d = Math.hypot(player.x - a.x, player.z - a.z);
      if (d < 60) best = { who: "player", x: player.x, z: player.z, d };
    }
    for (const o of actors) {
      if (o === a || o.team !== a.team || !o.alive || !o.knocked) continue;
      const d = Math.hypot(o.x - a.x, o.z - a.z);
      if (d < 60 && (!best || d < best.d)) best = { who: o, x: o.x, z: o.z, d };
    }
    return best;
  }

  function botSteer(a: Actor, mx: number, mz: number): [number, number] {
    const probe = 0.9;
    if (!blocked(a.x + mx * probe, a.z + mz * probe, a.y, false)) return [mx, mz];
    for (const ang of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const nx = mx * c - mz * s;
      const nz = mx * s + mz * c;
      if (!blocked(a.x + nx * probe, a.z + nz * probe, a.y, false)) return [nx, nz];
    }
    if (a.grounded) a.vy = 8.6;
    return [mx, mz];
  }

  function findLoot(a: Actor) {
    let best = -1;
    let bd = 48;
    for (let i = 0; i < lootItems.length; i++) {
      const li = lootItems[i]!;
      if (li.open || a.skip?.has(i) || !lootReady(li)) continue;
      if (li.spot.kind !== "chest") {
        const it = li.item;
        if (!it) continue;
        if (it.t === "gun" && a.gun && 1 + it.r * 0.3 < botScore(a)) continue;
        if (it.t === "ammo" || it.t === "heal") continue;
      }
      const d = Math.hypot(li.spot.x - a.x, li.spot.z - a.z) + Math.abs(li.spot.y - a.y) * 3;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  function updateBotBR(a: Actor, dt: number) {
    if (stageFreeze) return;
    if (!a.alive) {
      a.rig.group.rotation.x += (1.3 - a.rig.group.rotation.x) * Math.min(1, dt * 4);
      a.label.visible = false;
      return;
    }
    a.flash = Math.max(0, a.flash - dt);
    a.shootCd -= dt;
    a.think -= dt;
    a.coverCd -= dt;
    a.react = (a.react ?? 0) - dt;
    if (preT > 0) {
      warmupBot(a, dt);
      return;
    }
    if (a.drop === "bus") {
      const [bx, bz] = busXZ();
      a.x = bx;
      a.z = bz;
      a.y = bus.y - 4;
      // your duos teammate jumps right after you do
      const withYou = squads && a.team === player.team && player.alive;
      if (withYou ? drop !== "bus" || bus.t >= bus.dur * 0.88 : bus.t >= (a.dropAt ?? 3)) {
        a.drop = "fall";
        a.vy = -6;
      }
      return;
    }
    if (a.drop === "fall" || a.drop === "glide") {
      // your teammate glides down next to you
      if (squads && a.team === player.team && player.alive) {
        a.tx = player.x + 4;
        a.tz = player.z + 3;
      }
      const ground = surfaceAt(a.x, a.z, a.y);
      if (a.drop === "fall" && a.y - ground < 30) a.drop = "glide";
      const dx = (a.tx ?? 0) - a.x;
      const dz = (a.tz ?? 0) - a.z;
      const d = Math.hypot(dx, dz) || 1;
      const hs = Math.min(a.drop === "fall" ? 17 : 12, d * 0.8);
      a.vx += ((dx / d) * hs - a.vx) * Math.min(1, dt * 2.4);
      a.vz += ((dz / d) * hs - a.vz) * Math.min(1, dt * 2.4);
      const vt = a.drop === "fall" ? (d < 40 ? -44 : -18) : -7.5;
      a.vy += (vt - a.vy) * Math.min(1, dt * 2);
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.y += a.vy * dt;
      a.yaw = Math.atan2(-a.vx, -a.vz);
      const floor = surfaceAt(a.x, a.z, a.y + 1);
      if (a.y <= floor) {
        a.y = floor;
        a.vy = 0;
        a.drop = null;
        a.grounded = true;
        a.mats = 40 + Math.floor(Math.random() * 60);
        a.px = a.x;
        a.pz = a.z;
      }
      return;
    }

    if (a.knocked) {
      // knocked: crawl toward the nearest teammate still standing
      let mx = 0;
      let mz = 0;
      const mate = squads ? standingMate(a) : null;
      if (mate && Math.hypot(mate.x - a.x, mate.z - a.z) > 1.6) {
        const d = Math.hypot(mate.x - a.x, mate.z - a.z) || 1;
        mx = (mate.x - a.x) / d;
        mz = (mate.z - a.z) / d;
        a.yaw = Math.atan2(-mx, -mz);
      }
      a.vx = mx * 1.4;
      a.vz = mz * 1.4;
      const kb = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, grounded: a.grounded, crouch: true };
      moveBody(kb, dt);
      a.x = kb.x;
      a.y = kb.y;
      a.z = kb.z;
      a.vy = kb.vy;
      a.grounded = kb.grounded;
      return;
    }
    // duos: a knocked teammate nearby with no fight going on: go and revive them
    if (squads) {
      const down = downedMate(a);
      const fightNear = a.foe != null && a.foe >= 0;
      if (down && (!fightNear || down.d < 6)) {
        a.foe = -1;
        const d = down.d;
        if (d > 1.5) {
          const dx = down.x - a.x;
          const dz = down.z - a.z;
          let [mx, mz] = botSteer(a, dx / (d || 1), dz / (d || 1));
          a.vx += (mx * 8 - a.vx) * Math.min(1, dt * 10);
          a.vz += (mz * 8 - a.vz) * Math.min(1, dt * 10);
          a.yaw = Math.atan2(-dx, -dz);
          void mx;
          void mz;
        } else {
          a.vx = a.vz = 0;
          if (down.who === "player") {
            player.reviveT += dt;
            player.reviveBy = a.name;
            if (player.reviveT >= REVIVE_TIME) revivePlayer();
          } else {
            down.who.reviveT = (down.who.reviveT ?? 0) + dt;
            if ((down.who.reviveT ?? 0) >= REVIVE_TIME) reviveActor(down.who);
          }
        }
        const rb = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, grounded: a.grounded, crouch: false };
        moveBody(rb, dt);
        a.x = rb.x;
        a.y = rb.y;
        a.z = rb.z;
        a.vy = rb.vy;
        a.grounded = rb.grounded;
        return;
      }
      if (a.team === player.team) {
        // reviving stops when the bot walks away
        if (player.reviveBy === a.name) {
          player.reviveT = 0;
          player.reviveBy = "";
        }
      }
    }

    /* perception */
    if (a.think <= 0) {
      a.think = 0.28 + Math.random() * 0.2;
      const cands: { id: number; x: number; y: number; z: number; d: number }[] = [];
      if (player.alive && !drop && !(teamPlay && player.team === a.team)) cands.push({ id: 0, x: player.x, y: player.y, z: player.z, d: Math.hypot(player.x - a.x, player.z - a.z) });
      for (const o of actors) if (o !== a && o.alive && !o.drop && !(teamPlay && o.team === a.team)) cands.push({ id: o.id, x: o.x, y: o.y, z: o.z, d: Math.hypot(o.x - a.x, o.z - a.z) });
      cands.sort((p, q) => p.d - q.d);
      const sight = a.gun === 4 ? 120 : 62;
      let found = -1;
      for (const c of cands.slice(0, 3)) {
        if (c.d > sight) break;
        const ox = a.x;
        const oy = a.y + 1.5;
        const oz = a.z;
        const tx = c.x - ox;
        const ty = c.y + 1.1 - oy;
        const tz = c.z - oz;
        const tl = Math.hypot(tx, ty, tz) || 1;
        const h = queryShot(ox, oy, oz, tx / tl, ty / tl, tz / tl, tl + 1, a.id, true);
        if (h?.kind === "actor" && h.id === c.id) {
          found = c.id;
          break;
        }
        if (c.d < 4) {
          found = c.id;
          break;
        }
      }
      if (found !== a.foe) {
        a.foe = found;
        if (found >= 0) a.react = 0.6 + Math.random() * 0.7;
      }
      if ((a.foe! < 0 || !a.gun) && (!a.gun || botScore(a) < 1.5 || a.shield < 50) && (a.lootI ?? -1) < 0) {
        a.lootI = findLoot(a);
        const li = a.lootI >= 0 ? lootItems[a.lootI] : undefined;
        a.path = [];
        if (li?.spot.path) {
          const box = li.spot.inside;
          const indoors = box && a.x > box[0] && a.x < box[2] && a.z > box[1] && a.z < box[3];
          a.path = li.spot.path.slice(indoors ? 2 : 0).map((p) => [...p] as [number, number, number]);
          if (indoors && a.y > li.spot.y - 1) a.path = [];
        }
      }
    }
    let foeObj = a.foe === 0 ? (player.alive ? { x: player.x, y: player.y, z: player.z } : null) : a.foe! > 0 ? actors.find((o) => o.id === a.foe && o.alive) ?? null : null;
    if (!foeObj) a.foe = -1;
    else if (!a.gun && Math.hypot(foeObj.x - a.x, foeObj.z - a.z) > 7 && (a.lootI ?? -1) >= 0) foeObj = null;

    /* movement goal */
    let gx = a.goalX ?? a.x;
    let gz = a.goalZ ?? a.z;
    let strafe = false;
    let pref = 0;
    const inStormNow = Math.hypot(a.x - stormX, a.z - stormZ) > stormR - 3;
    const outsideNext = brStage !== "pre" && Math.hypot(a.x - toX, a.z - toZ) > toR - 4 && (brStage === "shrink" || brT < 20);
    if (foeObj && !inStormNow) {
      const g = a.gun ? BOT_GUN[a.gun as GunSlot] : null;
      pref = g ? g.pref : 1;
      const dx = foeObj.x - a.x;
      const dz = foeObj.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > pref + 5) {
        gx = foeObj.x;
        gz = foeObj.z;
      } else if (d < pref - 3 && pref > 3) {
        gx = a.x - dx;
        gz = a.z - dz;
      } else strafe = true;
      a.yaw = Math.atan2(-dx, -dz);
    } else if (inStormNow || outsideNext) {
      gx = brStage === "shrink" || inStormNow ? stormX : toX;
      gz = brStage === "shrink" || inStormNow ? stormZ : toZ;
    } else if ((a.lootI ?? -1) >= 0) {
      const li = lootItems[a.lootI!];
      if (!li || li.open) a.lootI = -1;
      else if (a.path && a.path.length) {
        const wp = a.path[0]!;
        gx = wp[0];
        gz = wp[2];
        if (Math.hypot(wp[0] - a.x, wp[2] - a.z) < 1.1) a.path.shift();
      } else {
        gx = li.spot.x;
        gz = li.spot.z;
        if (Math.hypot(li.spot.x - a.x, li.spot.z - a.z) < 1.7 && Math.abs(li.spot.y - a.y) < 1.8) {
          if (isBox(li.spot)) openChest(li, a);
          else if (li.item) {
            grantBot(a, li.item);
            li.open = true;
            netTake(li);
          }
          a.lootI = -1;
        }
      }
    } else if (squads && a.team === player.team && player.alive && Math.hypot(player.x - a.x, player.z - a.z) > 14) {
      // your teammate sticks with you
      gx = player.x + 3;
      gz = player.z + 3;
    } else {
      a.goalT = (a.goalT ?? 0) - dt;
      if (a.goalT <= 0 || Math.hypot(gx - a.x, gz - a.z) < 3) {
        const cx = brStage === "pre" ? a.x : toX;
        const cz = brStage === "pre" ? a.z : toZ;
        const rad = brStage === "pre" ? 40 : Math.max(6, toR * 0.7);
        const ang = Math.random() * Math.PI * 2;
        gx = cx + Math.cos(ang) * Math.random() * rad;
        gz = cz + Math.sin(ang) * Math.random() * rad;
        a.goalT = 8 + Math.random() * 8;
      }
    }
    a.goalX = gx;
    a.goalZ = gz;
    const dx = gx - a.x;
    const dz = gz - a.z;
    const dist = Math.hypot(dx, dz) || 1;
    let mx = dx / dist;
    let mz = dz / dist;
    if (strafe) {
      if (Math.random() < dt * 1.5) a.strafe = -a.strafe;
      mx = (-dz / dist) * a.strafe;
      mz = (dx / dist) * a.strafe;
    }
    const moving = dist > 1.2 || strafe;
    let speed = 0;
    if (moving) {
      [mx, mz] = botSteer(a, mx, mz);
      speed = strafe ? 5.6 : foeObj ? 7.6 : 8.6;
      if (island && island.wet(a.x, a.z) && a.y < 0.2) speed *= 0.6;
    }
    a.vx += (mx * speed - a.vx) * Math.min(1, dt * 10);
    a.vz += (mz * speed - a.vz) * Math.min(1, dt * 10);
    if (!foeObj && speed > 0) a.yaw = Math.atan2(-a.vx, -a.vz);
    const body = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, grounded: a.grounded, crouch: false };
    moveBody(body, dt);
    a.x = body.x;
    a.y = body.y;
    a.z = body.z;
    a.vy = body.vy;
    a.grounded = body.grounded;
    // walk through doors: open any closed door the bot is pushing against
    if (island && moving) {
      for (let i = 0; i < island.doors.length; i++) {
        const d = island.doors[i]!;
        if (d.open || Math.abs(a.y - d.y) > 1.6) continue;
        if (Math.hypot(d.cx - a.x, d.cz - a.z) < 1.9) netDoor(i, true);
      }
    }
    // stuck detection
    a.stuckT = (a.stuckT ?? 0) + dt;
    if (a.stuckT > 1.6) {
      const moved = Math.hypot(a.x - (a.px ?? a.x), a.z - (a.pz ?? a.z));
      if (moving && moved < 0.9) {
        if ((a.lootI ?? -1) >= 0) a.skip?.add(a.lootI!);
        a.lootI = -1;
        a.goalT = 0;
        if (a.grounded) a.vy = 8.6;
      }
      a.stuckT = 0;
      a.px = a.x;
      a.pz = a.z;
    }

    /* combat */
    if (foeObj && (a.react ?? 0) <= 0 && matchT > 3) {
      const ox = a.x;
      const oy = a.y + 1.45;
      const oz = a.z;
      const d = Math.hypot(foeObj.x - ox, foeObj.z - oz);
      if (!a.gun) {
        if (d < 2.3 && a.shootCd <= 0) {
          a.shootCd = 0.85;
          if (a.foe === 0) hurtPlayer(15, a.name, a);
          else {
            const o = actors.find((x) => x.id === a.foe);
            if (o) hurtActor(o, 15, false, false, a.name);
          }
        }
      } else {
        const g = BOT_GUN[a.gun as GunSlot];
        if (a.shootCd <= 0 && d < g.range) {
          a.shootCd = g.cd[0] + Math.random() * (g.cd[1] - g.cd[0]);
          kickWeapon(a.rig, g.kind === "sniper" ? 1.5 : g.kind === "shotgun" ? 1.25 : 0.5);
          const hear = Math.hypot(a.x - player.x, a.z - player.z);
          if (hear < 90) audio.play(g.kind === "shotgun" ? "shotgun" : g.kind === "sniper" ? "sniper" : g.kind === "smg" ? "smg" : "shot", Math.max(0.08, Math.min(0.6, 1 - hear / 90)));
          const mult = RAR_MULT[a.rarity ?? 0]!;
          if (net) netShotBuf = [];
          for (let p = 0; p < g.pellets; p++) {
            const ax = foeObj.x - ox;
            const ay = foeObj.y + 1.1 - oy;
            const az = foeObj.z - oz;
            const al = Math.hypot(ax, ay, az) || 1;
            const spread = g.spread + d * 0.0016 + (a.foe === 0 && Math.hypot(player.vx, player.vz) > 6 ? 0.03 : 0);
            const ddx = ax / al + (Math.random() - 0.5) * spread;
            const ddy = ay / al + (Math.random() - 0.5) * spread;
            const ddz = az / al + (Math.random() - 0.5) * spread;
            const dl = Math.hypot(ddx, ddy, ddz) || 1;
            const hit = queryShot(ox, oy, oz, ddx / dl, ddy / dl, ddz / dl, g.range, a.id);
            if (p === 0) spawnTracer(ox, oy, oz, ox + (ddx / dl) * (hit ? hit.t : 30), oy + (ddy / dl) * (hit ? hit.t : 30), oz + (ddz / dl) * (hit ? hit.t : 30));
            if (hit?.kind === "actor" && hit.id === 0) hurtPlayer(g.dmg * mult * (hit.head ? 1.5 : 1), a.name, a);
            else if (hit?.kind === "actor") {
              const o = actors.find((x) => x.id === hit.id);
              if (o) hurtActor(o, g.dmg * mult * (hit.head ? 1.5 : 1), hit.head, false, a.name);
            } else if (hit?.kind === "build") {
              const piece = pieces[hit.index];
              if (piece && piece.owner !== a.id) hitPiece(piece, g.dmg, hit.x, hit.y, hit.z);
            } else if (hit?.kind === "ground" && hit.veh != null) damageVehicle(vehicles[hit.veh]!, g.dmg, hit.x, hit.y, hit.z);
            else if (hit?.kind === "ground" && hit.box && patchOf(hit.box)) hitPatch(patchOf(hit.box)!, g.dmg, hit.x, hit.y, hit.z);
            else if (hit?.kind === "ground") shatter(hit.box);
          }
          if (netShotBuf) {
            netSend({ t: "f", id: a.id, k: g.kind, tr: netShotBuf }, { unreliable: true });
            netShotBuf = null;
          }
        }
      }
      // panic wall when hurt
      if (a.hp + a.shield < 70 && a.coverCd <= 0 && a.mats >= 10 && d > 5) {
        const fx = (foeObj.x - a.x) / (d || 1);
        const fz = (foeObj.z - a.z) / (d || 1);
        const ix = Math.floor((a.x + fx * 2.4) / CELL);
        const iz = Math.floor((a.z + fz * 2.4) / CELL);
        const rot = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : fz > 0 ? 0 : 2;
        const base = Math.max(surfaceAt((ix + 0.5) * CELL, (iz + 0.5) * CELL, a.y + 1), groundFit("wall", ix, iz, (rot + 2) & 3));
        const botMat: BuildMat = a.id % 5 === 0 ? "metal" : a.id % 3 === 0 ? "brick" : "wood";
        if (tryPlace("wall", ix, iz, (rot + 2) & 3, a.id, a.team, base, false, botMat)) {
          a.coverCd = 3 + Math.random() * 2;
        } else a.coverCd = 1;
      }
    } else if (!foeObj && a.hp < 60 && (a.heals ?? 0) > 0 && Math.random() < dt * 0.4) {
      a.heals = (a.heals ?? 0) - 1;
      a.hp = Math.min(100, a.hp + 35);
    }
  }

  const unseedBots = net ? seedRandom(net.start.seed ^ 0xb075) : null;
  /** Online: the real players fill the first places; bots make up the rest of the 16. */
  const humans = net ? net.start.players.length : 1;
  if (island) addRoyaleBots(net ? Math.max(0, 16 - humans) : Math.max(0, Math.min(15, opts.bots ?? 15)));
  if (island && preT > 0) {
    // everyone waits on the spawn island with the player until the drop ship leaves
    const pts = spawnPoints(16);
    actors.forEach((a, i) => {
      if (a.target) return;
      const [x, z, yaw] = pts[(i + humans) % pts.length]!;
      a.drop = null;
      a.x = x;
      a.z = z;
      a.y = groundHeight(x, z);
      a.vx = a.vy = a.vz = 0;
      a.grounded = true;
      a.yaw = yaw;
      a.goalX = x;
      a.goalZ = z;
      a.goalT = 1 + Math.random() * 5;
    });
  }
  unseedBots?.();

  /** Spawn island warm-up for a bot: wander about, hop around, wait for the ship. */
  function warmupBot(a: Actor, dt: number) {
    a.goalT = (a.goalT ?? 0) - dt;
    if (a.goalT <= 0) {
      a.goalT = 3 + Math.random() * 6;
      if (Math.random() < 0.35) {
        a.goalX = a.x;
        a.goalZ = a.z;
      } else {
        const ang = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * 30;
        a.goalX = SPAWN_ISLE.x + Math.cos(ang) * r;
        a.goalZ = SPAWN_ISLE.z + Math.sin(ang) * r;
      }
    }
    const dx = (a.goalX ?? a.x) - a.x;
    const dz = (a.goalZ ?? a.z) - a.z;
    const d = Math.hypot(dx, dz);
    let mx = 0;
    let mz = 0;
    let speed = 0;
    if (d > 1.2) {
      [mx, mz] = botSteer(a, dx / d, dz / d);
      speed = 5.5;
    }
    a.vx += (mx * speed - a.vx) * Math.min(1, dt * 10);
    a.vz += (mz * speed - a.vz) * Math.min(1, dt * 10);
    if (speed > 0) a.yaw = Math.atan2(-a.vx, -a.vz);
    if (a.grounded && Math.random() < dt * 0.25) a.vy = 8.6;
    const body = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, grounded: a.grounded, crouch: false };
    moveBody(body, dt);
    a.x = body.x;
    a.y = body.y;
    a.z = body.z;
    a.vy = body.vy;
    a.grounded = body.grounded;
  }

  /** Warm-up over: clear the spawn island builds and put everyone on the drop ship. */
  function launchBus() {
    // (an emote wheel left open on the spawn island closes as you board)
    if (emoteWheel) setEmoteWheel(false);
    emote = null;
    preT = 0;
    if (isHost) netSend({ t: "launch" });
    if (spawnIsle) {
      scene.remove(spawnIsle.group);
      spawnIsle.group.visible = false;
    }
    pieces.length = 0;
    piecesVer++;
    if (editPiece >= 0) leaveEdit();
    buildKind = null;
    dirty = true;
    slot = 0;
    drop = "bus";
    bus.t = 0;
    player.vx = player.vy = player.vz = 0;
    for (const a of actors) {
      if (a.target || !a.alive) continue;
      a.drop = "bus";
      a.vx = a.vy = a.vz = 0;
      a.grounded = false;
      a.y = bus.y;
      a.goalT = 0;
      a.foe = -1;
    }
    say("All aboard! The drop ship is leaving");
    audio.play("ui");
  }


  /** Pickaxe health of world boxes (house wall sections, fences, props), set on the first hit. */
  const worldHp = new WeakMap<StaticBox, number>();
  function worldMaxHp(b: StaticBox) {
    return b.mat === "metal" ? 240 : b.mat === "brick" ? 180 : b.mat === "wood" ? 120 : 100;
  }
  /** Upright things break; flat walkable things (floors, roofs, foundations, docks) don't. */
  function breakable(b: StaticBox) {
    if (b.dead || b.glass || b.door !== undefined) return false;
    const h = b.maxY - b.minY;
    const thin = Math.min(b.maxX - b.minX, b.maxZ - b.minZ);
    const ground = groundHeight((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    // upright things, and flat things up off the ground (roofs, balconies, upper floors, shelves); only what
    // lies on the ground itself (foundations, paths, docks at the waterline) stays so you can't fall through
    return (h >= 0.35 && h >= thin * 0.6 && b.maxY > ground + 0.3) || b.minY > Math.max(ground, 0) + 1.6;
  }

  /** Shatter a window pane: hide it, spray shards, tinkle. */
  function shatter(box: StaticBox | null | undefined) {
    if (!island || !box?.glass) return false;
    const c = island.breakGlass(box);
    if (!c) return false;
    if (net && !netApplying) netSend({ t: "wb", i: island.boxes.indexOf(box), g: 1 });
    spawnChunks("metal", c[0], c[1], c[2], 10, 2.4, false, ["#cfeeff", "#9fd4f2", "#ffffff", "#bfe6ff"]);
    if (Math.hypot(c[0] - player.x, c[2] - player.z) < 45) audio.play("glass");
    return true;
  }

  let lootPrompt = "";

  /* ---------- drivable cars ---------- */
  const vehEnv: VehicleEnv = {
    ground: (x, z, feet) => surfaceAt(x, z, feet, false),
    blocked: (x, z, y0, y1, r, self) => {
      if (blockedRange(x, z, y0, y1, r, true)) return true;
      for (const o of vehicles) if (o !== self && vehicleTouches(o, x, z, y0, y1, r)) return true;
      return false;
    },
    wet: (x, z) => groundHeight(x, z) < -0.5,
  };

  function enterVehicle(v: Vehicle) {
    if (!v.alive || v.driver >= 0) return;
    driving = v;
    v.driver = 0;
    buildKind = null;
    if (editPiece >= 0) leaveEdit();
    reloadT = 0;
    player.vx = player.vy = player.vz = 0;
    camYaw = v.yaw + Math.PI;
    lookIdle = 0;
    audio.play("ui");

  }

  function exitVehicle() {
    const v = driving;
    if (!v) return;
    driving = null;
    v.driver = -1;
    audio.engine(0);
    for (const side of [1, -1] as const) {
      const [x, z] = doorPos(v, side);
      const g = surfaceAt(x, z, v.y + 1);
      if (!blocked(x, z, g, false)) {
        player.x = x;
        player.z = z;
        player.y = g;
        break;
      }
      if (side === -1) {
        // both doors blocked: climb out onto the roof
        player.x = v.x;
        player.z = v.z;
        player.y = vehicleRoof(v, v.x, v.z);
      }
    }
    player.crouch = false;
    player.vx = Math.sin(v.yaw) * v.speed * 0.5;
    player.vz = Math.cos(v.yaw) * v.speed * 0.5;
    player.vy = 2;
  }

  function damageVehicle(v: Vehicle, dmg: number, x: number, y: number, z: number) {
    if (!v.alive) return;
    v.hp -= dmg;
    v.hurtT = 0.12;
    spawnChunks("metal", x, y, z, 3, 3, false);
    if (v.hp > 0) return;
    // boom: the car blows up (fireball, flash, smoke, a big bang) and hurts everyone and every build close by
    v.alive = false;
    v.group.visible = false;
    spawnChunks("metal", v.x, v.y + 0.8, v.z, 26, 9, true, ["#2b2b2b", "#ff8a2a", "#ffd34a", "#555"]);
    explodeAt(v.x, v.y, v.z);
    {
      const near = Math.hypot(player.x - v.x, player.z - v.z);
      shake = Math.min(0.8, shake + Math.max(0, 0.6 - near / 60));
    }
    const hitBy: [Piece, number, number, number][] = [];
    for (const p of pieces) {
      if (p.hp <= 0) continue;
      const [ax, az] = pieceAnchor(p.kind, p.ix, p.iz, p.rot);
      const d = Math.hypot(ax - v.x, p.base + 1.5 - v.y, az - v.z);
      if (d < 7) hitBy.push([p, Math.round(90 * (1 - d / 7)), ax, az]);
    }
    for (const [p, dmg, ax, az] of hitBy) if (p.hp > 0) hitPiece(p, dmg, ax, p.base + 1, az);
    const near = (px: number, py: number, pz: number) => Math.hypot(px - v.x, py - v.y, pz - v.z);
    if (driving === v) {
      exitVehicle();
      hurtPlayer(40, "an exploding car");
    } else if (near(player.x, player.y, player.z) < 6) hurtPlayer(Math.round(50 * (1 - near(player.x, player.y, player.z) / 6)), "an exploding car");
    for (const a of actors) {
      if (!a.alive) continue;
      const d = near(a.x, a.y, a.z);
      if (d < 6) hurtActor(a, Math.round(60 * (1 - d / 6)), false, true, "car");
    }
  }

  function updateDriving(dt: number) {
    const v = driving!;
    const st = opts.getSettings();
    const wish = readMove();
    const brake = isDown("Space") || isDown(st.binds.jump) || !!opts.pad.jump;
    const before = v.speed;
    const impact = driveVehicle(v, dt, Math.max(-1, Math.min(1, wish.z)), Math.max(-1, Math.min(1, -wish.x)), brake, vehEnv);
    if (impact > 9) {
      damageVehicle(v, (impact - 9) * 6, v.x + Math.sin(v.yaw) * v.hl, v.y + 0.6, v.z + Math.cos(v.yaw) * v.hl);
      if (impact > 16) hurtPlayer(Math.round((impact - 16) * 2.5), "a crash");
      shake = Math.min(0.5, shake + impact * 0.015);
      audio.play("hit");
    }
    if (!driving) return; // exploded
    if (vehEnv.wet(v.x, v.z) && v.y < -0.4) {
      // drove into the sea: the engine floods
      v.speed *= 1 - Math.min(1, dt * 3);
      damageVehicle(v, 25 * dt, v.x, v.y, v.z);
      if (!driving) return;
    }
    const [sx, sy, sz] = seatPos(v);
    player.x = sx;
    player.y = sy;
    player.z = sz;
    player.vx = player.vy = player.vz = 0;
    player.yaw = v.yaw + Math.PI;
    player.crouch = true;
    player.grounded = true;
    // the chase camera swings back behind the car when you stop looking around
    lookIdle += dt;
    if (lookIdle > 0.8 && Math.abs(v.speed) > 3) {
      const want = v.yaw + Math.PI + (v.speed < 0 ? Math.PI : 0);
      let d = want - camYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      camYaw += d * Math.min(1, dt * 2.2);
      camPitch += (0.18 - camPitch) * Math.min(1, dt * 1.5);
    }
    // running people over
    for (const [a, t] of runOverCd) if (t - dt <= 0) runOverCd.delete(a);
    else runOverCd.set(a, t - dt);
    if (Math.abs(v.speed) > 6)
      for (const a of actors) {
        if (!a.alive || runOverCd.has(a)) continue;
        if (!vehicleTouches(v, a.x, a.z, a.y + 0.2, a.y + 1.6, 0.45)) continue;
        runOverCd.set(a, 0.8);
        hurtActor(a, Math.round(Math.abs(v.speed) * 2.2), false, true, "car");
        a.vx += Math.sin(v.yaw) * v.speed * 0.6;
        a.vz += Math.cos(v.yaw) * v.speed * 0.6;
        a.vy = 6;
        v.speed *= 0.75;
        shake = Math.min(0.4, shake + 0.1);
      }
    // engine note from the speed (the RPM goes up through the gears); idling it still ticks over
    audio.engine(Math.max(0.06, Math.min(1, Math.abs(v.speed) / 27)));
    void before;
  }


  /** Doors in edited walls (anyone's builds): X opens/closes them, swinging away from you. Works in every mode. */
  let doorPrompt = "";
  let doorUseWas = false;
  function updateBuildDoors() {
    doorPrompt = "";
    const st2 = opts.getSettings();
    const use2 = isDown(st2.binds.interact) || !!opts.pad.interact;
    const pressed = use2 && !doorUseWas;
    doorUseWas = use2;
    if (!player.alive || drop || driving) return false;
    let best: { p: Piece; d: NonNullable<Piece["doors"]>[number] } | null = null;
    let bd = 2.3;
    for (const pc of pieces) {
      if (!pc.doors || Math.abs(pc.base + 1 - player.y) > 2.2) continue;
      for (const d of pc.doors) {
        const r = doorRect(d.col, pc.mask);
        piecePoint(pc, (r.x0 + r.x1) / 2, 1, -CELL / 2 + TH / 2, _v1);
        const dist = Math.hypot(_v1.x - player.x, _v1.z - player.z);
        if (dist < bd) {
          bd = dist;
          best = { p: pc, d };
        }
      }
    }
    if (!best) return false;
    doorPrompt = best.d.open ? "Close door" : "Open door";
    // Auto open doors: running into a closed door opens it (away from you); it never shuts on its own
    let bump = false;
    if (!best.d.open && st2.autoOpenDoors !== false && bd < 1.35) {
      const pc = best.p;
      const yaw = pc.rot * (Math.PI / 2);
      const lzp = (player.x - (pc.ix + 0.5) * CELL) * Math.sin(yaw) + (player.z - (pc.iz + 0.5) * CELL) * Math.cos(yaw);
      const vz = player.vx * Math.sin(yaw) + player.vz * Math.cos(yaw);
      const off = lzp - (-CELL / 2 + TH / 2);
      // moving toward the door's plane (or pressing into it while it holds you back)
      const wish = readMove();
      const wz = (-Math.sin(camYaw) * wish.z + Math.cos(camYaw) * wish.x) * Math.sin(yaw) + (-Math.cos(camYaw) * wish.z - Math.sin(camYaw) * wish.x) * Math.cos(yaw);
      bump = (off > 0 && (vz < -1 || wz < -0.4)) || (off < 0 && (vz > 1 || wz > 0.4));
    }
    if (pressed || bump) {
      const pc = best.p;
      const yaw = pc.rot * (Math.PI / 2);
      const lzp = (player.x - (pc.ix + 0.5) * CELL) * Math.sin(yaw) + (player.z - (pc.iz + 0.5) * CELL) * Math.cos(yaw);
      if (!best.d.open) best.d.dir = lzp > -CELL / 2 + TH / 2 ? 1 : -1;
      best.d.open = !best.d.open;
      dirty = true;
      netShape(pc);
      audio.play("edit");
    }
    return true;
  }

  function updateIdleVehicles(dt: number) {
    for (const v of vehicles) if (v.alive && v !== driving) idleVehicle(v, dt, vehEnv);
  }

  let useWas = false;
  function updateLootPlayer() {
    lootPrompt = "";
    if (!island || !player.alive || drop) return;
    const stI = opts.getSettings();
    const useI = isDown(stI.binds.interact) || !!opts.pad.interact;
    if (driving) {
      lootPrompt = "Exit car";
      if (useI && !useWas) exitVehicle();
      useWas = useI;
      return;
    }
    // a car within reach of a door beats chests and doors further away
    let car: Vehicle | null = null;
    let cd = 1.4;
    for (const v of vehicles) {
      if (!v.alive || v.driver >= 0 || Math.abs(v.y - player.y) > 2) continue;
      // distance from the player to the car's footprint
      const ex = player.x - v.x;
      const ez = player.z - v.z;
      const cu = Math.abs(ex * Math.cos(v.yaw) - ez * Math.sin(v.yaw)) - v.hw;
      const cw = Math.abs(ex * Math.sin(v.yaw) + ez * Math.cos(v.yaw)) - v.hl;
      const d = Math.hypot(Math.max(0, cu), Math.max(0, cw));
      if (d < cd) {
        cd = d;
        car = v;
      }
    }
    if (car) {
      lootPrompt = "Drive";
      if (useI && !useWas) enterVehicle(car);
      useWas = useI;
      return;
    }
    let best: LootItem | null = null;
    let bd = 2.6;
    let pick: LootItem | null = null;
    let pd = 9;
    for (const li of lootItems) {
      if (li.open) continue;
      const dy = li.spot.y - player.y;
      if (dy > 1.8 || dy < -1.8) continue;
      const d = Math.hypot(li.spot.x - player.x, li.spot.z - player.z);
      if (isBox(li.spot)) {
        if (d < bd) {
          bd = d;
          best = li;
        }
      } else if (d < 1.6 && li.item && lootReady(li) && (li.item.t === "gun" || li.item.t === "shield" || li.item.t === "heal" || li.item.t === "medkit" || li.held)) {
        // guns (whatever their rarity), shields and healing are picked up on purpose (interact), like
        // Fortnite, not hoovered up by walking over them
        if (d < pd) {
          pd = d;
          pick = li;
        }
      } else if (d < 1.5 && li.item && lootReady(li)) {
        const msg = grantPlayer(li.item);
        if (msg) {
          li.open = true;
          netTake(li);
          say(msg);
          audio.play("pickup");
        }
      }
    }
    // doors: pick the nearest door if it is closer than any chest
    let door = -1;
    let dd = 2.1;
    island.doors.forEach((d, i) => {
      if (Math.abs(player.y - d.y) > 1.6) return;
      const dist = Math.hypot(d.cx - player.x, d.cz - player.z);
      if (dist < dd && dist < bd) {
        dd = dist;
        door = i;
      }
    });
    if (pick && pd <= bd && pd <= dd) {
      door = -1;
      best = null;
      const it = pick.item!;
      lootPrompt = `Pick up ${it.t === "gun" ? gunName(it) : it.t === "shield" ? (it.n >= 50 ? "Shield Potion" : "Mini Shield") : it.t === "medkit" ? "Med Kit" : it.t === "ammo" ? "ammo" : it.t === "mats" ? it.mat : "Bandages"}`;
    } else pick = null;
    if (door >= 0) lootPrompt = island.doors[door]!.open ? "Close door" : "Open door";
    else if (best) lootPrompt = best.spot.kind === "ammo" ? "Open ammo box" : "Open chest";
    const st = opts.getSettings();
    // Auto open doors: walking into a closed house door opens it
    if (st.autoOpenDoors !== false && Math.hypot(player.vx, player.vz) > 1.5) {
      island.doors.forEach((d, i) => {
        if (d.open || Math.abs(player.y - d.y) > 1.6) return;
        const dx = d.cx - player.x;
        const dz = d.cz - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.6 && (dx * player.vx + dz * player.vz) / dist > 1) {
          netDoor(i, true);
          audio.play("edit");
        }
      });
    }
    const use = isDown(st.binds.interact) || !!opts.pad.interact;
    // (holding interact next to a knocked teammate revives them instead)
    if (use && !useWas && !reviving && !revivePrompt) {
      if (pick) {
        const msg = grantPlayer(pick.item!);
        if (msg) {
          pick.open = true;
          netTake(pick);
          say(msg);
          audio.play("pickup");
        } else {
          const it = pick.item!;
          say(grantFail ? grantFail : it.t === "gun" ? "You already have this one" : it.t === "shield" ? (it.n >= 50 ? `Full: ${MAX_BIGS} Shield Potions max` : `Full: ${MAX_MINIS} Mini Shields max`) : it.t === "medkit" ? `Full: ${MAX_MEDKITS} Med Kits max` : "Full on bandages");
        }
      } else if (door >= 0) {
        netDoor(door);
        audio.play("edit");
      } else if (best) openChest(best, null);
    }
    useWas = use;
  }
  const sunOffset = skyParts.sunDisc.position.clone();

  function updateActor(a: Actor, dt: number) {
    if (a.ctl) {
      updateRemote(a, dt);
      return;
    }
    if (island) {
      updateBotBR(a, dt);
      return;
    }
    if (duel && a.duelAI) {
      updateDuelBot(a, a.duelAI, dt);
      return;
    }
    if (!a.alive) {
      a.respawn -= dt;
      a.rig.group.rotation.x += (1.3 - a.rig.group.rotation.x) * Math.min(1, dt * 4);
      a.rig.group.position.y -= dt * 0.4;
      a.label.visible = false;
      if (a.respawn <= 0 && (mode.respawn || a.target)) {
        a.alive = true;
        a.hp = a.target ? 45 : 100;
        a.shield = a.target ? 0 : 0;
        a.x = a.homeX + (Math.random() - 0.5) * 2;
        a.z = a.homeZ;
        a.y = Math.max(0, groundHeight(a.x, a.z));
        a.rig.group.rotation.x = 0;
        a.label.visible = true;
      }
      return;
    }
    a.flash = Math.max(0, a.flash - dt);
    a.shootCd -= dt;
    a.think -= dt;
    a.coverCd -= dt;
    if (a.target) {
      a.patrol += dt;
      a.x = a.homeX + Math.sin(a.patrol * (0.7 + (a.id % 3) * 0.25)) * (3.5 + (a.id % 4));
      a.z = a.homeZ;
      a.y = 0;
      a.yaw += dt * 0.4;
      return;
    }
    let tx = player.x;
    let tz = player.z;
    let threat = { x: player.x, y: player.y, z: player.z, alive: player.alive, team: player.team, id: 0 };
    if (!player.alive || (mode.teams && player.team === a.team)) {
      const foe = actors.find((o) => o.alive && o.id !== a.id && (mode.teams ? o.team !== a.team : true) && !o.target);
      if (foe) {
        tx = foe.x;
        tz = foe.z;
        threat = foe;
      } else if (mode.storm) {
        tx = stormX;
        tz = stormZ;
      }
    }
    if (mode.passive && a.aggro <= 0) {
      a.patrol += dt;
      tx = a.homeX + Math.cos(a.patrol * 0.25) * 8;
      tz = a.homeZ + Math.sin(a.patrol * 0.22) * 8;
    } else a.aggro = Math.max(0, a.aggro - dt);
    if (mode.storm && Math.hypot(a.x - stormX, a.z - stormZ) > stormR - 2) {
      tx = stormX;
      tz = stormZ;
    }
    const dx = tx - a.x;
    const dz = tz - a.z;
    const dist = Math.hypot(dx, dz) || 1;
    let mx = dx / dist;
    let mz = dz / dist;
    if (a.think <= 0) {
      a.think = 0.35 + Math.random() * 0.4;
      if (Math.random() < 0.4) a.strafe = -a.strafe;
    }
    if (dist < 5.6) {
      mx = (-dz / dist) * a.strafe;
      mz = (dx / dist) * a.strafe;
    } else if (dist < 16 && a.aggro > 0) {
      mx += (-dz / dist) * a.strafe * 0.85;
      mz += (dx / dist) * a.strafe * 0.85;
    }
    const ml = Math.hypot(mx, mz) || 1;
    const sp = dist > 6 ? 8.2 : 5.4;
    a.vx = (mx / ml) * sp;
    a.vz = (mz / ml) * sp;
    a.yaw = Math.atan2(-dx, -dz);
    if (Math.random() < dt * 0.4 && a.grounded && blocked(a.x + a.vx * 0.2, a.z, a.y, false)) a.vy = 8;
    const body = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, grounded: true, crouch: false };
    moveBody(body, dt);
    a.x = body.x;
    a.y = body.y;
    a.z = body.z;
    a.vy = body.vy;
    a.grounded = body.grounded;
    if (a.y < -20) {
      a.hp = 0;
      a.alive = false;
      a.respawn = mode.respawn ? 2.5 : 999;
    }
    const canSee = matchT > 3 && dist < 34 && a.aggro > 0 && threat.alive !== false;
    if (canSee && a.shootCd <= 0 && dist < 30) {
      a.shootCd = 0.32 + Math.random() * 0.45;
      kickWeapon(a.rig, 0.6);
      const ox = a.x;
      const oy = a.y + 1.45;
      const oz = a.z;
      const aimX = threat.x - ox;
      const aimY = threat.y + 1.1 - oy;
      const aimZ = threat.z - oz;
      const al = Math.hypot(aimX, aimY, aimZ) || 1;
      const spread = 0.07 + dist * 0.002;
      const ddx = aimX / al + (Math.random() - 0.5) * spread;
      const ddy = aimY / al + (Math.random() - 0.5) * spread;
      const ddz = aimZ / al + (Math.random() - 0.5) * spread;
      const dl = Math.hypot(ddx, ddy, ddz) || 1;
      const hear = Math.hypot(a.x - player.x, a.z - player.z);
      audio.play(a.id % 2 ? "shotgun" : "shot", Math.max(0.12, Math.min(0.65, 1.05 - hear / 34)));
      const hit = queryShot(ox, oy, oz, ddx / dl, ddy / dl, ddz / dl, 48, a.id);
      spawnTracer(ox, oy, oz, ox + (ddx / dl) * (hit ? hit.t : 20), oy + (ddy / dl) * (hit ? hit.t : 20), oz + (ddz / dl) * (hit ? hit.t : 20));
      if (hit?.kind === "actor" && hit.id === 0) hurtPlayer(6, a.name);
      else if (hit?.kind === "actor") {
        const o = actors.find((x) => x.id === hit.id);
        if (o) hurtActor(o, 9, hit.head, false);
      } else if (hit?.kind === "build") {
        const piece = pieces[hit.index];
        if (piece && piece.owner !== a.id) {
          hitPiece(piece, 12, hit.x, hit.y, hit.z);
        }
      }
      if (a.hp < 55 && a.coverCd <= 0 && a.mats >= 10) {
        const ix = Math.floor((a.x - Math.sin(a.yaw) * 2.2) / CELL);
        const iz = Math.floor((a.z - Math.cos(a.yaw) * 2.2) / CELL);
        const rot = Math.abs(Math.sin(a.yaw)) > Math.abs(Math.cos(a.yaw)) ? 1 : 0;
        const g = groundFit("wall", ix, iz, rot);
        const base = g > -5 ? g + 0.04 : a.y;
        const botMat: BuildMat = a.id % 5 === 0 ? "metal" : a.id % 3 === 0 ? "brick" : "wood";
        if (g > -5 && tryPlace("wall", ix, iz, rot, a.id, a.team, base, false, botMat)) a.coverCd = 2.4;
      }
    }
  }

  /** Lock the mouse for looking around, with raw mouse input where the browser has it (no OS acceleration, and
   * none of the sudden jumps the adjusted input sometimes gives), falling back to a plain lock. */
  function lockPointer(el: HTMLCanvasElement) {
    try {
      const p = (el.requestPointerLock as unknown as (o?: { unadjustedMovement?: boolean }) => Promise<void> | void)?.call(el, { unadjustedMovement: true });
      if (p && typeof (p as Promise<void>).catch === "function")
        (p as Promise<void>).catch(() => {
          const q = el.requestPointerLock?.();
          if (q && typeof (q as Promise<void>).catch === "function") (q as Promise<void>).catch(() => undefined);
        });
    } catch {
      el.requestPointerLock?.();
    }
  }
  /** Camera arm: smoothed distance setting, the current (possibly pulled-in) arm length and scratch vectors. */
  let camDistSm = 0;
  let camTy = NaN;
  let camArm = -1;
  const _camLook = new THREE.Vector3();
  const _camDir = new THREE.Vector3();
  const camPush = new THREE.Vector3();
  const _camProbe = new THREE.Vector3();
  const _camEnd = new THREE.Vector3();
  /** After the camera is pulled in by a wall, how long it waits before easing back out. */
  let camHold = 0;
  let camCrouch = 0;
  function updateCamera(dt: number) {
    // spectating: frame the watched player the way they are moving (on foot, skydiving or gliding)
    const drop = spectating && !player.alive && specTarget ? (specTarget.drop ?? null) : dropState();
    let tx = player.x;
    let ty = player.y;
    let tz = player.z;
    let yaw = camYaw;
    if (!player.alive && spectating) {
      const t = spectateTarget();
      if (t) {
        tx = t.x;
        ty = t.y;
        tz = t.z;
        // follow the way they face (smoothly), the mouse still tilts the view up and down
        let d = t.yaw - specYaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        specYaw += d * Math.min(1, dt * 6);
        yaw = specYaw;
        camTy = ty;
      }
    }
    const gk = adsKey();
    const scopeGun = scopedGun();
    const adsDist = ADS_DIST[gk] ?? 2.6;
    // a close over-the-shoulder camera like 1v1.LOL's
    // framed like 1v1.LOL: about 1.5 m behind at head height, a little over the right shoulder, so you see
    // the character from the knees up
    const CAM_DIST = 1.5;
    const dist = drop === "bus" ? 44 : drop ? 6.5 : driving ? 7.2 : emote ? 3.4 : CAM_DIST + (adsDist - CAM_DIST) * adsT;
    const cp = Math.cos(camPitch);
    const sp = Math.sin(camPitch);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    // over the right shoulder; aiming in pulls the camera closer and further over the shoulder
    const side = 0.6 + adsT * (scopeGun ? -0.6 : 0.05);
    // crouching and sliding bring the camera down with you (eased, like Fortnite's slide camera)
    const crouchTo = !player.alive || drop || driving ? 0 : player.slide > 0 ? 0.55 : player.crouch ? 0.32 : 0;
    camCrouch += (crouchTo - camCrouch) * (1 - Math.exp(-12 * dt));
    const lift = 1.62 - camCrouch + adsT * (scopeGun ? -0.05 : 0);
    // on foot the camera is fixed to your aim like Fortnite's (no lag swinging it round when you turn fast);
    // only distance changes (emotes, aiming in) ease in and out
    const onFoot = !drop && !driving;
    // height follows with a very short ease so stepping up stairs and kerbs doesn't jolt the view
    // (falling, the camera stays locked to you: easing would let it trail further and further behind and then
    // snap back, which looks like the character jumping about on the screen)
    // (the ease gets quicker the faster you fall instead of switching off, so running down stairs or a hill
    // - where you're on and off the ground every few frames - doesn't flick the camera between the two)
    const fallRate = player.alive ? Math.max(0, -player.vy) * 9 : 0;
    if (onFoot && Number.isFinite(camTy) && Math.abs(ty - camTy) < 3) camTy += (ty - camTy) * (1 - Math.exp(-(22 + fallRate) * dt));
    else camTy = ty;
    ty = camTy;
    camDistSm = onFoot && camDistSm > 0 ? camDistSm + (dist - camDistSm) * (1 - Math.exp(-8 * dt)) : dist;
    const armDist = onFoot ? camDistSm : dist;
    const desired = _v2.set(tx - fx * armDist * cp + Math.cos(yaw) * side, ty + lift - sp * armDist * 0.7, tz - fz * armDist * cp - Math.sin(yaw) * side);
    // pitch > 0 looks up: camera drops and the look target rises.
    // looking level when the pitch is level (the crosshair sits at head height, like 1v1.LOL)
    const look = _v3.set(tx + fx * 2.4 * cp, ty + lift + sp * 2.4, tz + fz * 2.4 * cp);
    if (emote && !drop && !driving) {
      // emoting: the camera swings round in front, centred on the whole character at chest height (like the
      // lobby and Fortnite's emote camera), instead of looking over the shoulder past it
      const ep = Math.max(-0.5, Math.min(0.45, camPitch));
      const ce = Math.cos(ep);
      desired.set(tx - fx * armDist * ce, ty + 1.05 - Math.sin(ep) * armDist, tz - fz * armDist * ce);
      look.set(tx, ty + 0.95, tz);
    } else if (drop === "fall" || drop === "glide") {
      // skydiving like 1v1.LOL: the camera hangs above and behind you looking steeply down at the ground,
      // with you in the lower middle of the screen; moving the mouse up or down tilts it a little
      const eff = drop === "fall" ? Math.max(-1.32, Math.min(-0.5, -0.98 + camPitch * 0.45)) : Math.max(-1.15, Math.min(-0.3, -0.72 + camPitch * 0.45));
      const ce = Math.cos(eff);
      const se = Math.sin(eff);
      const d = drop === "fall" ? 5.2 : 6;
      const up = drop === "fall" ? 1.9 : 1.6;
      const py = ty + 0.9;
      // view direction (down and forward) and the camera's up (perpendicular to it, toward the sky)
      const vx = fx * ce;
      const vy = se;
      const vz = fz * ce;
      const ux = -fx * se;
      const uy = ce;
      const uz = -fz * se;
      desired.set(tx - vx * d + ux * up, py - vy * d + uy * up, tz - vz * d + uz * up);
      look.set(desired.x + vx * 10, desired.y + vy * 10, desired.z + vz * 10);
    }
    // the view direction comes from the unblocked camera spot, so a camera pulled in by a wall still aims
    // exactly where it did (the crosshair never jumps when something gets between you and the camera)
    _camLook.copy(look).sub(desired).normalize();
    if (dirty && collisionSignature() !== collSig) rebuild();
    const head = _v1.set(tx, ty + 1.5, tz);
    const delta = desired.clone().sub(head);
    const len = delta.length();
    /** Set when a build or wall sits between the player and the camera, pulling the camera in. */
    let pulled = false;
    if (len > 0.2) {
      delta.multiplyScalar(1 / len);
      // three rays (the middle and a little to each side, like a thick probe): one thin ray slipped past the
      // edge of a wall on one frame and hit it the next, so the camera kept jumping in and out
      const meshes = buildMeshes.filter((m) => m.count > 0 && m.visible);
      const rx = Math.cos(yaw) * 0.18;
      const rz = -Math.sin(yaw) * 0.18;
      let near = len;
      for (const off of [0, 1, -1]) {
        _camProbe.copy(head);
        _camProbe.x += rx * off;
        _camProbe.z += rz * off;
        _camEnd.copy(desired);
        _camEnd.x += rx * off;
        _camEnd.z += rz * off;
        _camEnd.sub(_camProbe);
        const l = _camEnd.length();
        if (l < 0.2) continue;
        _camEnd.multiplyScalar(1 / l);
        if (meshes.length) {
          raycaster.set(_camProbe, _camEnd);
          raycaster.far = l;
          const block = raycaster.intersectObjects(meshes, false)[0];
          if (block) near = Math.min(near, block.distance);
        }
        if (island) {
          const sh = rayStatic(_camProbe.x, _camProbe.y, _camProbe.z, _camEnd.x, _camEnd.y, _camEnd.z, l, true);
          if (sh) near = Math.min(near, sh.t);
        }
      }
      if (near < len - 0.25) {
        // (close to the head is fine: held at 0.7 m it stood on the far side of a wall right beside you)
        desired.copy(head).addScaledVector(delta, Math.max(0.25, near - 0.3));
        pulled = true;
      }
    }
    // keep the camera out of other players' bodies, gently: never while skydiving (the whole lobby falls around
    // you there, and pushing the camera off each of them shook the view), and eased so someone walking past
    // doesn't jolt it
    let pxr = 0;
    let pyr = 0;
    let pzr = 0;
    if (!drop && !driving)
      for (const a of actors) {
        if (!a.alive || a.drop) continue;
        const ax = desired.x - a.x;
        const ay = desired.y - (a.y + 1);
        const az = desired.z - a.z;
        const d = Math.hypot(ax, ay, az);
        if (d < 1.5 && d > 0.001) {
          const push = (1.5 - d) / d;
          pxr += ax * push;
          pyr += ay * push;
          pzr += az * push;
        }
      }
    const pk = 1 - Math.exp(-6 * dt);
    camPush.x += (pxr - camPush.x) * pk;
    camPush.y += (pyr - camPush.y) * pk;
    camPush.z += (pzr - camPush.z) * pk;
    desired.add(camPush);
    // Box Fight hall: the camera stays inside the walls and under the roof (never shows the outside)
    if (boxFight && !debugCam) {
      const lim = fightHalf - 0.4;
      let t = 1;
      const dx = desired.x - head.x;
      const dy = desired.y - head.y;
      const dz = desired.z - head.z;
      if (Math.abs(desired.x) > lim && Math.abs(dx) > 1e-4) t = Math.min(t, (Math.sign(dx) * lim - head.x) / dx);
      if (Math.abs(desired.z) > lim && Math.abs(dz) > 1e-4) t = Math.min(t, (Math.sign(dz) * lim - head.z) / dz);
      const camTop = Math.max(head.y + 0.1, hallCeil(desired.x) + 0.35);
      if (desired.y > camTop && dy > 1e-4) t = Math.min(t, (camTop - head.y) / dy);
      if (t < 1) desired.set(head.x + dx * Math.max(0, t), head.y + dy * Math.max(0, t), head.z + dz * Math.max(0, t));
    }
    const lerp = scoped() ? 1 : 1 - Math.exp(-(10 + adsT * 14) * dt);
    if (onFoot) {
      // spring arm: snap in front of a wall straight away (a wall built behind you, boxing up), ease back out
      const want = desired.distanceTo(head);
      if (camArm < 0) camArm = want;
      if (want < camArm - 0.02) {
        camArm = want;
        camHold = 0.18;
      } else if (camHold > 0) camHold -= dt;
      else camArm += (want - camArm) * (1 - Math.exp(-6 * dt));
      _camDir.copy(desired).sub(head);
      const full = _camDir.length();
      if (full > 1e-4) camera.position.copy(head).addScaledVector(_camDir, Math.min(camArm, full) / full);
      else camera.position.copy(desired);
    } else {
      camArm = -1;
      camera.position.lerp(desired, lerp);
    }
    if (scoped()) {
      // a little scope sway: more while moving or in the air
      const t = performance.now() / 1000;
      const sway = (Math.hypot(player.vx, player.vz) > 1 || !player.grounded ? 3.2 : 1) * 0.0022;
      const sy = Math.sin(t * 1.3) * sway;
      const spt = Math.sin(t * 1.9 + 1) * sway * 0.8;
      const yy = yaw + sy;
      const pp = camPitch + spt;
      camera.lookAt(_v1.copy(camera.position).add(_v2.set(-Math.sin(yy) * Math.cos(pp), Math.sin(pp), -Math.cos(yy) * Math.cos(pp))));
    }
    else if (onFoot) camera.lookAt(_v1.copy(camera.position).add(_camLook));
    else camera.lookAt(look);
    if (shake > 0.001) {
      if (opts.getSettings().cameraShake !== false) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
      }
      shake *= Math.exp(-8 * dt);
    }
    // (the Field of view setting widens the normal view; aiming in still zooms to each gun's own view)
    const baseFov = Math.max(60, Math.min(110, opts.getSettings().fov ?? 80));
    const targetFov = baseFov + ((ADS_FOV[gk] ?? 52) - baseFov) * (scopeGun ? Math.max(0, (adsT - 0.6) / 0.4) : adsT);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 16);
    camera.updateProjectionMatrix();
  }

  /**
   * Keeps feet out of builds: on stairs, cones or a slope the body stands at the height under its middle, so
   * the uphill foot sank into the build. After the pose is set, each foot is checked against the surface under
   * it and the whole body is lifted just enough that neither foot is inside anything (smoothed, so it doesn't
   * jitter). The sole height under the ankle bone is learned per character on flat ground.
   */
  const footState = new WeakMap<object, { lift: number; sole: number }>();
  const _footP = new THREE.Vector3();
  function liftFeet(rig: Rig, x: number, y: number, z: number, grounded: boolean, dt: number) {
    let st = footState.get(rig);
    if (!st) {
      st = { lift: 0, sole: 0.09 };
      footState.set(rig, st);
    }
    let want = 0;
    const b = rig.bones;
    if (grounded && b.footL && b.footR) {
      rig.group.updateMatrixWorld(true);
      let pen = 0;
      let flat = true;
      let low = Infinity;
      for (const f of [b.footL, b.footR]) {
        f.getWorldPosition(_footP);
        const g = surfaceAt(_footP.x, _footP.z, y);
        if (Math.abs(g - y) > 0.03) flat = false;
        low = Math.min(low, _footP.y - y);
        pen = Math.max(pen, g - (_footP.y - st.sole));
      }
      // learn how high the ankle bone sits over the sole (lowest planted foot on flat ground)
      if (flat && low < 0.3) st.sole += (Math.max(0, low) - st.sole) * (low < st.sole ? 0.5 : 0.02);
      want = Math.min(0.6, Math.max(0, pen));
    }
    // up straight away (a foot never shows inside a step), back down smoothly
    st.lift = want > st.lift ? want : st.lift + (want - st.lift) * (1 - Math.exp(-18 * dt));
    if (st.lift > 0.002) rig.group.position.y += st.lift;
    void x;
    void z;
  }

  function syncVisuals(dt: number, time: number) {
    updatePuffs(dt);
    updateStickers(dt);
    playerRig.group.rotation.order = "YXZ";
    if (drop === "fall" || drop === "glide") {
      // turn about the hips, not the feet, so the body tips forward in place
      const pitch = drop === "fall" ? skyPitch : Math.min(0.25, skyPitch);
      _skyE.set(pitch, player.yaw + Math.PI, skyRoll, "YXZ");
      playerRig.group.rotation.copy(_skyE);
      _skyQ.setFromEuler(_skyE);
      _skyV.set(0, 1, 0).applyQuaternion(_skyQ);
      playerRig.group.position.set(player.x - _skyV.x, player.y + 1 - _skyV.y, player.z - _skyV.z);
    } else {
      playerRig.group.rotation.set(0, player.yaw + Math.PI, 0);
      playerRig.group.position.set(player.x, player.y, player.z);
    }
    playerRig.group.visible = player.alive && drop !== "bus" && !stageHidePlayer;
    playerGlider.update(dt, time, { active: player.alive && drop === "glide", x: player.x, y: player.y, z: player.z, yaw: player.yaw, speed: Math.hypot(player.vx, player.vz) });
    // (backed right up against a wall the camera sits almost in your head: hide yourself then, like Fortnite,
    // instead of filling the screen with the inside of your character)
    playerRig.group.visible = playerRig.group.visible && !driving && !scoped() && !(camArm >= 0 && camArm < 0.55 && !emote);
    const speed = Math.hypot(player.vx, player.vz);
    animateRig(playerRig, time, {
      glide: drop === "glide" && playerGlider.open > 0.15,
      sky: drop === "fall" ? skyDive : undefined,
      speed,
      swing: swing > 0 && slot === 0,
      shoot: muzzle > 0,
      // a moment off the ground (a bump, the edge of a step) is not a jump
      air: (!player.grounded && (airT > 0.08 || player.vy > 1)) || !!drop,
      vy: player.vy,
      crouch: player.crouch,
      knocked: player.knocked,
      slide: player.slide > 0,
      sprint: sprinting,
      hit: hurtT > 0.08,
      yaw: player.yaw,
      vx: player.vx,
      vz: player.vz,
      emote: emote && player.alive ? { id: emote.id, t: emote.t } : undefined,
    });
    if (drop !== "fall" && drop !== "glide" && !driving) liftFeet(playerRig, player.x, player.y, player.z, player.grounded, dt);
    syncWeapon(playerRig, weaponKind(), pick.primary, (island || duel) && slot >= 1 && slot <= 4 ? invRarity[slot]! : 0, weaponKind() === "heal" ? (consCurrent() ?? "bandage") : pick.id);
    // skydiving and gliding: hands are free (on the glider), the pickaxe is stowed
    playerRig.weapon.visible = !driving && drop !== "glide" && drop !== "fall" && !emote && !holstered();
    playerRig.fx.swing = swing > 0 ? 1 - swing / SWING : -1;
    animateWeapon(playerRig, dt, reloadT > 0 ? 1 - reloadT / reloadDur : -1);
    updateTrails(dt);
    for (const a of actors) {
      if (!a.alive && a.respawn > 90) {
        a.rig.group.visible = false;
        continue;
      }
      if (island && a.drop === "bus") {
        a.rig.group.visible = false;
        a.label.visible = false;
        continue;
      }
      if (a.glider) {
        const near = Math.hypot(a.x - player.x, a.z - player.z) < 260;
        a.glider.update(dt, time, { active: a.alive && a.drop === "glide" && near, x: a.x, y: a.y, z: a.z, yaw: a.yaw, speed: Math.hypot(a.vx, a.vz) });
      }
      // players out in the fog aren't drawn or animated at all (skinning and arm poses cost the most here)
      const camD = Math.hypot(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z);
      if (island && camD > fogFarNow() + 15) {
        a.rig.group.visible = false;
        a.label.visible = false;
        continue;
      }
      a.rig.group.visible = true;
      a.rig.group.position.set(a.x, a.y, a.z);
      a.rig.group.rotation.order = "YXZ";
      if (a.alive && a.drop === "fall") {
        _skyE.set(1.05, a.yaw + Math.PI, 0, "YXZ");
        a.rig.group.rotation.copy(_skyE);
        _skyQ.setFromEuler(_skyE);
        _skyV.set(0, 1, 0).applyQuaternion(_skyQ);
        a.rig.group.position.set(a.x - _skyV.x, a.y + 1 - _skyV.y, a.z - _skyV.z);
      } else if (a.alive) a.rig.group.rotation.set(0, a.yaw + Math.PI, 0);
      animateRig(a.rig, time + a.id, {
        glide: a.alive && a.drop === "glide" && !!a.glider && a.glider.open > 0.15,
        sky: a.alive && a.drop === "fall" ? 0.3 : undefined,
        speed: a.alive ? Math.hypot(a.vx, a.vz) : 0,
        air: a.alive && ((!a.grounded && Math.abs(a.vy) > 1.5) || !!a.drop),
        vy: a.vy,
        far: Math.hypot(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z) > 35,
        hit: a.flash > 0.05,
        emote: a.alive && a.emote ? a.emote : undefined,
        shoot: a.alive && !a.target && !a.knocked && a.shootCd > 0.22 && a.shootCd < 0.55,
        knocked: a.alive && !!a.knocked,
        yaw: a.yaw,
        vx: a.vx,
        vz: a.vz,
      });
      if (a.alive && !a.drop && !a.knocked && camD < 40) liftFeet(a.rig, a.x, a.y, a.z, a.grounded || !!a.net, dt);
      const botKind = island || duel || a.net ? (a.gun ? (["pick", "ar", "shotgun", "smg", "sniper"] as const)[a.gun]! : "pick") : a.target ? "pick" : a.id % 2 ? "shotgun" : "ar";
      syncWeapon(a.rig, botKind, undefined, island || duel ? (a.rarity ?? 0) : 0);
      a.rig.fx.swing = a.swingT && a.swingT > 0 ? 1 - a.swingT / SWING : -1;
      animateWeapon(a.rig, dt);
      const airborne = a.drop === "glide" || a.drop === "fall";
      a.rig.weapon.visible = !airborne && !a.knocked;
      if (a.alive && a.drop === "glide" && a.glider && a.glider.open > 0.15) {
        a.glider.gripWorld(_gripA, _gripB);
        a.glider.hang = Math.max(-1.5, Math.min(0.6, a.glider.hang + gliderReachOffset(a.rig, _gripA, _gripB) * 0.5));
        holdGlider(a.rig, _gripA, _gripB);
      } else if (a.alive && !airborne && !a.knocked) holdWeapon(a.rig, botKind, _gunDir.set(-Math.sin(a.yaw), 0.04, -Math.cos(a.yaw)));
      a.label.position.set(a.x, a.y + (a.knocked ? 1.4 : 2.15), a.z);
      // your teammate's name is always shown (through walls) so you can find each other
      const mate = teamPlay && a.team === player.team && !a.target;
      a.label.visible = a.alive && a !== (spectating ? specTarget : null) && (!island || mate || Math.hypot(a.x - player.x, a.z - player.z) < 26);
      if (mate && island) a.label.material.depthTest = false;
    }
    for (const d of drops) {
      d.life -= dt;
      d.mesh.rotation.y += dt * 2;
      d.mesh.position.y = d.y + Math.sin(time * 3) * 0.1;
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]!;
      if (player.alive && Math.hypot(d.x - player.x, d.z - player.z) < 1.6 && Math.abs(d.y - player.y) < 2) {
        if (d.kind === "shield") player.shield = Math.min(100, player.shield + 50);
        else {
          gain("wood", 30);
          gain("brick", 20);
          gain("metal", 12);
        }
        audio.play("pickup");
        scene.remove(d.mesh);
        drops.splice(i, 1);
      } else if (d.life <= 0) {
        scene.remove(d.mesh);
        drops.splice(i, 1);
      }
    }
    for (const t of tracers) {
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) t.mesh.visible = false;
        else t.mesh.position.lerpVectors(t.a, t.b, 1 - t.life / t.dur);
      }
    }
    for (let i = decals.length - 1; i >= 0; i--) {
      const d = decals[i]!;
      d.life -= dt;
      if (d.life <= 0) {
        scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        decals.splice(i, 1);
      }
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]!;
      f.life -= dt;
      f.y += dt * 0.8;
      if (f.life <= 0) floaters.splice(i, 1);
    }
    for (const f of feed) f.life -= dt;
    while (feed.length && feed[feed.length - 1]!.life <= 0) feed.pop();
    for (const p of pieces) {
      if (p.age < 0.1) {
        p.age += dt;
        dirty = true;
      }
      if (p.hitT > 0) {
        p.hitT = Math.max(0, p.hitT - dt);
        dirty = true;
      }
      if (p.buildT > 0) {
        // Fortnite builds start at 10% HP and climb to full while the frame fills in
        p.buildT = Math.max(0, p.buildT - dt);
        p.hp = Math.min(p.max, p.hp + ((p.max * 0.9) / p.buildDur) * dt);
        if (p.buildT === 0) {
          p.hp = Math.max(p.hp, 1);
          if (p.owner === 0) audio.play("built");
        }
        // builds look finished straight away, so the filling health needs no redraw
      }
    }
    if (pieces.some((p) => p.hp <= 0 || p.mask === 0)) {
      // remove broken pieces first, then drop anything they were holding up
      const removed: { kind: BuildKind; ix: number; iz: number; rot: number; base: number }[] = [];
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i]!;
        if (p.hp <= 0 || p.mask === 0) {
          removed.push({ kind: p.kind, ix: p.ix, iz: p.iz, rot: p.rot, base: p.base });
          if (p.hp <= 0) {
            pieceCenter(p, _v3);
            spawnChunks(p.mat, _v3.x, _v3.y, _v3.z, p.kind === "floor" ? 10 : 14, 3.2, true);
          }
          pieces.splice(i, 1);
          piecesVer++;
          dirty = true;
          if (editPiece === i) leaveEdit();
          else if (editPiece > i) editPiece--;
        }
      }
      if (collapseUnsupported(removed) > 0) audio.play("break");
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]!;
      if (p.hp <= 0 || p.mask === 0) {
        if (p.hp <= 0) {
          pieceCenter(p, _v3);
          spawnChunks(p.mat, _v3.x, _v3.y, _v3.z, p.kind === "floor" ? 10 : 14, 3.2, true);
        }
        pieces.splice(i, 1);
        piecesVer++;
        dirty = true;
        if (editPiece === i) leaveEdit();
        else if (editPiece > i) editPiece--;
      }
    }
    maybeRebuild(dt);
    updateChunks(dt);
  }

  function assist(dt: number) {
    const st = opts.getSettings();
    if (!st.aimAssist) return;
    const usingPad = Math.abs(opts.pad.moveX) + Math.abs(opts.pad.moveY) > 0.2 || opts.pad.fire;
    if (!usingPad && !opts.pad.aim) return;
    let best = 0.18;
    let dyaw = 0;
    for (const a of actors) {
      if (!a.alive || a.drop) continue;
      if (mode.teams && a.team === player.team) continue;
      const dx = a.x - player.x;
      const dz = a.z - player.z;
      const desired = Math.atan2(-dx, -dz);
      const d = angDelta(camYaw, desired);
      if (Math.abs(d) < best) {
        best = Math.abs(d);
        dyaw = d;
      }
    }
    if (best < 0.18) camYaw += dyaw * Math.min(1, dt * 4);
  }

  function sampleHud(): HudState {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const proj = floaters
      .map((f) => {
        _v1.set(f.x, f.y, f.z).project(camera);
        if (_v1.z > 1) return null;
        return { x: (_v1.x * 0.5 + 0.5) * w, y: (-_v1.y * 0.5 + 0.5) * h, text: f.text, crit: f.crit, life: f.life };
      })
      .filter((v): v is Floater => !!v);
    const gun = currentGun();
    const bounds = island ? island.mapHalf : fightHalf + 6;
    const counted = actors.filter((a) => !a.target);
    const alive = (player.alive ? 1 : 0) + counted.filter((a) => a.alive).length;
    let buildInfo: HudState["buildInfo"] = null;
    camera.getWorldDirection(_v1);
    const origin = camera.position.clone();
    const hit = queryShot(origin.x, origin.y, origin.z, _v1.x, _v1.y, _v1.z, 20, 0);
    if (hit?.kind === "build") {
      const p = pieces[hit.index];
      if (p) buildInfo = { hp: Math.max(0, Math.ceil(p.hp)), max: p.max, building: p.buildT > 0, mat: p.mat };
    }
    const st = opts.getSettings();
    return {
      hp: Math.max(0, player.hp),
      shield: player.shield,
      wood: infinite ? 999 : mats.wood,
      infiniteWood: infinite || preT > 0,
      mat: curMat,
      mats: { ...mats },
      slot,
      build: buildKind,
      rot: userRot,
      mag: gun ? mag[gun.mag] : 0,
      reserve: gun ? reserve[gun.mag] : 0,
      reloading: reloadT > 0,
      weapon: (island || duel) && !buildKind ? (slot > 0 && slot < 5 ? gunName({ slot, r: invRarity[slot]! }) : isConsSlot(slot) ? medsName() : SLOT_NAMES[slot]!) : buildKind ? `${{ wall: "Wall", floor: "Floor", ramp: "Stairs", pyramid: "Cone" }[buildKind]} · ${curMat[0]!.toUpperCase()}${curMat.slice(1)}` : isConsSlot(slot) ? medsName() : ["Pickaxe", "Rifle", "Shotgun", "SMG", "Sniper", "Heals", "Shields"][slot] ?? "",
      elims,
      alive,
      total: counted.length + 1,
      inStorm: mode.storm && !drop && preT <= 0 && Math.hypot(player.x - stormX, player.z - stormZ) > stormR,
      stormDps: island ? stormDps() : (stormPhases[Math.min(phaseI, Math.max(0, stormPhases.length - 1))]?.dps ?? 0),
      stormEta: island
        ? brStage === "pre"
          ? Math.max(0, bus.dur - bus.t) + BR_PHASES[0]!.wait + preT
          : brStage === "done"
            ? -1
            : Math.max(0, brT)
        : mode.storm
          ? Math.max(0, phaseT)
          : -1,
      hit: hitT,
      head: hitHead,
      hurt: hurtT,
      gap: (6 + bloom * 16) * (1 - adsT * 0.55),
      ads: Math.round(adsT * 100) / 100,
      scope: scoped() ? (weaponKind() === "sniper" ? "sniper" : "ar") : null,
      prompt: doorPrompt,
      banner,
      pad: padUsed ? padKind : null,
      emoting: !!emote,
      squad: squads
        ? {
            mates: actors.filter((a) => a.team === player.team && !a.target).map((a) => ({ name: a.name, hp: Math.max(0, Math.round(a.hp)), shield: Math.round(a.shield), knocked: !!a.knocked, knockHp: Math.max(0, Math.round(a.knockHp ?? 0)), alive: a.alive })),
            knocked: player.alive && player.knocked,
            knockHp: Math.max(0, Math.round(player.knockHp)),
            revive: player.knocked && player.reviveT > 0 ? Math.min(1, player.reviveT / REVIVE_TIME) : reviving ? Math.min(1, (reviving.reviveT ?? 0) / REVIVE_TIME) : 0,
            reviveText: player.knocked && player.reviveT > 0 ? `${player.reviveBy} is reviving you` : reviving ? `Reviving ${reviving.name}` : "",
            prompt: revivePrompt,
          }
        : null,
      edit: editPiece >= 0,
      fps: Math.round(fpsSmoothed),
      phase: ended ? "end" : duel && duel.freeze > 0 && duel.over <= 0 ? "countdown" : "live",
      countdown: duel ? Math.max(1, Math.ceil(duel.freeze)) : 0,
      barrier: barrierUp() ? Math.ceil(duel!.barrier) : 0,
      duel: duel ? { you: duel.you, them: duel.them, round: duel.round, limit: mode.scoreLimit } : null,
      pregame: preT > 0 ? { t: preT } : null,
      spectate: spectating && specTarget ? { name: specTarget.name, hp: Math.max(0, Math.round(specTarget.hp)), shield: Math.round(specTarget.shield), mate: teamPlay && specTarget.team === player.team } : null,
      inv: {
        owned: [...invOwned],
        rarity: [...invRarity],
        colors: RARITY_COLORS,
        ammo: [null, mag.ar, mag.shotgun, mag.smg, mag.sniper, consCurrent(5) ? consCount(consCurrent(5)!) : 0, consCurrent(6) ? consCount(consCurrent(6)!) : 0],
      },
      bag: { open: bagOpen, order: [...hotOrder], reserve: { ...reserve }, bandages: heals, medkits, minis, bigPots },
      hurtDirs: hurtDirs.map((d) => {
        const dx = d.x - player.x;
        const dz = d.z - player.z;
        const fw = dx * -Math.sin(camYaw) + dz * -Math.cos(camYaw);
        const rt = dx * Math.cos(camYaw) + dz * -Math.sin(camYaw);
        return { ang: Math.atan2(rt, fw), a: Math.min(1, d.life * 1.6) };
      }),
      elimPop: elimPop ? { name: elimPop.name, t: elimPop.life } : null,
      heading: ((((-camYaw * 180) / Math.PI) % 360) + 360) % 360,
      scoreBlue,
      scoreRed,
      teams: mode.teams && mode.scoreLimit > 0,
      healing: healT > 0 ? Math.min(1, healT / healDur) : 0,
      heals: consCurrent() ? consCount(consCurrent()!) : 0,
      cons: consCurrent(5),
      cons6: consCurrent(6),
      floaters: proj,
      feed: feed.map((f) => f.text),
      aimScore,
      aimStreak,
      pointerLocked,
      minimap: {
        px: player.x,
        pz: player.z,
        yaw: camYaw,
        bounds,
        storm: mode.storm ? { x: stormX, z: stormZ, r: stormR } : null,
        practice: freeBuild,
        split: boxFight ? "x" : "z",
        homeSign: duelSide,
        dots: island ? actors.filter((a) => a.alive && teamPlay && a.team === player.team && !a.target).map((a) => ({ x: a.x, z: a.z, team: 1 })) : actors.filter((a) => a.alive).map((a) => ({ x: a.x, z: a.z, team: a.target ? 3 : mode.teams ? a.team : 2 })),
        next: island && brStage !== "done" ? { x: toX, z: toZ, r: toR } : null,
        bg: island ? island.minimap : null,
        isle: preT > 0 ? { x: SPAWN_ISLE.x, z: SPAWN_ISLE.z, r: SPAWN_BEACH_R } : null,
      },
      vehicle: driving ? { speed: Math.round(Math.abs(driving.speed) * 3.6), hp: Math.max(0, Math.round(driving.hp)), max: driving.maxHp } : null,
      royale: island
        ? {
            stage: drop ?? "ground",
            canJump: drop === "bus" && bus.t > BUS_WAIT,
            jumpIn: drop === "bus" ? Math.max(0, BUS_WAIT - bus.t) : 0,
            thank: drop === "bus" && !thankedDriver,
            busLeft: Math.max(0, bus.dur * 0.9 - bus.t),
            bus: drop === "bus" || bigMap ? { x0: bus.x0, z0: bus.z0, x1: bus.x1, z1: bus.z1, x: busXZ()[0], z: busXZ()[1] } : null,
            prompt: lootPrompt,
            owned: [...invOwned],
            rarity: [...invRarity],
            rarityColors: RARITY_COLORS,
            bigMap: bigMap || drop === "bus",
            stormStage: brStage,
          }
        : null,
      buildInfo,
      paused,
    };
  }

  /** One fixed slice of game simulation (input, AI, storm, combat). Rendering lives in frame(). */
  /* ---------- controller ---------- */
  let padId = "";
  let padKind: PadKind = "generic";
  /** The controller was the last thing used (prompts show its buttons). */
  let padUsed = false;
  let padPrev: boolean[] = [];
  let padPiece: BuildKind = "wall";
  let padEmote = 0;
  const PAD_PIECES: [keyof Settings["padBinds"], BuildKind][] = [
    ["buildWall", "wall"],
    ["buildFloor", "floor"],
    ["buildStairs", "ramp"],
    ["buildCone", "pyramid"],
  ];
  function pollGamepad(dt: number, st: Settings) {
    if (paused) return;
    const gp = activePad();
    if (!gp) {
      if (padId) {
        padId = "";
        padUsed = false;
        Object.assign(opts.pad, { moveX: 0, moveY: 0, jump: false, fire: false, aim: false, crouch: false, edit: false, reload: false, material: false, interact: false, sprint: false, slide: false });
        say("Controller disconnected");
      }
      return;
    }
    if (gp.id !== padId) {
      padId = gp.id;
      padKind = padKindOf(gp.id);
      padPrev = [];
      say(`${padName(padKind)} connected`);
    }
    const pb = st.padBinds;
    const down = (a: keyof Settings["padBinds"]) => padButtonDown(gp, pb[a]);
    const pressed = (a: keyof Settings["padBinds"]) => down(a) && !padPrev[pb[a]];
    const dz = Math.max(0.05, Math.min(0.45, st.deadzone / 100));
    const [lx, ly] = stick(gp.axes[0] ?? 0, gp.axes[1] ?? 0, dz);
    const [rx, ry] = stick(gp.axes[2] ?? 0, gp.axes[3] ?? 0, dz, 1.7);
    let any = Math.abs(lx) + Math.abs(ly) + Math.abs(rx) + Math.abs(ry) > 0;
    for (let i = 0; i < gp.buttons.length; i++) if (padButtonDown(gp, i)) any = true;
    if (any) padUsed = true;
    opts.pad.moveX = lx;
    opts.pad.moveY = -ly;
    // the right stick turns at up to about 150 degrees a second at the default look speed (slower aimed in)
    const look = 360 * dt * (adsT > 0.5 ? 0.55 : 1);
    opts.pad.lookX += rx * look;
    opts.pad.lookY += ry * look;
    opts.pad.jump = down("jump");
    opts.pad.crouch = down("crouch");
    opts.pad.slide = down("slide");
    opts.pad.sprint = down("sprint");
    opts.pad.reload = down("reload");
    opts.pad.interact = down("interact");
    opts.pad.edit = down("edit");
    opts.pad.material = down("material");
    if (pressed("pause")) {
      paused = true;
      opts.onPause();
    }
    if (pressed("inventory")) setBag(!bagOpen);
    if (pressed("emote") && drop === "bus") thankDriver();
    else if (pressed("emote")) {
      const mine = opts.ownedEmotes?.() ?? [];
      if (mine.length) playEmote(mine[padEmote++ % mine.length]!);
    }
    if (pressed("resetEdit")) {
      if (editPiece >= 0) {
        const p = pieces[editPiece];
        leaveEdit();
        if (p) restoreFull(p);
      } else resetAimedEdit();
    }
    if (pressed("build")) {
      // build mode on and off (Fortnite's Builder Pro): it comes back with the last piece you used
      if (buildKind || editPiece >= 0) {
        finishEdit();
        buildKind = null;
      } else if (!drop && !driving) buildKind = st.resetBuildChoice ? "wall" : padPiece;
    }
    if (buildKind && editPiece < 0) {
      // in build mode the triggers and bumpers each pick their piece and place it (hold to keep placing)
      let held = false;
      for (const [a, kind] of PAD_PIECES) {
        if (pressed(a)) {
          buildKind = kind;
          padPiece = kind;
        }
        if (down(a) && buildKind === kind) held = true;
      }
      const pieceBtn = PAD_PIECES.some(([a]) => pb[a] === pb.fire);
      opts.pad.fire = held || (!pieceBtn && down("fire"));
      opts.pad.aim = false;
    } else {
      opts.pad.fire = down("fire");
      opts.pad.aim = editPiece < 0 && down("aim");
      if (editPiece < 0 && !drop && !driving && (pressed("nextSlot") || pressed("prevSlot"))) {
        const dir = pressed("nextSlot") ? 1 : -1;
        let pos = Math.max(0, hotOrder.indexOf(slot));
        for (let i = 0; i < hotOrder.length; i++) {
          pos = (pos + dir + hotOrder.length) % hotOrder.length;
          if (slotUsable(hotOrder[pos]!)) break;
        }
        slot = hotOrder[pos]!;
      }
    }
    padPrev = gp.buttons.map((_, i) => padButtonDown(gp, i));
  }

  function simulate(dt: number, st: Settings) {
    if (!island) {
      // (1v1 / Free Build: the shields slot only has something in it while you carry shields)
      invOwned[6] = minis > 0 || bigPots > 0;
      if (slot === 6 && !invOwned[6]) slot = 5;
    }
    pollGamepad(dt, st);
    // spectating: your (invisible) spot follows whoever you watch, so the world around them is drawn and heard
    if (spectating && !player.alive) {
      const t = spectateTarget();
      if (t) {
        player.x = t.x;
        player.y = t.y;
        player.z = t.z;
      }
    }
    netTick(dt);
    matchT += dt;
    lootClock += dt;
    updateDuel(dt);
    hallTick?.(dt);
    updateBarrier(dt);
    updateResetButtons(dt);
    snowfall?.update(dt, camera.position.x, camera.position.y, camera.position.z);
    const atDoor = updateBuildDoors();
    if (island) {
      if (preT > 0) {
        preT -= dt;
        // online, the host's browser sends everyone off together
        if (preT <= 0) {
          if (isHost) launchBus();
          else preT = 0.01;
        }
      } else bus.t += dt;
      invOwned[5] = heals > 0 || medkits > 0;
      invOwned[6] = minis > 0 || bigPots > 0;
      if (!invOwned[slot]) slot = 0;
      if (atDoor) {
        lootPrompt = doorPrompt;
        useWas = isDown(opts.getSettings().binds.interact) || !!opts.pad.interact;
      } else updateLootPlayer();
    }
    if (driving && !player.alive) exitVehicle();
    const wantAds = adsWanted();
    adsT = wantAds ? Math.min(1, adsT + dt / 0.18) : Math.max(0, adsT - dt / 0.14);
    updatePlayer(dt);
    updateIdleVehicles(dt);
    // build doors swing open / shut
    for (const pc of pieces) {
      if (!pc.doors) continue;
      for (const d of pc.doors) {
        const want = d.open ? 1 : 0;
        if (d.t === want) continue;
        d.t = want > d.t ? Math.min(1, d.t + dt * 4) : Math.max(0, d.t - dt * 4);
        dirty = true;
      }
    }
    if (!driving) audio.engine(0);
    assist(dt);
    if (!botsFrozen) for (const a of actors) updateActor(a, dt);
    updateStorm(dt);
    shootCd = Math.max(0, shootCd - dt);
    swing = Math.max(0, swing - dt);
    muzzle = Math.max(0, muzzle - dt);
    bloom *= Math.exp(-2.4 * dt);
    hitT = Math.max(0, hitT - dt);
    hurtT = Math.max(0, hurtT - dt);
    for (let i = hurtDirs.length - 1; i >= 0; i--) {
      hurtDirs[i]!.life -= dt / 1.4;
      if (hurtDirs[i]!.life <= 0) hurtDirs.splice(i, 1);
    }
    if (elimPop && (elimPop.life -= dt) <= 0) elimPop = null;
    bannerT -= dt;
    if (bannerT <= 0) banner = "";
    if (reloadT > 0) {
      reloadT -= dt;
      if (reloadT <= 0) finishReload();
    }
    // building and editing own the trigger: the pickaxe / gun only fires on a fresh press after them, so
    // placing or confirming an edit never punches (or shoots) the piece you just made
    let trigger = mouse.l || clickPending || opts.pad.fire;
    clickPending = false;
    if (pressLatch) {
      if (!trigger) pressLatch = false;
      trigger = false;
      fireLatch = true;
    }
    if (buildKind || editPiece >= 0) fireLatch = trigger;
    else if (!trigger) fireLatch = false;
    tacRaise = Math.max(0, tacRaise - dt);
    const fire = trigger && !fireLatch && !buildKind && editPiece < 0 && !drop && !driving && tacRaise <= 0 && !holstered() && !player.knocked;
    if (editPiece >= 0 && trigger) {
      editDrag = true;
      editClick();
    } else if (editDrag) {
      // letting go ends the drag; with "Confirm edit on release" (Fortnite setting) it also applies the edit
      editDrag = false;
      editPaint = 0;
      if (st.editOnRelease !== false) confirmEdit(true);
    }
    const gun = currentGun();
    if (driving || (duel && (duel.freeze > 0 || duel.over > 0))) buildKind = buildKind && duel && !driving ? buildKind : null;
    const buildLocked = !!duel && (duel.freeze > 0 || duel.over > 0);
    if (buildKind && editPiece < 0 && !buildLocked && trigger) {
      // Fortnite turbo build: the click places straight away, then holding keeps placing a piece wherever
      // the preview lands on a free spot (checked every TURBO_BUILD seconds) as you move, turn or look
      const fresh = placeHold === 0 && !downPlaced;
      placeHold += dt;
      turboCd -= dt;
      if (fresh || (turboCd <= 0 && st.turboBuild !== false)) {
        placePlayerBuild(fresh);
        turboCd = TURBO_BUILD;
      }
    } else {
      placeHold = 0;
      turboCd = 0;
    }
    downPlaced = false;
    // hold to keep swinging, like Fortnite
    if (slot === 0 && fire && swing <= 0) melee();
    else if (isConsSlot(slot) && !buildKind && trigger && !fireLatch && consCurrent() !== null && consUsable(consCurrent()!)) {
      // hold to use: bandages heal 15 up to 75, a med kit heals to full (slower); a mini shield gives 25
      // (never above 50), a shield potion 50 (up to 100)
      const kind = consCurrent()!;
      healDur = kind === "bandage" ? 2.6 : kind === "medkit" ? 5 : kind === "mini" ? SHIELD_MINI_T : SHIELD_BIG_T;
      healT += dt;
      if (healT >= healDur) {
        if (kind === "bandage") {
          player.hp = Math.min(75, player.hp + 15);
          heals--;
        } else if (kind === "medkit") {
          player.hp = 100;
          medkits--;
        } else if (kind === "mini") {
          player.shield = Math.min(SHIELD_MINI_CAP, player.shield + 25);
          minis--;
        } else {
          player.shield = Math.min(100, player.shield + 50);
          bigPots--;
        }
        healT = 0;
        audio.play("pickup");
      }
    } else healT = 0;
    if (gun && fire && (gun.auto || !prevFire)) shoot();
    prevFire = fire;
    // touch / pad build buttons toggle (there is no other quick way back to the gun on a phone)
    const padBuild = (kind: BuildKind) => {
      finishEdit();
      buildKind = buildKind === kind ? null : kind;
    };
    if (opts.pad.wall && !wasPad.wall) padBuild("wall");
    if (opts.pad.floor && !wasPad.floor) padBuild("floor");
    if (opts.pad.ramp && !wasPad.ramp) padBuild("ramp");
    if (opts.pad.roof && !wasPad.roof) padBuild("pyramid");
    if (opts.pad.edit && !wasPad.edit) toggleEdit();
    if (opts.pad.material && !wasPad.material) cycleMat();
    if (opts.pad.slot !== undefined) {
      const s = hotOrder[opts.pad.slot] ?? -1;
      opts.pad.slot = undefined;
      if (isConsSlot(s) && slot === s && !buildKind) consCycle(s);
      if (s >= 0 && s <= 6 && slotUsable(s)) {
        finishEdit();
        slot = s;
        buildKind = null;
      }
    }
    wasPad.material = !!opts.pad.material;
    wasPad.wall = opts.pad.wall;
    wasPad.floor = opts.pad.floor;
    wasPad.ramp = opts.pad.ramp;
    wasPad.roof = opts.pad.roof;
    wasPad.edit = opts.pad.edit;
    if (isDown("Tab") || isDown(st.binds.reload) || opts.pad.reload) {
      if (!prevReload) startReload();
      prevReload = true;
    } else prevReload = false;
    updateKnocks(dt);
    if (island) updatePlayerRevive(dt);
    checkRound();
  }

  /** Video capture (tests): the real-time loop stands still and filmStep() moves the game on one frame at a time. */
  let filmMode = false;
  let filmClock = 0;
  let filmSkipDraw = false;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (filmMode) return;
    frameBody(now);
  }
  function frameBody(now: number) {
    // rAF timestamps can predate the end of a long mount (island generation), so never go negative
    const limit = opts.getSettings().fpsLimit;
    const since = Math.max(0, (now - last) / 1000);
    // an FPS limit skips frames, but the game always moves on by the real time that passed, so every limit
    // (and Unlimited) plays at exactly the same speed
    if (limit > 0 && since < 1 / limit - 0.002) return;
    const dt = Math.min(0.05, since);
    last = now;
    fpsSmoothed = fpsSmoothed * 0.9 + (1 / Math.max(0.001, dt)) * 0.1;
    if (!filmMode) autoResolution(since);
    const st = opts.getSettings();
    audio.setVolumes(st.master, 0, st.sfx);
    renderer.toneMappingExposure = exposureBase * Math.max(0.5, Math.min(1.6, (st.brightness ?? 100) / 100));
    // Auto material change: out of this material, building moves on to one you have
    if (buildKind && !infinite && preT <= 0 && st.autoMaterial !== false && mats[curMat] < 10) {
      const next = MAT_ORDER.find((m) => mats[m] >= 10);
      if (next && next !== curMat) {
        curMat = next;
        audio.play("material");
      }
    }
    // the in-game menu doesn't pause the match (online-style): the world keeps going, your inputs stop
    if (paused) {
      keys.clear();
      mouse.l = mouse.r = false;
      Object.assign(opts.pad, { moveX: 0, moveY: 0, jump: false, fire: false, aim: false, crouch: false, sprint: false, slide: false });
    }
    // (eliminated in battle royale: the match keeps running so you can spectate, and on the host the
    // bots keep going for everyone else)
    const pf0 = performance.now();
    if ((!ended || spectating) && !testHold) simulate(dt, st);
    else {
      prevFire = mouse.l || opts.pad.fire;
    }
    const time = now / 1000;
    if (island) {
      // see the whole island from the drop ship, then tighten the fog once on the ground
      const fog = scene.fog as THREE.Fog;
      // inside the storm the world turns purple and hazy, like Fortnite
      const inStormNow = mode.storm && !drop && preT <= 0 && player.alive && Math.hypot(player.x - stormX, player.z - stormZ) > stormR;
      stormFogK += ((inStormNow ? 1 : 0) - stormFogK) * Math.min(1, dt * 2.5);
      const want = drop ? Math.min(1500, Math.max(720, player.y * 2.2 + 200)) : preT > 0 ? Math.max(islandFog, 760) : islandFog * (1 - stormFogK * 0.82);
      fog.far += (want - fog.far) * Math.min(1, dt * (stormFogK > 0.01 ? 4 : 1.2));
      fog.near = fog.far * (0.4 - stormFogK * 0.38);
      fog.color.copy(skyFogColor).lerp(stormFogColor, stormFogK);
      // nothing much past the fog is drawn: the camera stops just past the sky dome, and prop chunks out past
      // the fog are switched off
      const farWant = Math.max(850, fog.far + 60);
      if (Math.abs(camera.far - farWant) > 20) {
        camera.far = farWant;
        camera.updateProjectionMatrix();
      }
      chunkT -= dt;
      if (chunkT <= 0) {
        chunkT = 0.25;
        // (props fade into the fog well before its far end: lower qualities stop drawing them sooner)
        const lim = Math.min(fog.far + 10, settings0.quality === "low" ? 130 : settings0.quality === "high" ? 1e9 : 210) + (drop ? 400 : 0);
        // only props close by throw shadows (the shadow map covers about 35 m round you anyway)
        const shadowR = drop ? 0 : 40;
        for (const c of propChunks) {
          const bs = c.boundingSphere;
          if (!bs) continue;
          const dd = camera.position.distanceTo(bs.center) - bs.radius;
          if (c.userData.castsShadow === undefined) c.userData.castsShadow = c.castShadow;
          c.castShadow = !!c.userData.castsShadow && dd < shadowR;
          const lo = c.userData.lo as THREE.InstancedMesh | undefined;
          if (lo) {
            // trees: full detail up close, the rough copy further out
            const near = dd < (settings0.quality === "high" ? 90 : settings0.quality === "low" ? 30 : 45);
            c.visible = near;
            lo.visible = !near && dd < lim;
          } else c.visible = dd < lim;
        }
        // parked cars far out in the fog aren't drawn either (each is a handful of meshes)
        for (const v of vehicles) v.group.visible = v.alive && (v === driving || Math.hypot(v.x - camera.position.x, v.z - camera.position.z) < lim);
      }
      island.update(dt, time);
      const [bx, bz] = busXZ();
      busModel.position.set(bx, bus.y + Math.sin(time * 0.8) * 0.6, bz);
      busModel.visible = preT <= 0 && bus.t < bus.dur + 3;
      if (spawnIsle && preT > 0) spawnIsle.update(time, preT, 1 + actors.filter((a) => !a.target).length, 1 + actors.filter((a) => !a.target).length);
      if (stageFerry) {
        busModel.position.set(stageFerry[0], stageFerry[1] + Math.sin(time * 0.8) * 0.6, stageFerry[2]);
        busModel.rotation.y = stageFerry[3];
        busModel.visible = true;
      }
      if (busModel.visible) ferry.update(dt, time);
      drawLoot(time);
    }
    arena?.update(time);
    const pf1 = performance.now();
    syncVisuals(dt, time);
    updateWeak(dt, time);
    updateCamera(dt);
    // hold the weapon on the gameplay camera's aim (before any test camera override)
    camera.getWorldDirection(_gunDir);
    _aimPt.copy(camera.position).addScaledVector(_gunDir, 48);
    if (player.alive && !driving && !emote && !holstered() && drop !== "glide" && drop !== "fall") holdWeapon(playerRig, weaponKind(), _gunDir, { ads: adsT, reload: reloadT > 0 ? 1 - reloadT / reloadDur : -1, aimPoint: _aimPt });
    else if (player.alive && drop === "glide" && playerGlider.open > 0.15) {
      playerGlider.gripWorld(_gripA, _gripB);
      playerGlider.hang = Math.max(-1.5, Math.min(0.6, playerGlider.hang + gliderReachOffset(playerRig, _gripA, _gripB) * 0.5));
      holdGlider(playerRig, _gripA, _gripB);
    }
    updateSwingTrail(dt);
    if (debugCam) {
      camera.position.set(debugCam[0], debugCam[1], debugCam[2]);
      camera.lookAt(debugCam[3], debugCam[4], debugCam[5]);
    }
    const pf2 = performance.now();
    showGhost();
    syncEditChrome();
    if (island || arena) {
      skyParts.sky.position.copy(camera.position);
      skyParts.sunDisc.position.copy(camera.position).add(sunOffset);
    }
    sun.position.set(player.x + 34, 72, player.z + 18);
    sun.target.position.set(player.x, player.y, player.z);
    const pf3 = performance.now();
    // battle royale: the sun's shadows are redrawn every other frame (half the shadow cost; at high frame
    // rates nobody can tell)
    if (island && renderer.shadowMap.enabled) {
      renderer.shadowMap.autoUpdate = false;
      shadowTick = !shadowTick;
      if (shadowTick) renderer.shadowMap.needsUpdate = true;
    }
    if (!filmSkipDraw) renderer.render(scene, camera);
    const pf4 = performance.now();
    hudAcc += dt;
    if (hudAcc > 0.08) {
      hudAcc = 0;
      opts.onHud(sampleHud());
    }
    const pf5 = performance.now();
    perfLog.push([pf1 - pf0, pf2 - pf1, pf3 - pf2, pf4 - pf3, pf5 - pf4]);
    if (perfLog.length > 600) perfLog.shift();
  }

  /** Recent frames' time per part (simulate, visuals, ghost, render, hud), for performance checks. */
  const perfLog: number[][] = [];
  let shadowTick = false;
  let prevReload = false;
  let placeHold = 0;
  /** Turbo build: seconds until the held trigger tries the next placement. */
  let turboCd = 0;
  /** A click already built its piece (straight from the mouse press) this frame. */
  let downPlaced = false;
  const TURBO_BUILD = 0.05;
  let last = performance.now();
  let raf = 0;

  /*
   * Automatic resolution: when frames start taking too long (a big fight, a slow GPU, a 4K screen) the game
   * draws fewer pixels until it is smooth again, and goes back up when there is room. Nothing else changes.
   */
  let resScale = 1;
  let resAcc = 0;
  let resFrames = 0;
  let resCool = 2;
  function autoResolution(since: number) {
    if (since <= 0 || since > 0.5) return;
    resAcc += since;
    resFrames++;
    resCool -= since;
    if (resAcc < 1) return;
    const fps = resFrames / resAcc;
    resAcc = 0;
    resFrames = 0;
    if (resCool > 0) return;
    const limit = opts.getSettings().fpsLimit;
    const want = limit > 0 ? Math.min(limit * 0.85, 55) : 55;
    const prev = resScale;
    // (it never drops below 3/4 resolution - lower looked like Potato graphics - and it comes back up as soon
    // as the frame rate recovers: it used to wait for 1.6x the target, which an FPS limit of 60 never reached,
    // so one dip left the battle royale blurry for the rest of the match)
    const room = Math.min(want * 1.3, limit > 0 ? limit * 0.93 : Infinity);
    if (fps < want && resScale > 0.75) resScale = Math.max(0.75, resScale * 0.9);
    else if (fps >= room && resScale < 1) resScale = Math.min(1, resScale * 1.12);
    if (resScale !== prev) {
      resCool = 2;
      resize();
    }
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const pr = (settings0.potatoGraphics ? 0.65 : settings0.quality === "low" ? 1 : Math.min(window.devicePixelRatio || 1, settings0.quality === "high" ? 1.6 : 1.25)) * resScale;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const onKeyDown = (e: KeyboardEvent) => {
    // the browser never gets the game's keys, held ones included: a held Tab (reload) repeating moved the
    // keyboard focus off the game (out of the CrazyGames frame), and then nothing you pressed reached it
    const st = opts.getSettings();
    const block = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab", "KeyR", "KeyF", "KeyE", "KeyC", "KeyQ"];
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (!typing && (block.includes(e.code) || Object.values(st.binds).includes(e.code))) e.preventDefault();
    // typing in the chat box (or any text box): the game doesn't get the keys
    if (typing) return;
    if (e.repeat) return;
    keys.add(e.code);
    padUsed = false;
    if (e.code === "Escape") {
      if (bagOpen) {
        setBag(false);
        return;
      }
      if (emoteWheel) {
        setEmoteWheel(false);
        return;
      }
      paused = true;
      opts.onPause();
    }
    // the menu key opens the in-game menu (resume, settings, leave); the match keeps going behind it
    if (e.code === (st.binds.menu ?? "KeyP") && !paused && !ended) {
      setBag(false);
      setEmoteWheel(false);
      paused = true;
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      opts.onPause();
      return;
    }
    // spectating: jump (Space) watches the next player
    if (spectating && !player.alive && !paused && e.code === (st.binds.jump ?? "Space")) {
      spectateNext();
      return;
    }
    if (paused || ended) return;
    // chat: the box opens (and the mouse is let go while you type)
    const chatKey = st.binds.chat ?? "Enter";
    if ((e.code === chatKey || (chatKey === "Enter" && e.code === "NumpadEnter")) && opts.onChat) {
      e.preventDefault();
      setChatting(true);
      opts.onChat();
      return;
    }
    if (e.code === (st.binds.rotate ?? "KeyT") && buildKind) {
      userRot = (userRot + 1) & 3;
      return;
    }
    if (e.code === (st.binds.inventory ?? "KeyI")) {
      setEmoteWheel(false);
      setBag(!bagOpen);
      return;
    }
    if (e.code === (st.binds.emote ?? "KeyB") && !bagOpen) {
      if (drop === "bus") {
        thankDriver();
        return;
      }
      setEmoteWheel(!emoteWheel);
      return;
    }
    if (emoteWheel) {
      // number keys pick from the wheel
      const n = e.code === "Digit0" ? 10 : e.code.startsWith("Digit") ? Number(e.code.slice(5)) : -1;
      const mine = opts.ownedEmotes?.() ?? [];
      if (n >= 1 && n <= mine.length) {
        playEmote(mine[n - 1]!);
        setEmoteWheel(false);
      }
      return;
    }
    if (bagOpen) return;
    // Fortnite: a build key always selects its piece (pressing it again keeps it; a weapon slot puts builds
    // away), and pressing one mid-edit applies the edit first
    if (e.code === st.binds.wall) selectBuild("wall");
    if (e.code === st.binds.floor) selectBuild("floor");
    if (e.code === st.binds.ramp) selectBuild("ramp");
    if (e.code === st.binds.roof) selectBuild("pyramid");
    const slots: [string, number][] = [
      [st.binds.slot1, 0],
      [st.binds.slot2, 1],
      [st.binds.slot3, 2],
      [st.binds.slot4, 3],
      [st.binds.slot5, 4],
      [st.binds.slot6, 5],
    ];
    if (e.code === "KeyM" && island) bigMap = !bigMap;
    for (const [code, pos] of slots) {
      if (e.code === code) {
        const s = hotOrder[pos]!;
        if (!slotUsable(s)) continue;
        // the heals & shields slot again: switch to the next item in it
        if (isConsSlot(s) && slot === s && !buildKind) consCycle(s);
        // swapping to a weapon mid-edit applies the edit (Fortnite's quick confirm)
        finishEdit();
        slot = s;
        buildKind = null;
      }
    }
    if (e.code === st.binds.edit) toggleEdit();
    if (e.code === (st.binds.drop ?? "KeyH")) dropHeld();
    if (e.code === st.binds.resetEdit) {
      if (editPiece >= 0) {
        // reset the piece being edited and leave edit mode
        const p = pieces[editPiece];
        leaveEdit();
        if (p) restoreFull(p);
      } else resetAimedEdit();
    }
    if (e.code === (st.binds.material ?? "KeyV")) cycleMat();
  };
  function cycleMat() {
    curMat = MAT_ORDER[(MAT_ORDER.indexOf(curMat) + 1) % MAT_ORDER.length]!;
    audio.play("material");
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "Tab") e.preventDefault();
    keys.delete(e.code);
  };
  const onBlur = () => keys.clear();
  /** The middle and side mouse buttons work like keys: any action can be bound to them in Settings → Keys. */
  const mouseCode = (button: number) => (button === 1 ? "Mouse3" : button === 3 ? "Mouse4" : button === 4 ? "Mouse5" : "");
  const boundToMouse = (code: string) => !!code && Object.values(opts.getSettings().binds).includes(code);
  const onMouseDown = (e: MouseEvent) => {
    if (chatting) return;
    const btn = mouseCode(e.button);
    // side buttons would otherwise make the browser go back / forward and leave the game
    if (e.button === 3 || e.button === 4) e.preventDefault();
    if (btn && boundToMouse(btn)) {
      e.preventDefault();
      if (e.button === 1) mouse.m = true;
      onKeyDown({ code: btn, repeat: false, preventDefault: () => undefined } as unknown as KeyboardEvent);
      return;
    }
    if (bagOpen || emoteWheel) return;
    // on a computer, the click that captures the mouse (Click to look) only does that: no build, no shot
    if (e.button === 0 && !pointerLocked && document.pointerLockElement !== canvas && !matchMedia("(pointer: coarse)").matches && !testHold && !window.__controlsTest?.noLockGate) {
      pressLatch = true;
      return;
    }
    if (e.button === 0) {
      mouse.l = true;
      clickPending = true;
      // building: the piece goes up the moment you click, not on the next frame
      // (every click is a new piece: two quick clicks before the next frame each build one, where the second
      // used to be taken for "still holding" and dropped)
      if (buildKind && editPiece < 0 && !paused && !ended && !testHold && !driving && !(duel && (duel.freeze > 0 || duel.over > 0)) && player.alive && !player.knocked) {
        placePlayerBuild(true);
        downPlaced = true;
        placeHold = 1e-4;
        turboCd = TURBO_BUILD;
        fireLatch = true;
      }
    }
    if (e.button === 1) {
      mouse.m = true;
      userRot = (userRot + 1) & 3;
      e.preventDefault();
    }
    if (e.button === 2) {
      mouse.r = true;
      if (opts.getSettings().aimToggle && !buildKind && editPiece < 0) adsLatch = !adsLatch;
      // right click: reset the edit (Fortnite default) or swap material while building
      if (editPiece >= 0 && !paused && !ended) resetEdit();
      else if (buildKind && !paused && !ended) cycleMat();
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    const btn = mouseCode(e.button);
    if (btn) keys.delete(btn);
    if (e.button === 3 || e.button === 4) e.preventDefault();
    if (e.button === 0) mouse.l = false;
    if (e.button === 1) mouse.m = false;
    if (e.button === 2) mouse.r = false;
  };
  let lastMove = 0;
  let lockedAt = 0;
  const onMove = (e: MouseEvent) => {
    if (e.movementX || e.movementY) {
      lookIdle = 0;
      padUsed = false;
    }
    mouse.cx = e.clientX;
    mouse.cy = e.clientY;
    mouse.have = true;
    if (document.pointerLockElement !== canvas) return;
    // browsers sometimes report one huge jump in the middle of normal mouse movement (just after the pointer
    // locks, or a Chrome bug on some mice), which spun the camera round in a flash: a jump many times bigger
    // than the movement just before it is dropped (a real flick builds up over a few frames)
    const jump = Math.max(Math.abs(e.movementX), Math.abs(e.movementY));
    const spike = jump > 300 && jump > lastMove * 6 + 60;
    lastMove = spike ? lastMove : jump;
    if (spike || performance.now() - lockedAt < 120) return;
    const st = opts.getSettings();
    const sens = 0.00045 + (st.mouseSens / 100) * 0.0045;
    const ads = adsT > 0.5 ? (st.adsSens / 100) * (scoped() ? 0.45 : 1) : 1;
    camYaw -= e.movementX * sens * ads;
    const my = st.invertY ? -e.movementY : e.movementY;
    camPitch -= my * sens * ads;
    camPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, camPitch));
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const down = e.deltaY > 0;
    const wheelReset = opts.getSettings().binds.resetEdit === "MouseWheel";
    if (editPiece >= 0) {
      resetEdit();
      return;
    }
    // 1v1.LOL-style quick reset: scroll down (back) while looking at your edited build puts it back to normal.
    // The wheel never turns the held build (that's the "rotate" key, or the middle mouse button).
    if (wheelReset && (down || !buildKind) && resetAimedEdit()) return;
    if (buildKind) return;
    // the wheel only changes weapons with "Scroll wheel switches weapons" turned on in Settings
    if (opts.getSettings().scrollWeapons) {
      // the wheel walks the hotbar in its (rearrangeable) order
      const dir = e.deltaY > 0 ? 1 : -1;
      let pos = Math.max(0, hotOrder.indexOf(slot));
      for (let i = 0; i < hotOrder.length; i++) {
        pos = (pos + dir + hotOrder.length) % hotOrder.length;
        if (slotUsable(hotOrder[pos]!)) break;
      }
      slot = hotOrder[pos]!;
      buildKind = null;
    }
  };
  const onContext = (e: Event) => e.preventDefault();
  const onLockClick = () => {
    audio.unlock();
    if (matchMedia("(pointer: coarse)").matches) return;
    if (document.pointerLockElement !== canvas && !paused && !ended) lockPointer(canvas);
  };
  const onLockChange = () => {
    const now = document.pointerLockElement === canvas;
    if (now && !pointerLocked) {
      lockedAt = performance.now();
      lastMove = 0;
    }
    pointerLocked = now;
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  window.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", onContext);
  canvas.addEventListener("click", onLockClick);
  document.addEventListener("pointerlockchange", onLockChange);

  /* ---------- online play ----------
   * Every browser runs its own player and tells the others where it is (20 times a second). The host's
   * browser also runs the bots, the storm and the drop ship and sends those out. Whoever does something
   * (builds, edits, opens a chest, breaks a wall) applies it straight away and tells everyone else; damage
   * is decided by whoever gets hit: the shooter sends the hit and the victim takes it (bots: the host).
   */
  const netHumans = new Map<string, Actor>();
  let netSnapT = 0;
  let netBotT = 0;
  let netStormT = 0;
  let netRevT = 0;
  /** Someone else is reviving me: their progress, held for a moment between their updates. */
  let netRevHold = 0;
  let lastHitBy: { id: string; name: string } | null = null;
  const netUnsub = net ? net.onMessage((from, m) => {
    netApplying = true;
    try {
      onNet(from, m);
    } catch (e) {
      console.warn("net message failed", m.t, e);
    } finally {
      netApplying = false;
    }
  }) : null;

  function r2(v: number) {
    return Math.round(v * 100) / 100;
  }
  function netSend(m: GameMsg, o?: { to?: string; unreliable?: boolean }) {
    if (!net || (ended && !spectating)) return;
    net.send(m, o);
  }
  function nameOf(id: string) {
    return net?.start.players.find((p) => p.id === id)?.name ?? "Player";
  }
  /** Bot `i`'s team in an online match: first a partner for a duo short of one, then pairs (solo: everyone apart). */
  function netBotTeam(i: number) {
    const ps = net!.start.players;
    const top = Math.max(0, ...ps.map((p) => p.team));
    if (!squads) return top + 1 + i;
    const counts = new Map<number, number>();
    for (const p of ps) counts.set(p.team, (counts.get(p.team) ?? 0) + 1);
    const short = [...counts.entries()].filter(([, n]) => n < 2).map(([t]) => t);
    if (i < short.length) return short[i]!;
    return top + 1 + Math.floor((i - short.length) / 2);
  }

  if (net) {
    const myTeam = player.team;
    for (const p of net.start.players) {
      if (p.id === net.myId) continue;
      const mate = teamPlay && p.team === myTeam;
      addBot(p.team, player.x + 2, player.z, p.name, false, p.skin, mate ? "#b9d6ff" : "#ffffff");
      const a = actors[actors.length - 1]!;
      a.ctl = true;
      a.net = p.id;
      a.aggro = 0;
      a.hp = 100;
      a.shield = mode.shield;
      a.gun = null;
      a.drop = island && preT <= 0 ? "bus" : null;
      if (island) a.glider = makeGlider(BOT_GLIDERS[(actors.length * 5 + 1) % BOT_GLIDERS.length]!);
      if (duel) {
        a.x = spawnSpot(-duelSide)[0];
        a.z = spawnSpot(-duelSide)[1];
        a.yaw = spawnSpot(-duelSide)[2];
      }
      netHumans.set(p.id, a);
    }
    // the host runs the bots; everyone else just shows them where the host says they are
    if (!isHost) for (const a of actors) if (!a.net) a.ctl = true;
  }

  /** My state, for the other players. */
  function netSnapshot(): GameMsg {
    const gunSlot = !buildKind && slot >= 1 && slot <= 4 ? slot : 0;
    const f = (player.grounded ? 1 : 0) | (player.crouch ? 2 : 0) | (player.knocked ? 4 : 0) | (player.alive ? 8 : 0) | (player.slide > 0 ? 16 : 0) | (swing > 0 ? 32 : 0) | (healT > 0 ? 64 : 0);
    return {
      t: "s",
      p: [r2(player.x), r2(player.y), r2(player.z), r2(player.vx), r2(player.vy), r2(player.vz), r2(player.yaw)],
      f,
      d: drop ?? "",
      g: gunSlot,
      r: gunSlot ? (invRarity[gunSlot] ?? 0) : 0,
      h: Math.round(player.hp),
      s: Math.round(player.shield),
      e: emote ? emote.id : "",
      pre: isHost && preT > 0 ? r2(preT) : undefined,
    };
  }

  function applyState(a: Actor, p: number[], f: number, extra: { d?: string; g?: number; r?: number; h?: number; s?: number; e?: string; kh?: number }) {
    const fresh = !a.netS;
    a.netS = { x: p[0]!, y: p[1]!, z: p[2]!, vx: p[3]!, vy: p[4]!, vz: p[5]!, yaw: p[6]!, at: matchT };
    if (fresh || Math.hypot(a.x - p[0]!, a.y - p[1]!, a.z - p[2]!) > 8) {
      a.x = p[0]!;
      a.y = p[1]!;
      a.z = p[2]!;
      a.yaw = p[6]!;
    }
    a.vx = p[3]!;
    a.vy = p[4]!;
    a.vz = p[5]!;
    a.grounded = !!(f & 1);
    const wasKnocked = !!a.knocked;
    a.knocked = !!(f & 4);
    const alive = !!(f & 8);
    if (!alive && a.alive) {
      a.alive = false;
      a.respawn = mode.respawn ? 3 : 999;
    } else if (alive && !a.alive) {
      a.alive = true;
      a.respawn = 0;
      a.rig.group.rotation.x = 0;
    }
    if (f & 32 && !(a.swingT && a.swingT > 0)) a.swingT = SWING;
    if (extra.d !== undefined) a.drop = (extra.d || null) as Actor["drop"];
    if (extra.g !== undefined) a.gun = extra.g || null;
    if (extra.r !== undefined) a.rarity = extra.r;
    if (extra.h !== undefined) a.hp = extra.h;
    if (extra.s !== undefined) a.shield = extra.s;
    if (extra.kh !== undefined) a.knockHp = extra.kh;
    if (extra.e !== undefined) {
      if (!extra.e) a.emote = null;
      else if (!a.emote || a.emote.id !== extra.e) a.emote = { id: extra.e, t: 0 };
    }
    // a teammate just went down: if that leaves nobody standing on my team, I'm out too
    if (!wasKnocked && a.knocked && squads && a.team === player.team) wipeCheck(a.team);
  }

  /** Move another browser's character smoothly toward where it last said it was. */
  function updateRemote(a: Actor, dt: number) {
    a.flash = Math.max(0, a.flash - dt);
    a.shootCd -= dt;
    if (a.swingT) a.swingT = Math.max(0, a.swingT - dt);
    if (a.emote) a.emote.t += dt;
    if (!a.alive) {
      if (!island && !duel && mode.respawn) return;
      a.respawn = Math.max(a.respawn, 91);
      a.label.visible = false;
      return;
    }
    const s = a.netS;
    if (!s) return;
    const lead = Math.min(0.25, Math.max(0, matchT - s.at));
    const tx = s.x + s.vx * lead;
    const ty = s.y + (a.grounded ? 0 : s.vy * lead);
    const tz = s.z + s.vz * lead;
    const k = 1 - Math.exp(-14 * dt);
    a.x += (tx - a.x) * k;
    a.y += (ty - a.y) * k;
    a.z += (tz - a.z) * k;
    // (the other player in Box Fight is shown inside the hall too, even if their game says otherwise)
    if (boxFight) {
      const o = { x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0 };
      keepInHall(o, [spawnSpot(-duelSide)[0], spawnSpot(-duelSide)[1]]);
      a.x = o.x;
      a.y = o.y;
      a.z = o.z;
    }
    let dy = s.yaw - a.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    a.yaw += dy * Math.min(1, dt * 16);
  }

  /** I hit someone whose own browser keeps their health: send it, and show the hit here. */
  function netHurtRemote(a: Actor, dmg: number, head: boolean, byPlayer: boolean, by?: string) {
    if (!net) return;
    if (byPlayer) {
      a.flash = 0.42;
      floatAt(a.x, a.y + (a.knocked ? 1.2 : 1.8), a.z, `${Math.round(dmg)}`, head);
      hits++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      hitT = 0.12;
      hitHead = head;
      audio.play(head ? "head" : "hit");
    }
    const d = Math.round(dmg * 10) / 10;
    if (a.net) {
      // a real player: they take it on their side (bots run here on the host hit them too)
      netSend({ t: "hit", d, hd: head ? 1 : 0, x: r2(byPlayer ? player.x : a.x), z: r2(byPlayer ? player.z : a.z), by: byPlayer ? "" : (by ?? "") }, { to: a.net });
    } else netSend({ t: "bh", id: a.id, d, hd: head ? 1 : 0 }, { to: net.start.hostId });
  }

  /** Host: a bot was knocked or eliminated: tell everyone (with who did it). */
  function netBotDown(a: Actor, knocked: boolean, byPlayer: boolean, by?: string) {
    if (!net || !isHost || a.net) return;
    netSend({ t: "bk", id: a.id, kn: knocked ? 1 : 0, by: netBy ? netBy.id : byPlayer ? net.myId : "", bn: netBy ? netBy.name : byPlayer ? (myStart?.name ?? "") : (by ?? "") });
  }

  /** I was knocked or eliminated: tell everyone (and leave my loot for them in battle royale). */
  function netSelfDown(knocked: boolean, src: string) {
    if (!net) return;
    const by = lastHitBy && lastHitBy.name === src ? lastHitBy.id : "";
    netSend({ t: knocked ? "kn" : "die", by, bn: src, x: r2(player.x), z: r2(player.z) });
    if (!knocked && island) {
      // drop what you carried for the others to pick up
      let k = 0;
      const at = (n: number): [number, number, number] => [player.x + Math.cos(n * 1.3) * 0.9, player.y, player.z + Math.sin(n * 1.3) * 0.9];
      for (const sl of [1, 2, 3, 4] as const)
        if (invOwned[sl]) {
          const [x, y, z] = at(k++);
          spillItem(x, y, z, { t: "gun", slot: sl, r: invRarity[sl] ?? 0 });
        }
      if (minis > 0) {
        const [x, y, z] = at(k++);
        spillItem(x, y, z, { t: "shield", n: 25 });
      }
      if (bigPots > 0) {
        const [x, y, z] = at(k++);
        spillItem(x, y, z, { t: "shield", n: 50 });
      }
      if (medkits > 0) {
        const [x, y, z] = at(k++);
        spillItem(x, y, z, { t: "medkit", n: 1 });
      }
    }
  }

  function netPlaced(p: Piece, free: boolean) {
    if (!net || netApplying || !p.uid) return;
    // the owner: me, or (host) one of the bots
    netSend({ t: "pl", u: p.uid, k: p.kind, ix: p.ix, iz: p.iz, rt: p.rot, b: r2(p.base), m: p.mat, o: p.owner === 0 ? "" : p.owner, tm: p.team, fr: free ? 1 : 0 });
  }
  function netShape(p: Piece) {
    if (!net || netApplying || !p.uid) return;
    netSend({ t: "ed", u: p.uid, rt: p.rot, mk: p.mask, st: p.stair ?? 0, dr: p.doors ? p.doors.map((d) => [d.col, d.open ? 1 : 0, d.dir]) : 0 });
  }
  function netDoor(i: number, open?: boolean) {
    if (!island) return;
    island.toggleDoor(i, open);
    if (net && !netApplying) netSend({ t: "door", i, o: island.doors[i]?.open ? 1 : 0 });
  }
  function netTake(li: LootItem) {
    if (net && !netApplying && li.uid) netSend({ t: "tk", u: li.uid });
  }
  function pieceByUid(u: unknown) {
    return pieces.find((p) => p.uid === u);
  }

  function onNet(from: string, m: GameMsg) {
    switch (m.t) {
      case "s": {
        const a = netHumans.get(from);
        if (!a) return;
        applyState(a, m.p as number[], Number(m.f), { d: String(m.d ?? ""), g: Number(m.g ?? 0), r: Number(m.r ?? 0), h: Number(m.h), s: Number(m.s), e: String(m.e ?? "") });
        if (!isHost && typeof m.pre === "number" && preT > 0) preT = Math.max(0.01, m.pre);
        return;
      }
      case "b": {
        // the host's bots
        if (isHost) return;
        for (const row of m.a as number[][]) {
          const a = actors.find((x) => x.id === row[0] && !x.net);
          if (!a) continue;
          const drops: Actor["drop"][] = [null, "bus", "fall", "glide"];
          applyState(a, row.slice(1, 8), row[8]!, { d: drops[row[13]!] ?? "", g: row[11]!, r: row[12]!, h: row[9]!, s: row[10]!, kh: row[14] });
          a.drop = drops[row[13]!] ?? null;
        }
        return;
      }
      case "f": {
        // someone fired: their tracers and the bang
        const shooter = m.id != null ? actors.find((x) => x.id === m.id && !x.net) : netHumans.get(from);
        for (const t of (m.tr as number[][]) ?? []) spawnTracer(t[0]!, t[1]!, t[2]!, t[3]!, t[4]!, t[5]!);
        if (shooter) {
          shooter.shootCd = 0.45;
          kickWeapon(shooter.rig, m.k === "sniper" ? 1.5 : m.k === "shotgun" ? 1.25 : 0.5);
          const hear = Math.hypot(shooter.x - player.x, shooter.z - player.z);
          if (hear < 90) audio.play(m.k === "shotgun" ? "shotgun" : m.k === "sniper" ? "sniper" : m.k === "smg" ? "smg" : "shot", Math.max(0.08, Math.min(0.6, 1 - hear / 90)));
        }
        return;
      }
      case "hit": {
        // someone (or a bot on the host) hit me
        const shooterName = m.by ? String(m.by) : nameOf(from);
        if (!m.by) lastHitBy = { id: from, name: shooterName };
        hurtPlayer(Number(m.d), shooterName, { x: Number(m.x), z: Number(m.z) });
        if (m.hd && player.alive) audio.play("head");
        return;
      }
      case "bh": {
        // host: another player hit one of my bots
        if (!isHost) return;
        const a = actors.find((x) => x.id === m.id && !x.net);
        if (!a) return;
        netBy = { id: from, name: nameOf(from) };
        netApplying = false;
        try {
          hurtActor(a, Number(m.d), !!m.hd, false, netBy.name);
        } finally {
          netBy = null;
          netApplying = true;
        }
        return;
      }
      case "bk": {
        // host: a bot went down
        if (isHost) return;
        const a = actors.find((x) => x.id === m.id && !x.net);
        if (!a) return;
        const mine = m.by === net?.myId;
        const byName = String(m.bn ?? "");
        if (m.kn) {
          a.knocked = true;
          a.knockHp = 100;
          if (mine) audio.play("elim");
          pushFeed(mine ? `You knocked ${a.name}` : byName ? `${byName} knocked ${a.name}` : `${a.name} was knocked`);
        } else {
          a.alive = false;
          a.knocked = false;
          a.respawn = 999;
          if (a.glider) {
            a.glider.open = 0;
            a.glider.group.visible = false;
          }
          if (mine) netCredit(a.name);
          else if (byName !== "") pushFeed(byName === "the storm" ? `${a.name} was lost in the storm` : byName ? `${byName} eliminated ${a.name}` : `${a.name} down`);
          if (squads && a.team === player.team) wipeCheck(a.team);
        }
        if (m.kn && squads && a.team === player.team) wipeCheck(a.team);
        return;
      }
      case "kn":
      case "die": {
        const a = netHumans.get(from);
        if (!a) return;
        const mine = m.by === net?.myId;
        const src = String(m.bn ?? "");
        if (m.t === "kn") {
          a.knocked = true;
          if (mine) audio.play("elim");
          pushFeed(mine ? `You knocked ${a.name}` : `${src} knocked ${a.name}`);
          if (squads && a.team === player.team) wipeCheck(a.team);
          return;
        }
        a.alive = false;
        a.knocked = false;
        a.respawn = mode.respawn ? 3 : 999;
        if (a.glider) {
          a.glider.open = 0;
          a.glider.group.visible = false;
        }
        if (mine) netCredit(a.name);
        else pushFeed(src === "the storm" ? `${a.name} was lost in the storm` : src === "a long fall" ? `${a.name} fell too far` : `${src} eliminated ${a.name}`);
        if (duel) duelRoundEnd(true);
        if (squads && a.team === player.team) wipeCheck(a.team);
        checkRound();
        return;
      }
      case "rvp":
        // a teammate is reviving me
        player.reviveT = Number(m.p) || 0.1;
        netRevHold = 0.6;
        return;
      case "rvd":
        if (player.knocked) revivePlayer();
        return;
      case "brv": {
        if (!isHost) return;
        const a = actors.find((x) => x.id === m.id && !x.net);
        if (a && a.knocked) reviveActor(a);
        return;
      }
      case "pl": {
        if (pieceByUid(m.u)) return;
        const owner = m.o === "" ? (netHumans.get(from)?.id ?? 999) : Number(m.o);
        const kind = m.k as BuildKind;
        const base = Number(m.b);
        if (duplicate(kind, Number(m.ix), Number(m.iz), Number(m.rt), base)) return;
        const mat = m.m as BuildMat;
        const max = Math.round((kind === "wall" ? 160 : kind === "floor" ? 120 : kind === "ramp" ? 140 : 180) * MAT_HP[mat]);
        const dur = 0;
        piecesVer++;
        pieces.push({ kind, ix: Number(m.ix), iy: Math.round(base / CELL_H), iz: Number(m.iz), rot: Number(m.rt), base, mask: fullMask(kind), hp: dur > 0 ? Math.round(max * 0.1) : max, max, owner, team: Number(m.tm), mat, buildT: dur, buildDur: Math.max(0.001, dur), age: 0, hitT: 0, uid: String(m.u) });
        dirty = true;
        const near = Math.hypot((Number(m.ix) + 0.5) * CELL - player.x, (Number(m.iz) + 0.5) * CELL - player.z) < 40;
        if (near) audio.play("build", 0.5);
        return;
      }
      case "ed": {
        const p = pieceByUid(m.u);
        if (!p) return;
        p.rot = Number(m.rt);
        p.mask = Number(m.mk);
        p.stair = m.st ? (m.st as StairSeg[]) : undefined;
        syncDoors(p);
        if (Array.isArray(m.dr) && p.doors)
          for (const [col, open, dir] of m.dr as number[][]) {
            const d = p.doors.find((x) => x.col === col);
            if (d) {
              d.open = !!open;
              d.dir = dir!;
            }
          }
        p.hitT = 0.1;
        piecesVer++;
        dirty = true;
        if (editPiece >= 0 && pieces[editPiece] === p) leaveEdit();
        return;
      }
      case "ph": {
        const p = pieceByUid(m.u);
        if (p) hitPiece(p, Number(m.d));
        return;
      }
      case "door":
        if (island && island.doors[Number(m.i)] && !!island.doors[Number(m.i)]!.open !== !!m.o) island.toggleDoor(Number(m.i), !!m.o);
        return;
      case "wb": {
        const box = island?.boxes[Number(m.i)];
        if (!box || !island) return;
        if (m.g) shatter(box);
        else {
          const pt = patchOf(box);
          if (pt) removePatch(pt);
          const c = island.breakBox(box);
          if (c && box.wall) brokenPanels.add(box.wall);
          if (c) spawnChunks(box.mat ?? "wood", c[0], c[1], c[2], 10, 3, true);
        }
        return;
      }
      case "pt": {
        const box = island?.boxes[Number(m.i)];
        if (box?.wall) addPatch(box.wall, m.m as BuildMat, false);
        return;
      }
      case "ptd": {
        const box = island?.boxes[Number(m.i)];
        const pt = box ? patchOf(box) : null;
        if (pt) hitPatch(pt, Number(m.d), pt.mesh.position.x, pt.mesh.position.y, pt.mesh.position.z, true);
        return;
      }
      case "hv": {
        const h = island?.harvest[Number(m.i)];
        if (h && h.alive) {
          h.alive = false;
          h.hide();
          spawnChunks(h.mat, h.x, h.y + 1, h.z, 12, 3, true);
        }
        return;
      }
      case "tree": {
        const t = trees[Number(m.i)];
        if (t) {
          t.hp = 0;
          t.mesh.visible = false;
        }
        return;
      }
      case "rst": {
        // the other player hit a reset button
        const side = Number(m.s) > 0 ? 1 : -1;
        netApplying = true;
        resetSide(side, resetButtons.find((q) => q.side === side && Math.abs(q.z - Number(m.z)) < 1));
        netApplying = false;
        break;
      }
      case "thx": {
        pushFeed(`${String(m.n ?? "A player")} thanked the driver`);
        break;
      }
      case "sp": {
        const p = m.p as number[];
        netSpillUid = String(m.u);
        try {
          spillItem(p[0]!, p[1]!, p[2]!, m.it as Item, Array.isArray(m.f) ? (m.f as [number, number, number]) : undefined);
        } finally {
          netSpillUid = null;
        }
        return;
      }
      case "tk": {
        const li = lootItems.find((l) => l.uid === m.u);
        if (li) li.open = true;
        return;
      }
      case "ch": {
        const li = lootItems.find((l) => l.uid === m.u);
        if (li) openChest(li, null);
        return;
      }
      case "st":
        if (isHost) return;
        brStage = m.g as typeof brStage;
        brT = Number(m.T);
        brPhase = Number(m.p);
        stormX = Number(m.x);
        stormZ = Number(m.z);
        stormR = Number(m.r);
        fromX = Number(m.fx);
        fromZ = Number(m.fz);
        fromR = Number(m.fr);
        toX = Number(m.tx);
        toZ = Number(m.tz);
        toR = Number(m.tr);
        return;
      case "launch":
        if (!isHost && preT > 0) launchBus();
        return;
      case "left": {
        const a = netHumans.get(from);
        if (a) {
          a.alive = false;
          a.respawn = 999;
          netHumans.delete(from);
          pushFeed(`${a.name} left the match`);
        }
        if (from === net?.start.hostId && !isHost) {
          // the host is gone: carry on here, with this browser running the bots
          isHost = true;
          for (const b of actors) if (!b.net) b.ctl = false;
          for (const [, h] of netHumans) {
            h.alive = false;
            h.respawn = 999;
          }
          netHumans.clear();
          say("The host left: the match carries on offline");
        }
        checkRound();
        return;
      }
    }
  }

  /** I eliminated another player or a bot over the network. */
  function netCredit(name: string) {
    elims++;
    gain("wood", 20);
    gain("brick", 10);
    gain("metal", 6);
    audio.play("elim");
    pushFeed(`You eliminated ${name}`);
    elimPop = { name, life: 2.6 };
  }

  /** Send my state (and, on the host, the bots and the storm) to everyone. */
  function netTick(dt: number) {
    if (!net) return;
    if (netRevHold > 0) {
      netRevHold -= dt;
      if (netRevHold <= 0 && player.knocked) player.reviveT = 0;
    }
    netSnapT -= dt;
    if (netSnapT <= 0) {
      // (big parties send a little less often: the host passes every update on to everyone)
      netSnapT = net.start.players.length > 4 ? 0.1 : 0.05;
      netSend(netSnapshot(), { unreliable: true });
    }
    // reviving another real player: let them see it (and stop bleeding out)
    netRevT -= dt;
    if (netRevT <= 0) {
      netRevT = 0.25;
      for (const [id, a] of netHumans) if (a.knocked && (a.reviveT ?? 0) > 0) netSend({ t: "rvp", p: r2(a.reviveT ?? 0) }, { to: id });
    }
    if (!isHost) return;
    netBotT -= dt;
    if (netBotT <= 0) {
      netBotT = 0.1;
      const rows: number[][] = [];
      for (const a of actors) {
        if (a.net || a.target) continue;
        const f = (a.grounded ? 1 : 0) | (a.knocked ? 4 : 0) | (a.alive ? 8 : 0) | (a.shootCd > 0.22 && a.shootCd < 0.55 ? 64 : 0);
        const dc = a.drop === "bus" ? 1 : a.drop === "fall" ? 2 : a.drop === "glide" ? 3 : 0;
        rows.push([a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.vx), r2(a.vy), r2(a.vz), r2(a.yaw), f, Math.round(a.hp), Math.round(a.shield), a.gun ?? 0, a.rarity ?? 0, dc, Math.round(a.knockHp ?? 0)]);
      }
      if (rows.length) netSend({ t: "b", a: rows }, { unreliable: true });
    }
    netStormT -= dt;
    if (island && netStormT <= 0) {
      netStormT = 1;
      netSend({ t: "st", g: brStage, T: r2(brT), p: brPhase, x: r2(stormX), z: r2(stormZ), r: r2(stormR), fx: r2(fromX), fz: r2(fromZ), fr: r2(fromR), tx: r2(toX), tz: r2(toZ), tr: r2(toR) });
    }
  }

  const prevProbe = window.__controlsTest;
  window.__controlsTest = {
    cam: (v) => {
      debugCam = v;
    },
    stage: (o: {
      freeze?: boolean;
      hidePlayer?: boolean;
      ferry?: [number, number, number, number] | null;
      bots?: { i: number; x: number; z: number; y?: number; yaw: number; gun: number; rarity: number; glide?: boolean }[];
      openNearestChest?: boolean;
    }) => {
      if (o.freeze !== undefined) stageFreeze = o.freeze;
      if (o.hidePlayer !== undefined) stageHidePlayer = o.hidePlayer;
      if (o.ferry !== undefined) stageFerry = o.ferry;
      for (const b of o.bots ?? []) {
        const a = actors[b.i];
        if (!a) continue;
        a.alive = true;
        a.hp = 100;
        a.drop = b.glide ? "glide" : undefined;
        a.x = b.x;
        a.z = b.z;
        a.y = b.y ?? surfaceAt(b.x, b.z, 200);
        a.vx = a.vy = a.vz = 0;
        a.yaw = b.yaw;
        a.gun = b.gun || undefined;
        a.rarity = b.rarity;
        a.rig.group.rotation.x = 0;
        if (a.glider && !b.glide) {
          a.glider.open = 0;
          a.glider.group.visible = false;
        }
      }
      if (o.openNearestChest) {
        let best: LootItem | null = null;
        let bd = 1e9;
        for (const li of lootItems) {
          if (li.open || li.spot.kind !== "chest") continue;
          const d = Math.hypot(li.spot.x - player.x, li.spot.z - player.z);
          if (d < bd) {
            bd = d;
            best = li;
          }
        }
        if (best) openChest(best, null);
      }
    },
    addChest: (x: number, z: number, yaw: number, kind: "chest" | "ammo" = "chest") => {
      if (!island || (kind === "chest" ? lvUsed.chestBase >= LV.chestBase.instanceMatrix.count : lvUsed.ammoBoxBase >= LV.ammoBoxBase.instanceMatrix.count)) return;
      const li: LootItem = { spot: { kind, x, y: groundHeight(x, z), z, yaw }, open: false, item: null, vis: -1, ring: -1, bob: 0 };
      assignVis(li);
      lootItems.push(li);
    },
    getYaw: () => player.yaw,
    getSpeed: () => Math.hypot(player.vx, player.vz),
    setKeys: (codes: string[]) => {
      injected = codes.length ? new Set(codes) : null;
    },
    setLook: (yaw: number, pitch: number) => {
      camYaw = yaw;
      camPitch = pitch;
    },
    setFire: (down: boolean) => {
      mouse.l = down;
    },
    setAim: (down: boolean) => {
      mouse.r = down;
    },
    setSlot: (n: number) => {
      slot = Math.max(0, Math.min(6, n));
      buildKind = null;
    },
    swing: () => {
      swing = SWING;
      playerRig.fx.combo++;
    },
    hold: (on: boolean) => {
      testHold = on;
    },
    /** Test-only: select these tiles (in order) on the piece being edited and confirm. */
    editWith: (bits: number[]) => {
      if (editPiece < 0) return false;
      // (stairs take the four quarters 0..3 here, turned into the corners of their 3x3 grid; pass {grid:true} bits as 10+tile for the grid itself)
      if (pieces[editPiece]?.kind === "ramp") bits = bits.map((b) => (b >= 10 ? b - 10 : ((b >> 1) * 6 + (b & 1) * 2)));
      for (const b of bits) {
        if (!(editMask & (1 << b))) editOrder.push(b);
        editMask |= 1 << b;
      }
      confirmEdit(true);
      return true;
    },
    edit: () => toggleEdit(),
    quickTap: (tile: number) => {
      const p = pieces[editPiece];
      if (!p) return false;
      quickEdit(p, tile);
      return true;
    },
    /** Select edit tiles without confirming (to look at the edit grid). */
    editSel: (bits: number[]) => {
      if (editPiece < 0) return false;
      if (pieces[editPiece]?.kind === "ramp") bits = bits.map((b) => (b >= 10 ? b - 10 : ((b >> 1) * 6 + (b & 1) * 2)));
      for (const b of bits) {
        if (!(editMask & (1 << b))) editOrder.push(b);
        editMask |= 1 << b;
      }
      dirty = true;
      return true;
    },
    wheelReset: () => resetAimedEdit(),
    emote: (id: string) => playEmote(id),
    stairRamps: () => (island ? island.ramps.filter((r) => !r.seg && r.y1 - r.y0 > 2 && Math.min(r.maxX - r.minX, r.maxZ - r.minZ) < 1.8) : []),
    wallPanels: () => {
      if (!island) return [];
      const seen = new Set<unknown>();
      const out: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number; dead: number; parts: number }[] = [];
      for (const b of island.boxes) {
        const g = b.wall;
        if (!g || seen.has(g)) continue;
        seen.add(g);
        out.push({ minX: g.minX, minY: g.minY, minZ: g.minZ, maxX: g.maxX, maxY: g.maxY, maxZ: g.maxZ, dead: g.parts.filter((q) => q.dead).length, parts: g.parts.length });
        if (out.length > 4000) break;
      }
      return out;
    },
    bridges: () => (island ? island.ramps.filter((r) => r.seg).map((r) => ({ ...r.seg!, y0: r.y0, y1: r.y1 })) : []),
    placeCar: (i: number, x: number, z: number, yaw: number) => {
      const v = vehicles[i];
      if (!v) return false;
      v.x = x;
      v.z = z;
      v.yaw = yaw;
      v.y = surfaceAt(x, z, 50, false);
      v.speed = 0;
      v.vy = 0;
      return true;
    },
    surf: (x: number, z: number, feet: number) => surfaceAt(x, z, feet, false),
    carInfo: (i: number) => {
      const v = vehicles[i];
      return v ? { x: v.x, y: v.y, z: v.z, speed: v.speed, g: surfaceAt(v.x, v.z, v.y + 1.1, false) } : null;
    },
    editTarget: () => {
      const i = pieceAimed(true);
      return i >= 0 ? pieces[i]!.kind : null;
    },
    /** Test-only: put a finished piece of yours at an exact grid spot. */
    clearBuilds: () => {
      if (editPiece >= 0) leaveEdit();
      pieces.length = 0;
      piecesVer++;
      dirty = true;
    },
    putPiece: (kind: BuildKind, ix: number, iz: number, rot: number, base: number, mask?: number, mat?: BuildMat) => {
      const ok = tryPlace(kind, ix, iz, rot, 0, player.team, base, true, mat ?? "wood");
      const pc = pieces[pieces.length - 1];
      if (ok && pc) {
        pc.buildT = 0;
        if (mask !== undefined) {
          pc.mask = mask;
          syncDoors(pc);
        }
      }
      dirty = true;
      return ok;
    },
    place: (kind?: BuildKind) => {
      if (kind) buildKind = kind;
      const sp = placement();
      return sp ? { ix: sp.ix, iz: sp.iz, base: sp.base, rot: sp.rot, ok: sp.ok, why: sp.why } : null;
    },
    /** Tests: like advance, with a chosen step (frame rate), e.g. 1 / 240. */
    advanceStep: (seconds: number, step: number) => {
      const st = opts.getSettings();
      let t = performance.now() / 1000;
      for (let i = 0; i < Math.round(seconds / step); i++) {
        if (paused || ended) break;
        simulate(step, st);
        t += step;
        syncVisuals(step, t);
        updateCamera(step);
      }
    },
    /** Tests: run frames of a given length (s) and report where the player's head is on screen after each. */
    frames: (n: number, step = 1 / 60) => {
      const st = opts.getSettings();
      let t = performance.now() / 1000;
      const out: number[][] = [];
      for (let i = 0; i < n; i++) {
        simulate(step, st);
        t += step;
        syncVisuals(step, t);
        updateCamera(step);
        camera.updateMatrixWorld();
        const hb = playerRig.bones.head ?? playerRig.group;
        hb.updateWorldMatrix(true, false);
        const v = hb.getWorldPosition(new THREE.Vector3()).project(camera);
        const hip = (playerRig.bones.hips ?? playerRig.group).getWorldPosition(new THREE.Vector3()).project(camera);
        const hand = (playerRig.bones.handL ?? playerRig.group).getWorldPosition(new THREE.Vector3()).project(camera);
        const foot = (playerRig.bones.footR ?? playerRig.group).getWorldPosition(new THREE.Vector3()).project(camera);
        const r3 = (n: number) => Math.round(n * 1000) / 1000;
        out.push([r3(v.x), r3(v.y), r3(hip.x), r3(hip.y), Math.round(player.y * 10) / 10, r3(hand.x), r3(hand.y), r3(foot.x), r3(foot.y)]);
      }
      return out;
    },
    advance: (seconds: number) => {
      const st = opts.getSettings();
      let t = performance.now() / 1000;
      for (let i = 0; i < Math.round(seconds / 0.05); i++) {
        if (paused || ended) break;
        simulate(0.05, st);
        t += 0.05;
        syncVisuals(0.05, t);
        updateCamera(0.05);
      }
    },
    /** Tests: where some props of one kind are (rocks, trees, cars). */
    poi: (name: string) => island?.pois.find((p) => p.name === name) ?? null,
    props: (kind: string) => (island?.harvest ?? []).filter((h) => h.kind === kind).slice(0, 6).map((h) => ({ x: h.x, y: h.y, z: h.z })),
    /** Tests: put the player exactly at (x, y, z), in the air if that's where it is. */
    setPos: (x: number, y: number, z: number) => {
      drop = null;
      player.x = x;
      player.y = y;
      player.z = z;
      player.vy = 0;
      player.grounded = false;
    },
    /** Tests: how far each foot's sole is above (+) or inside (-) the surface under it, and the body lift. */
    feet: () => {
      const st = footState.get(playerRig);
      const res: number[] = [];
      playerRig.group.updateMatrixWorld(true);
      for (const f of [playerRig.bones.footL, playerRig.bones.footR]) {
        if (!f) continue;
        f.getWorldPosition(_footP);
        res.push(Math.round((_footP.y - (st?.sole ?? 0.09) - surfaceAt(_footP.x, _footP.z, player.y)) * 100) / 100);
      }
      return { gap: res, lift: Math.round((st?.lift ?? 0) * 100) / 100, sole: Math.round((st?.sole ?? 0) * 100) / 100 };
    },
    /** Tests: what the edit crosshair ray passes through (builds hit, in order, with the hit points). */
    aimHits: () => {
      viewRay(_rayO, _rayD);
      raycaster.set(_v2.copy(_rayO), _v1.copy(_rayD));
      raycaster.near = 0;
      raycaster.far = 18;
      return raycaster
        .intersectObjects(buildMeshes.filter((m) => m.count > 0 && m.visible), false)
        .map((h) => {
          const i = pieceFromIntersect(h);
          const q = i >= 0 ? pieces[i] : null;
          return q ? `${q.kind}@(${h.point.x.toFixed(2)},${h.point.y.toFixed(2)},${h.point.z.toFixed(2)})` : "?";
        })
        .slice(0, 3)
        .join(" ");
    },
    /** Video capture: stop (or restart) the real-time loop. */
    film: (on: boolean) => {
      filmMode = on;
      filmClock = performance.now();
    },
    /** Video capture: move the game on one frame (dt seconds), draw it and return the picture as a JPEG data URL. */
    filmStep: (dt = 1 / 30, quality = 0.92, draw = true) => {
      filmClock += dt * 1000;
      last = filmClock - dt * 1000;
      filmSkipDraw = !draw;
      frameBody(filmClock);
      filmSkipDraw = false;
      return draw ? renderer.domElement.toDataURL("image/jpeg", quality) : "";
    },
    /** Screenshots: hide the storm wall (promo pictures of the island). */
    hideStorm: (on: boolean) => {
      stormMesh.visible = !on && mode.storm;
    },
    /** Throws you (tests: a launch or a bad push trying to get out of Box Fight's hall). */
    push: (vx: number, vy: number, vz: number) => {
      player.vx = vx;
      player.vy = vy;
      player.vz = vz;
      player.grounded = false;
    },
    teleport: (x: number, z: number, y?: number) => {
      drop = null;
      player.x = x;
      player.z = z;
      player.y = surfaceAt(x, z, y ?? 200);
      player.vy = 0;
    },
    god: (on: boolean) => {
      godMode = on;
    },
    freezeBots: (on: boolean) => {
      botsFrozen = on;
    },
    /** HUD test helper: fill the hotbar, show a hit from a direction, an elimination pop and feed lines. */
    hudFx: (o: { give?: number[]; hurtFrom?: [number, number]; elim?: string; feed?: string[]; mats?: number }) => {
      if (o.mats !== undefined) mats.wood = mats.brick = mats.metal = o.mats;
      if (o.give) o.give.forEach((r, i) => {
        if (i > 0 && i < 6 && r >= 0) {
          invOwned[i] = true;
          invRarity[i] = r;
        }
      });
      if (o.hurtFrom) {
        const g = godMode;
        godMode = false;
        hurtPlayer(12, "test", { x: player.x + o.hurtFrom[0], z: player.z + o.hurtFrom[1] });
        godMode = g;
      }
      if (o.elim) {
        elims++;
        elimPop = { name: o.elim, life: 2.6 };
        pushFeed(`You eliminated ${o.elim}`);
      }
      for (const f of o.feed ?? []) pushFeed(f);
    },
    heightAt: (x: number, z: number) => groundHeight(x, z),
    /** Tests: the top of the builds / ground under (x, z), searching down from y. */
    topAt: (x: number, z: number, y = 40) => surfaceAt(x, z, y, true),
    /** Tests: reset piece i's edit, as the reset key does. */
    resetPiece: (i: number) => (pieces[i] ? restoreFull(pieces[i]!) : false),
    /** Tests: break piece i (as if shot to pieces). */
    breakPiece: (i: number) => {
      const pc = pieces[i];
      if (pc) hitPiece(pc, pc.hp + 1);
    },
    /** Tests: lay one of each item out in front of the player; returns the nearest ammo box. */
    lootShowcase: () => {
      const items: Item[] = [
        { t: "shield", n: 50 },
        { t: "shield", n: 25 },
        { t: "medkit", n: 1 },
        { t: "heal", n: 3 },
        { t: "ammo", ammo: "ar", n: 30 },
        { t: "ammo", ammo: "smg", n: 30 },
        { t: "ammo", ammo: "shotgun", n: 10 },
        { t: "ammo", ammo: "sniper", n: 6 },
      ];
      const fx = -Math.sin(camYaw);
      const fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw);
      const rz = -Math.sin(camYaw);
      items.forEach((it, i) => {
        const u = (i % 4) - 1.5;
        const w = 3 + Math.floor(i / 4) * 1.4;
        const x = player.x + fx * w + rx * u * 1.1;
        const z = player.z + fz * w + rz * u * 1.1;
        spillItem(x, surfaceAt(x, z, player.y + 1), z, it);
      });
      let best: LootItem | null = null;
      let bd = 1e9;
      for (const li of lootItems) {
        if (li.spot.kind !== "ammo" || li.open) continue;
        const d = Math.hypot(li.spot.x - player.x, li.spot.z - player.z);
        if (d < bd) {
          bd = d;
          best = li;
        }
      }
      return best ? { x: best.spot.x, y: best.spot.y, z: best.spot.z, yaw: best.spot.yaw } : null;
    },
    /** Tests: what a pickaxe swing would hit (box size, health, whether it can break). */
    meleeProbe: () => {
      const fx = -Math.sin(camYaw);
      const fz = -Math.cos(camYaw);
      const h = queryShot(player.x, player.y + 1.2, player.z, fx, 0, fz, 2.6, 0);
      if (!h) return null;
      const b = h.kind === "ground" ? h.box : null;
      return { kind: h.kind, t: Math.round(h.t * 10) / 10, box: b ? { w: +(b.maxX - b.minX).toFixed(2), h: +(b.maxY - b.minY).toFixed(2), d: +(b.maxZ - b.minZ).toFixed(2), mat: b.mat, dead: !!b.dead, hp: worldHp.get(b) ?? null, breakable: breakable(b) } : null };
    },
    /** Tests: what a shot straight down the crosshair would hit first. */
    aimHit: () => {
      camera.getWorldDirection(_v1);
      const o = camera.position.clone();
      o.addScaledVector(_v1, Math.max(0, o.distanceTo(_v3.set(player.x, player.y + 1.4, player.z)) - 0.2));
      const h = queryShot(o.x, o.y, o.z, _v1.x, _v1.y, _v1.z, 120, 0);
      return h ? { kind: h.kind, t: Math.round(h.t * 10) / 10, index: h.kind === "build" ? h.index : -1 } : null;
    },
    /** Tests: leave the spawn island now. */
    skipPregame: () => {
      if (preT > 0) launchBus();
    },
    /** Build ground test: how far the terrain rises above each piece's base inside its footprint. */
    /** Fill an area with builds and time the build pipeline (ms per call). */
    perfBuild: (n = 200) => {
      const kinds: BuildKind[] = ["wall", "floor", "ramp", "pyramid"];
      const px = Math.floor(player.x / CELL);
      const pz = Math.floor(player.z / CELL);
      let k = 0;
      for (let r = 1; r < 12 && pieces.length < n; r++)
        for (let i = -r; i <= r && pieces.length < n; i++)
          for (const [x, z] of [
            [px + i, pz - r],
            [px + i, pz + r],
          ] as const) {
            const kind = kinds[k++ % 4]!;
            const g = Math.max(0, groundFit(kind, x, z, k & 3));
            tryPlace(kind, x, z, k & 3, 0, player.team, g, true);
            const pc = pieces[pieces.length - 1];
            if (pc) pc.buildT = 0;
          }
      const t0 = performance.now();
      for (let i = 0; i < 20; i++) {
        dirty = true;
        collSig = NaN;
        rebuild();
      }
      const t1 = performance.now();
      for (let i = 0; i < 20; i++) {
        dirty = true;
        rebuild();
      }
      const t2 = performance.now();
      const was = buildKind;
      buildKind = "wall";
      for (let i = 0; i < 50; i++) placement();
      const t3 = performance.now();
      for (let i = 0; i < 50; i++) surfaceAt(player.x + (i % 7), player.z, player.y + 1);
      const t4 = performance.now();
      buildKind = was;
      return { pieces: pieces.length, rebuildColl: (t1 - t0) / 20, rebuild: (t2 - t1) / 20, placement: (t3 - t2) / 50, surface: (t4 - t3) / 50 };
    },
    buildProbe: () =>
      pieces.map((p) => {
        let hi = -Infinity;
        for (let i = 0; i <= 4; i++)
          for (let j = 0; j <= 4; j++) {
            let x = (p.ix + 0.04 + (i / 4) * 0.92) * CELL;
            let z = (p.iz + 0.04 + (j / 4) * 0.92) * CELL;
            if (p.kind === "wall") {
              const yaw = p.rot * (Math.PI / 2);
              const lz = -CELL / 2 + TH / 2;
              const lx = (i / 4 - 0.5) * CELL * 0.92;
              x = (p.ix + 0.5) * CELL + lz * Math.sin(yaw) + lx * Math.cos(yaw);
              z = (p.iz + 0.5) * CELL + lz * Math.cos(yaw) - lx * Math.sin(yaw);
            }
            hi = Math.max(hi, groundHeight(x, z));
          }
        return { k: p.kind, ix: p.ix, iz: p.iz, rot: p.rot, m: p.mask, st: p.stair?.map((q) => q.t), base: Math.round(p.base * 100) / 100, pen: Math.round((hi - p.base) * 100) / 100 };
      }),
    /** Car ground test: how far the ground pokes above each car's tyre plane anywhere under the car. */
    vehProbe: () =>
      vehicles.map((v) => {
        const tp = Math.tan(v.pitch);
        const tr = Math.tan(v.roll);
        const fx = Math.sin(v.yaw);
        const fz = Math.cos(v.yaw);
        const rx = Math.cos(v.yaw);
        const rz = -Math.sin(v.yaw);
        let pen = -9;
        let penG = -9;
        for (let i = -4; i <= 4; i++)
          for (let k = -6; k <= 6; k++) {
            const u = (i / 4) * v.hw * 0.9;
            const w = (k / 6) * v.hl * 0.97;
            const px = v.x + rx * u + fx * w;
            const pz = v.z + rz * u + fz * w;
            const gy = surfaceAt(px, pz, v.y + 1.1, false);
            pen = Math.max(pen, gy - (v.y + w * tp + u * tr));
            penG = Math.max(penG, groundHeight(px, pz) - (v.y + w * tp + u * tr));
          }
        return { m: v.model, x: Math.round(v.x), z: Math.round(v.z), pen: Math.round(pen * 100) / 100, penG: Math.round(penG * 100) / 100, pitch: Math.round(v.pitch * 100) / 100, roll: Math.round(v.roll * 100) / 100 };
      }),
    drive: (i: number | null) => {
      if (i == null) exitVehicle();
      else if (vehicles[i]) enterVehicle(vehicles[i]!);
    },
    /** Tests (duos): teams, knocked and revive state. */
    netInfo: () => ({
      on: !!net,
      host: isHost,
      me: { x: r2(player.x), y: r2(player.y), z: r2(player.z), hp: Math.round(player.hp), sh: Math.round(player.shield), alive: player.alive, knocked: player.knocked, team: player.team, drop },
      humans: [...netHumans.values()].map((a) => ({ n: a.name, x: r2(a.x), y: r2(a.y), z: r2(a.z), hp: a.hp, alive: a.alive, team: a.team, drop: a.drop ?? null, gun: a.gun ?? null })),
      bots: actors.filter((a) => !a.net).map((a) => ({ id: a.id, n: a.name, x: Math.round(a.x), z: Math.round(a.z), alive: a.alive, ctl: !!a.ctl, team: a.team, hp: Math.round(a.hp) })),
      pieces: pieces.map((p) => `${p.uid}:${p.kind}:${p.ix},${p.iz}:${p.mask}:${Math.round(p.hp)}`),
      loot: lootItems.filter((l) => l.open).map((l) => l.uid),
      lootN: lootItems.length,
      storm: [r2(stormX), r2(stormZ), r2(stormR), brStage, brPhase],
      preT: r2(preT),
      feed: feed.map((f) => f.text),
      elims,
      duel: duel ? { ...duel } : null,
    }),
    give: (it: Item) => grantPlayer(it),
    /** Put an item on the floor next to you (testing pickups). */
    spillHere: (it: Item, dx = 0.8, dz = 0) => !!spillItem(player.x + dx, player.y, player.z + dz, it),
    inv: () => ({ order: [...hotOrder], owned: [...invOwned], rarity: [...invRarity], slot, heals, medkits, minis, bigPots, mats: { ...mats }, reserve: { ...reserve }, prompt: lootPrompt, floor: lootItems.filter((l) => !l.open && l.item && Math.hypot(l.spot.x - player.x, l.spot.z - player.z) < 4).map((l) => JSON.stringify(l.item)) }),
    killMe: (src = "Test") => {
      const g = godMode;
      godMode = false;
      playerDies(src);
      godMode = g;
    },
    spill: (it: Item, dx: number, dz: number) => {
      const li = spillItem(player.x + dx, player.y, player.z + dz, it);
      if (li) li.fly = undefined;
      return !!li;
    },
    pockets: () => ({ minis, bigPots, medkits, heals, shield: player.shield, hp: player.hp, slot, owned: [...invOwned], prompt: lootPrompt, healT }),
    setShield: (n: number, hp?: number) => {
      player.shield = n;
      if (hp !== undefined) player.hp = hp;
    },
    squad: () => ({
      squads,
      me: { team: player.team, alive: player.alive, knocked: player.knocked, knockHp: Math.round(player.knockHp), hp: Math.round(player.hp), reviveT: Math.round(player.reviveT * 10) / 10, x: Math.round(player.x), z: Math.round(player.z) },
      bots: actors.map((a) => ({ id: a.id, n: a.name, team: a.team, alive: a.alive, knocked: !!a.knocked, knockHp: Math.round(a.knockHp ?? 0), hp: Math.round(a.hp), x: Math.round(a.x), z: Math.round(a.z), drop: a.drop ?? null })),
      ended,
      feed: feed.map((f) => f.text),
    }),
    spec: () => ({ spectating, target: specTarget?.name ?? null, ended, alive: player.alive, cam: camera.position.toArray().map((v) => Math.round(v)), t: specTarget ? [Math.round(specTarget.x), Math.round(specTarget.z)] : null }),
    specNext: () => spectateNext(),
    perf: () => {
      const names = ["sim", "visuals", "ghost", "render", "hud"];
      const out: Record<string, string> = {};
      names.forEach((n, i) => {
        const v = perfLog.map((r) => r[i]!).sort((a, b) => a - b);
        if (!v.length) return;
        out[n] = `avg ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} p95 ${v[Math.floor(v.length * 0.95)]!.toFixed(2)} max ${v[v.length - 1]!.toFixed(2)}`;
      });
      perfLog.length = 0;
      return out;
    },
    meleeLog: () => meleeLog,
    patchInfo: () => ({ broken: brokenPanels.size, patches: [...patches.values()].map((p) => ({ mat: p.mat, hp: Math.round(p.hp), size: [r2(p.g.maxX - p.g.minX), r2(p.g.maxY - p.g.minY), r2(p.g.maxZ - p.g.minZ)], dead: p.g.parts.filter((q) => q.dead).length })), target: (() => { const g = patchTarget(); return g ? [r2(g.minX), r2(g.minY), r2(g.minZ), r2(g.maxX), r2(g.maxY), r2(g.maxZ)] : null; })() }),
    sceneStats: () => {
      const rows: { n: string; tris: number; inst: number; vis: boolean; cast: boolean }[] = [];
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const g = m.geometry as THREE.BufferGeometry;
        const tris = (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
        const inst = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1;
        let path = m.name || "?";
        let q: THREE.Object3D | null = m.parent;
        let vis = m.visible;
        while (q && q !== scene) {
          if (!q.visible) vis = false;
          path = (q.name || "g") + "/" + path;
          q = q.parent;
        }
        rows.push({ n: path.slice(-60) + ` [${Math.round(tris)}${m.userData.lo ? " lod" : ""}${(m.material as THREE.Material).name ? " " + (m.material as THREE.Material).name : ""} ${(m.material as THREE.Material).type}]`, tris: Math.round(tris * inst), inst, vis, cast: m.castShadow });
      });
      return rows.filter((r) => r.vis).sort((a, b) => b.tris - a.tris);
    },
    renderInfo: () => ({ programs: renderer.info.programs?.length ?? -1, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, far: camera.far, fog: Math.round((scene.fog as THREE.Fog).far), shadows: renderer.shadowMap.enabled }),
    holeAim: () => {
      viewRay(_rayO, _rayD);
      return { hole: holeAimed(), info: { o: _rayO.toArray(), d: _rayD.toArray() }, yaw: camYaw, pitch: camPitch };
    },
    placeWhy: () => {
      placeDebug = {};
      placement();
      const r = placeDebug;
      placeDebug = null;
      return r;
    },
    hurtMe: (n: number, src = "Test") => {
      const g = godMode;
      godMode = false;
      hurtPlayer(n, src);
      godMode = g;
    },
    hurtBot: (id: number, n: number, byPlayer = false) => {
      const a = actors.find((x) => x.id === id);
      if (a) hurtActor(a, n, false, byPlayer, "Test");
    },
    royale: () => ({
      drop,
      pois: (island?.pois ?? []).map((q) => ({ n: q.name, x: Math.round(q.x), z: Math.round(q.z) })),
      driving: driving ? { i: vehicles.indexOf(driving), x: Math.round(driving.x * 10) / 10, y: Math.round(driving.y * 10) / 10, z: Math.round(driving.z * 10) / 10, yaw: Math.round(driving.yaw * 100) / 100, speed: Math.round(driving.speed * 10) / 10, hp: Math.round(driving.hp) } : null,
      vehicles: vehicles.map((v) => ({ m: v.model, x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10, z: Math.round(v.z * 10) / 10, yaw: Math.round(v.yaw * 100) / 100, alive: v.alive, hp: Math.round(v.hp), d: Math.round(Math.hypot(v.x - player.x, v.z - player.z)) })),
      busT: Math.round(bus.t * 10) / 10,
      busDur: Math.round(bus.dur * 10) / 10,
      storm: { stage: brStage, phase: brPhase, r: Math.round(stormR), x: Math.round(stormX), z: Math.round(stormZ), next: [Math.round(toX), Math.round(toZ), toR] },
      player: { x: Math.round(player.x), y: Math.round(player.y * 10) / 10, z: Math.round(player.z), hp: Math.round(player.hp), shield: player.shield, owned: [...invOwned], rarity: [...invRarity], slot, heals, mats: { ...mats }, reserve: { ...reserve }, mag: { ...mag } },
      bots: actors.map((a) => ({ n: a.name, alive: a.alive, drop: a.drop ?? null, x: Math.round(a.x), y: Math.round(a.y), z: Math.round(a.z), hp: Math.round(a.hp), sh: a.shield, gun: a.gun ?? null, r: a.rarity ?? 0, foe: a.foe ?? -1, loot: a.lootI ?? -1 })),
      nearChest: lootItems
        .filter((l) => !l.open && l.spot.kind === "chest")
        .map((l) => ({ x: Math.round(l.spot.x * 10) / 10, y: Math.round(l.spot.y * 10) / 10, z: Math.round(l.spot.z * 10) / 10, yaw: l.spot.yaw, out: !l.spot.inside, d: Math.round(Math.hypot(l.spot.x - player.x, l.spot.z - player.z)) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, 3),
      nearHarvest: (island?.harvest ?? [])
        .filter((h) => h.alive)
        .map((h) => ({ kind: h.kind, x: h.x, y: h.y, z: h.z, r: h.r, hp: h.hp, d: Math.hypot(h.x - player.x, h.z - player.z) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, 4),
      weak: weak.key ? { x: weak.x, y: weak.y, z: weak.z, aim: aimOnWeak(weak.key), life: weak.life, alive: (weak.key as { alive?: boolean }).alive } : null,
      outChest: lootItems
        .filter((l) => !l.open && l.spot.kind === "chest" && !l.spot.inside)
        .map((l) => ({ x: l.spot.x, y: l.spot.y, z: l.spot.z, yaw: l.spot.yaw }))
        .slice(0, 3),
      floorGuns: lootItems
        .filter((l) => !l.open && l.item?.t === "gun")
        .map((l) => ({ x: l.spot.x, y: l.spot.y, z: l.spot.z, r: (l.item as { r: number }).r, slot: (l.item as { slot: number }).slot }))
        .slice(0, 40),
      doors: (island?.doors ?? [])
        .map((d, i) => ({ i, x: Math.round(d.cx * 10) / 10, y: Math.round(d.y * 10) / 10, z: Math.round(d.cz * 10) / 10, open: d.open, d: Math.round(Math.hypot(d.cx - player.x, d.cz - player.z)) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, 3),
      glassBroken: island ? island.boxes.filter((b) => b.glass && b.dead).length : 0,
      lootOpen: lootItems.filter((l) => l.open).length,
      lootTotal: lootItems.length,
      elims,
      ended,
      feed: feed.map((f) => f.text),
    }),
    getDebug: () => ({
      cam: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
      hp: Math.round(player.hp),
      duel: duel ? { ...duel, rival: actors.filter((a) => a.duelAI).map((a) => ({ x: Math.round(a.x), y: Math.round(a.y * 10) / 10, z: Math.round(a.z), hp: Math.round(a.hp), sh: Math.round(a.shield), gun: a.gun, climbing: a.duelAI!.climbing, box: Math.round(a.duelAI!.boxT * 10) / 10 })) } : null,
      x: player.x,
      y: player.y,
      z: player.z,
      vy: player.vy,
      hspeed: Math.hypot(player.vx, player.vz),
      grounded: player.grounded,
      sprinting,
      tac: tacT,
      holstered: holstered(),
      weaponShown: playerRig.weapon.visible,
      slide: player.slide,
      padFire: opts.pad.fire,
      buildLocked: !!duel && (duel.freeze > 0 || duel.over > 0),
      spot: placement(),
      camYaw,
      camPitch,
      wood: mats.wood,
      mats: { ...mats },
      curMat,
      buildKind,
      slot,
      editPiece,
      editMask,
      pieces: pieces.map((p) => ({ k: p.kind, ix: p.ix, iy: p.iy, iz: p.iz, rot: p.rot, base: Math.round(p.base * 100) / 100, mask: p.mask, stair: p.stair ? p.stair.map((g) => g.t).join("") : undefined, mat: p.mat, hp: Math.round(p.hp), max: p.max, buildT: Math.round(p.buildT * 100) / 100 })),
    }),
    getAnim: () => {
      const leg = playerRig.bones.legL;
      const e = leg ? new THREE.Euler().setFromQuaternion(leg.quaternion, leg.rotation.order) : null;
      const act = playerRig.actions[playerRig.current];
      return {
        clip: playerRig.current,
        armed: playerRig.armed,
        speed: Math.hypot(player.vx, player.vz),
        grounded: player.grounded,
        legX: e ? Math.round((e.x * 180) / Math.PI) : null,
        hands: (() => {
          const bb = playerRig.bones;
          const w = (o: THREE.Object3D | null) => (o ? o.getWorldPosition(new THREE.Vector3()).toArray().map((v) => Math.round(v * 100) / 100) : null);
          return { L: w(bb.handL), R: w(bb.handR), tip: (playerRig.group.userData.pickA as THREE.Vector3 | undefined)?.toArray().map((v) => Math.round(v * 100) / 100) ?? null };
        })(),
        palm: (() => {
          // which way the curled fingertips moved relative to each wrist's own axes (finds the palm side)
          const out: Record<string, number[]> = {};
          for (const side of ["L", "R"] as const) {
            const w = playerRig.group.getObjectByName(`Wrist${side}`);
            const tip = playerRig.group.getObjectByName(`Middle4${side}`) ?? playerRig.group.getObjectByName(`Middle3${side}`);
            if (!w || !tip) continue;
            playerRig.group.updateWorldMatrix(true, true);
            const wp = w.getWorldPosition(new THREE.Vector3());
            const tp = tip.getWorldPosition(new THREE.Vector3());
            const inv = new THREE.Matrix4().copy(w.matrixWorld).invert();
            const local = tp.clone().applyMatrix4(inv);
            local.normalize(); out[side] = [...local.toArray().map((v) => Math.round(v * 100) / 100), Math.round(wp.distanceTo(tp) * 100) / 100];
          }
          return out;
        })(),
        thighL: (() => {
          const bb = playerRig.bones;
          if (!bb.legL || !bb.kneeL) return null;
          playerRig.group.updateWorldMatrix(true, true);
          const a = bb.legL.getWorldPosition(new THREE.Vector3());
          const c = bb.kneeL.getWorldPosition(new THREE.Vector3());
          playerRig.group.worldToLocal(a);
          playerRig.group.worldToLocal(c);
          return c.sub(a).normalize().toArray().map((v) => Math.round(v * 100) / 100);
        })(),
        weight: act ? Math.round(act.getEffectiveWeight() * 100) / 100 : null,
        clips: Object.keys(playerRig.actions),
      };
    },
    build(kind: "wall" | "floor" | "ramp" | "pyramid" | null) {
      buildKind = kind;
      editPiece = -1;
      if (!kind) return null;
      // (a fresh click: the pieces of the last click don't count as "just placed")
      holdPlaced.clear();
      const spot = placement();
      placePlayerBuild();
      return spot;
    },
    getGun: () => {
      const w = playerRig.weapon;
      w.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion();
      w.getWorldQuaternion(q);
      const basis = new THREE.Matrix4().makeRotationFromQuaternion(q);
      const barrel = new THREE.Vector3();
      const up = new THREE.Vector3();
      const side = new THREE.Vector3();
      basis.extractBasis(side, up, barrel);
      const pos = new THREE.Vector3();
      w.getWorldPosition(pos);
      const sc = new THREE.Vector3();
      w.getWorldScale(sc);
      camera.getWorldDirection(_gunDir);
      const aim = camera.position.clone().addScaledVector(_gunDir, 48).sub(pos);
      if (aim.lengthSq() > 1e-6) aim.normalize();
      const flip = weaponKind() === "pick";
      const pointed = flip ? barrel.clone().negate() : barrel;
      return {
        pos: pos.toArray().map((n) => Math.round(n * 100) / 100),
        barrel: pointed.toArray().map((n) => Math.round(n * 100) / 100),
        up: up.toArray().map((n) => Math.round(n * 100) / 100),
        aim: aim.toArray().map((n) => Math.round(n * 100) / 100),
        dot: Math.round(pointed.dot(aim) * 1000) / 1000,
        scale: Math.round(sc.x * 1000) / 1000,
        clip: playerRig.current,
      };
    },
  };

  rebuild();
  // compile every shader up front (hidden far-LOD chunks, loot, ghosts and all) so nothing stalls the
  // first time it comes into view mid-match
  try {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    renderer.compile(scene, camera);
    for (const o of hidden) o.visible = false;
  } catch {
    /* compiling early is only a head start */
  }
  opts.onHud(sampleHud());
  raf = requestAnimationFrame(frame);

  const wasPad = { wall: false, floor: false, ramp: false, roof: false, edit: false, material: false };

  return {
    /** Backpack: swap two hotbar positions (1..5; the pickaxe stays put). */
    /** Free Build: knock every build down (from the pause menu). */
    clearBuilds() {
      if (editPiece >= 0) leaveEdit();
      pieces.length = 0;
      piecesVer++;
      dirty = true;
      say("Builds cleared");
    },
    /** Backpack: drop a gun (by item: 1 AR .. 4 sniper). */
    dropItem(item: number) {
      dropHeld(item);
    },
    swapSlots(a: number, b: number) {
      if (a < 1 || b < 1 || a > 5 || b > 5 || a === b) return;
      const t = hotOrder[a]!;
      hotOrder[a] = hotOrder[b]!;
      hotOrder[b] = t;
      audio.play("ui");
    },
    setEmotes(open: boolean) {
      if (open && drop === "bus") {
        thankDriver();
        return;
      }
      setEmoteWheel(open);
      if (!open && !matchMedia("(pointer: coarse)").matches) lockPointer(canvas);
    },
    playEmote(id: string) {
      playEmote(id);
    },
    setBag(open: boolean) {
      setBag(open);
      if (!open && !matchMedia("(pointer: coarse)").matches) lockPointer(canvas);
    },
    /** The chat box opened / closed (closing puts the mouse back into the game). */
    setChat(open: boolean) {
      setChatting(open);
      if (!open && !paused && !ended && !matchMedia("(pointer: coarse)").matches) lockPointer(canvas);
    },
    spectateNext() {
      spectateNext();
    },
    setPaused(p: boolean) {
      paused = p;
      if (!p) {
        last = performance.now();
        keys.clear();
      }
    },
    dispose() {
      netUnsub?.();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContext);
      canvas.removeEventListener("click", onLockClick);
      document.removeEventListener("pointerlockchange", onLockChange);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      audio.dispose();
      woodMap.dispose();
      island?.dispose();
      for (const m of buildMeshes) {
        const mt = m.material as THREE.MeshLambertMaterial;
        mt.map?.dispose();
        mt.dispose();
      }
      grassMap.dispose();
      sandMap.dispose();
      renderer.dispose();
      if (window.__controlsTest && window.__controlsTest.getYaw === prevProbe?.getYaw) {
        /* keep */
      }
      if (prevProbe) window.__controlsTest = prevProbe;
      else delete window.__controlsTest;
    },
  };
}

declare global {
  interface Window {
    __controlsTest?: {
      /** More test-only hooks (squads, items, online). */
      [extra: string]: unknown;
      getYaw: () => number;
      getSpeed: () => number;
      setKeys: (codes: string[]) => void;
      setLook?: (yaw: number, pitch: number) => void;
      setFire?: (down: boolean) => void;
      setAim?: (down: boolean) => void;
      setSlot?: (n: number) => void;
      swing?: () => void;
      heightAt?: (x: number, z: number) => number;
      topAt?: (x: number, z: number, y?: number) => number;
      resetPiece?: (i: number) => boolean;
      skipPregame?: () => void;
      push?: (vx: number, vy: number, vz: number) => void;
      perfBuild?: (n?: number) => Record<string, number>;
      editSel?: (bits: number[]) => boolean;
      wheelReset?: () => boolean;
      emote?: (id: string) => boolean;
      bridges?: () => unknown[];
      wallPanels?: () => { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number; dead: number; parts: number }[];
      stairRamps?: () => unknown[];
      placeCar?: (i: number, x: number, z: number, yaw: number) => boolean;
      carInfo?: (i: number) => unknown;
      surf?: (x: number, z: number, feet: number) => number;
      editTarget?: () => string | null;
      place?: (kind?: BuildKind) => unknown;
      putPiece?: (kind: BuildKind, ix: number, iz: number, rot: number, base: number, mask?: number, mat?: BuildMat) => boolean;
      clearBuilds?: () => void;
      buildProbe?: () => { k: string; ix: number; iz: number; rot: number; m: number; st?: number[]; base: number; pen: number }[];
      breakPiece?: (i: number) => void;
      freezeBots?: (on: boolean) => void;
      meleeProbe?: () => unknown;
      lootShowcase?: () => unknown;
      aimHit?: () => unknown;
      vehProbe?: () => { m: string; x: number; z: number; pen: number; penG: number; pitch: number; roll: number }[];
      hudFx?: (o: { give?: number[]; hurtFrom?: [number, number]; elim?: string; feed?: string[]; mats?: number }) => void;
      hold?: (on: boolean) => void;
      editWith?: (bits: number[]) => boolean;
      edit?: () => void;
      getDebug?: () => unknown;
      getAnim?: () => unknown;
      getGun?: () => unknown;
      build?: (kind: "wall" | "floor" | "ramp" | "pyramid" | null) => unknown;
      /** Test-only: run the simulation forward without rendering. */
      advance?: (seconds: number) => void;
      advanceStep?: (seconds: number, step: number) => void;
      royale?: () => unknown;
      drive?: (i: number | null) => void;
      teleport?: (x: number, z: number, y?: number) => void;
      setPos?: (x: number, y: number, z: number) => void;
      props?: (kind: string) => { x: number; y: number; z: number }[];
      god?: (on: boolean) => void;
      /** Test-only: pin the camera (screenshots); pass null to release. */
      cam?: (v: [number, number, number, number, number, number] | null) => void;
      addChest?: (x: number, z: number, yaw: number, kind?: "chest" | "ammo") => void;
      stage?: (o: {
        freeze?: boolean;
        hidePlayer?: boolean;
        ferry?: [number, number, number, number] | null;
        bots?: { i: number; x: number; z: number; y?: number; yaw: number; gun: number; rarity: number; glide?: boolean }[];
        openNearestChest?: boolean;
      }) => void;
    };
  }
}
