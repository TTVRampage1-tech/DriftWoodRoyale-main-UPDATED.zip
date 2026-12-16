import { crazy } from "@/lib/crazygames";
import {
  DEFAULT_SETTINGS,
  RANK_LOSS_RP,
  rankReward,
  brTrophies,
  RANK_WIN_GEMS,
  RANK_WIN_GOLD,
  RANK_WIN_RP,
  rankOf,
  type Settings,
  SKINS,
  GEAR,
  PASS_PREMIUM_GOLD,
  PASS_TIERS,
  EMOTES,
  EMOTE_SLOTS,
  STICKERS,
  STICKER_SLOTS,
  emoteItemId,
  stickerItemId,
  levelFromXp,
  passTier,
  type Currency,
} from "@/game/core/content";

export type Stats = {
  wins: number;
  matches: number;
  elims: number;
  shots: number;
  hits: number;
  bestStreak: number;
  goldEarned: number;
};

export type Save = {
  version: 1;
  name: string;
  xp: number;
  gold: number;
  gems: number;
  skinId: string;
  pickaxeId: string;
  backpackId: string;
  gliderId: string;
  /** Battle pass tiers (0-based) whose reward was claimed. */
  passClaimed: number[];
  /** The Premium Pass has been unlocked (its tiers can be claimed). */
  passPremium?: boolean;
  /** Emotes and stickers on the emote wheel (up to EMOTE_SLOTS / STICKER_SLOTS); unset: the first ones owned. */
  emoteLoadout?: string[];
  stickerLoadout?: string[];
  owned: string[];
  redeemed: string[];
  modeId: string;
  /** Battle royale team size picked in the lobby. */
  squad?: "solo" | "duos";
  /** Ranked 1v1: rank points, and whether Play in 1v1 goes into ranked. */
  rp?: number;
  ranked?: boolean;
  /** Most trophies ever held (ranks reached stay unlocked on the Rank Rewards track), and ranks claimed. */
  bestRp?: number;
  rankClaimed?: number[];
  /** Ranked battle royale: its own trophies, best, rewards claimed, and whether Play in battle royale is ranked. */
  brRp?: number;
  brBestRp?: number;
  brRankClaimed?: number[];
  brRanked?: boolean;
  /** Box Fight against the rival bot (on by default; off looks for a real player). */
  boxBot?: boolean;
  settings: Settings;
  stats: Stats;
};

const KEY = "bb-save-v1";

function fresh(): Save {
  return {
    version: 1,
    name: "Builder",
    xp: 0,
    // everyone starts with nothing: gold and gems are earned (or bought)
    gold: 0,
    gems: 0,
    rp: 0,
    ranked: false,
    skinId: "chainline",
    pickaxeId: "stock",
    backpackId: "none-pack",
    gliderId: "glider",
    passClaimed: [],
    owned: [
      ...SKINS.filter((s) => s.ownedDefault).map((s) => s.id),
      ...GEAR.filter((g) => g.ownedDefault).map((g) => g.id),
    ],
    redeemed: [],
    modeId: "royale",
    settings: structuredClone(DEFAULT_SETTINGS),
    stats: { wins: 0, matches: 0, elims: 0, shots: 0, hits: 0, bestStreak: 0, goldEarned: 0 },
  };
}

let save: Save = fresh();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getSave(): Save {
  return save;
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Both copies of the save (this browser's, and the CrazyGames account's): the newer one wins. */
function readRaw(): Partial<Save> | null {
  const parse = (raw: string | null | undefined) => {
    try {
      return raw ? (JSON.parse(raw) as Partial<Save> & { savedAt?: number }) : null;
    } catch {
      return null;
    }
  };
  let local: (Partial<Save> & { savedAt?: number }) | null = null;
  try {
    local = parse(localStorage.getItem(KEY));
  } catch {
    /* storage blocked */
  }
  const cloud = crazy.hasData ? parse(crazy.dataGet(KEY)) : null;
  if (local && cloud) return (cloud.savedAt ?? 0) > (local.savedAt ?? 0) ? cloud : local;
  return local ?? cloud;
}

export function loadSave() {
  try {
    const parsed = readRaw();
    if (!parsed) return;
    const base = fresh();
    save = {
      ...base,
      ...parsed,
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
        binds: { ...base.settings.binds, ...(parsed.settings?.binds ?? {}) },
        padBinds: { ...base.settings.padBinds, ...(parsed.settings?.padBinds ?? {}) },
      },
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      owned: Array.isArray(parsed.owned) ? parsed.owned : base.owned,
      redeemed: Array.isArray(parsed.redeemed) ? parsed.redeemed : [],
      passClaimed: Array.isArray(parsed.passClaimed) ? parsed.passClaimed : [],
    };
    // items added after the save was made (e.g. the default glider)
    for (const g of GEAR) if (g.ownedDefault && !save.owned.includes(g.id)) save.owned = [...save.owned, g.id];
    // Ctrl+W closes the browser tab, so sprint moved off Ctrl (and crouch off Shift) once, for old saves;
    // a key the player picks themselves afterwards is never changed back
    const b = save.settings.binds;
    if (!(parsed as { bindsV?: number }).bindsV && b.sprint === "ControlLeft") {
      b.sprint = "ShiftLeft";
      if (b.crouch === "ShiftLeft") b.crouch = "KeyZ";
    }
  } catch {
    save = fresh();
  }
  emit();
}

function persist() {
  // (kept in this browser and, on CrazyGames, in the player's account: settings and key binds follow them)
  crazy.dataSet(KEY, JSON.stringify({ ...save, savedAt: Date.now(), bindsV: 2 }));
  emit();
}

export function patchSave(p: Partial<Save>) {
  save = { ...save, ...p };
  persist();
}

export function patchSettings(p: Partial<Settings>) {
  save = { ...save, settings: { ...save.settings, ...p } };
  persist();
}

export function setBind(action: keyof Settings["binds"], code: string) {
  save = {
    ...save,
    settings: { ...save.settings, binds: { ...save.settings.binds, [action]: code } },
  };
  persist();
}

export function setPadBind(action: keyof Settings["padBinds"], button: number) {
  save = {
    ...save,
    settings: { ...save.settings, padBinds: { ...save.settings.padBinds, [action]: button } },
  };
  persist();
}

export function resetPadBinds() {
  save = { ...save, settings: { ...save.settings, padBinds: { ...DEFAULT_SETTINGS.padBinds } } };
  persist();
}

export function resetBinds() {
  save = { ...save, settings: { ...save.settings, binds: { ...DEFAULT_SETTINGS.binds } } };
  persist();
}

export function owns(id: string) {
  return save.owned.includes(id);
}

export function buy(id: string, price: number, currency: Currency): string | null {
  if (owns(id)) return "Already owned";
  if (currency === "pass") return "Unlock it in the Battle Pass";
  if (currency === "gold" && save.gold < price) return "Not enough gold";
  if (currency === "gems" && save.gems < price) return "Not enough gems";
  save = {
    ...save,
    gold: currency === "gold" ? save.gold - price : save.gold,
    gems: currency === "gems" ? save.gems - price : save.gems,
    owned: [...save.owned, id],
  };
  persist();
  return null;
}

export function redeem(code: string): string {
  const key = code.trim().toUpperCase();
  if (!key) return "Enter a code";
  if (save.redeemed.includes(key)) return "Code already used";
  const table: Record<string, { gold?: number; gems?: number; item?: string }> = {
    BUILT: { gold: 500 },
    RAMPAGE: { gems: 25 },
    ZONEWARS: { gold: 800 },
    FIRSTBLOOD: { item: "honey" },
  };
  const reward = table[key];
  if (!reward) return "Unknown code";
  const owned = [...save.owned];
  if (reward.item && !owned.includes(reward.item)) owned.push(reward.item);
  save = {
    ...save,
    gold: save.gold + (reward.gold ?? 0),
    gems: save.gems + (reward.gems ?? 0),
    owned,
    redeemed: [...save.redeemed, key],
    skinId: reward.item ?? save.skinId,
  };
  persist();
  const bits = [
    reward.gold ? `${reward.gold} gold` : "",
    reward.gems ? `${reward.gems} gems` : "",
    reward.item ? "Honey Scout unlocked" : "",
  ].filter(Boolean);
  return `Redeemed: ${bits.join(", ")}`;
}

/** What a ranked 1v1 just did to your rank (for the results screen). */
export type RankChange = { before: number; after: number; up: boolean; gold: number; gems: number };
/** Which ranked ladder: 1v1 Build Fights or battle royale. */
export type RankMode = "duel" | "br";
function ladder(mode: RankMode) {
  return mode === "br"
    ? { rp: save.brRp ?? 0, best: Math.max(save.brBestRp ?? 0, save.brRp ?? 0), claimed: save.brRankClaimed ?? [] }
    : { rp: save.rp ?? 0, best: Math.max(save.bestRp ?? 0, save.rp ?? 0), claimed: save.rankClaimed ?? [] };
}
export function rankState(mode: RankMode) {
  return ladder(mode);
}
/** Ranked battle royale result: trophies from placement and eliminations, a little gold/gems for a top-5. */
export function applyRankedBR(placement: number, elims: number): RankChange {
  const before = save.brRp ?? 0;
  const after = Math.max(0, before + brTrophies(placement, elims));
  const up = rankOf(after).index > rankOf(before).index;
  const top = placement <= 5;
  const gold = top ? RANK_WIN_GOLD : 0;
  const gems = placement <= 1 ? RANK_WIN_GEMS : 0;
  save = { ...save, brRp: after, brBestRp: Math.max(save.brBestRp ?? 0, after), gold: save.gold + gold, gems: save.gems + gems };
  persist();
  return { before, after, up, gold, gems };
}

export function applyRanked(win: boolean): RankChange {
  const before = save.rp ?? 0;
  const after = Math.max(0, before + (win ? RANK_WIN_RP : -RANK_LOSS_RP));
  const up = rankOf(after).index > rankOf(before).index;
  const gold = win ? RANK_WIN_GOLD : 0;
  const gems = win ? RANK_WIN_GEMS : 0;
  save = { ...save, rp: after, bestRp: Math.max(save.bestRp ?? 0, after), gold: save.gold + gold, gems: save.gems + gems };
  persist();
  return { before, after, up, gold, gems };
}

function setClaimed(mode: RankMode, claimed: number[]) {
  save = mode === "br" ? { ...save, brRankClaimed: claimed } : { ...save, rankClaimed: claimed };
}
/** Claim a rank's reward on the Rank Rewards track (once reached). Returns an error or null. */
export function claimRankReward(index: number, mode: RankMode = "duel"): string | null {
  const L = ladder(mode);
  if (rankOf(L.best).index < index) return "Reach that rank first";
  if (L.claimed.includes(index)) return "Already claimed";
  const r = rankReward(index);
  setClaimed(mode, [...L.claimed, index]);
  save = { ...save, gold: save.gold + r.gold, gems: save.gems + r.gems };
  persist();
  return null;
}
/** Claim every rank reward reached so far; returns what was paid. */
export function claimAllRankRewards(mode: RankMode = "duel") {
  const L = ladder(mode);
  const best = rankOf(L.best).index;
  let gold = 0;
  let gems = 0;
  const claimed = [...L.claimed];
  for (let i = 1; i <= best; i++) {
    if (claimed.includes(i)) continue;
    const r = rankReward(i);
    gold += r.gold;
    gems += r.gems;
    claimed.push(i);
  }
  if (gold || gems) {
    setClaimed(mode, claimed);
    save = { ...save, gold: save.gold + gold, gems: save.gems + gems };
    persist();
  }
  return { gold, gems };
}
/** Rank rewards reached but not claimed yet (one ladder, or both when no mode is given). */
export function unclaimedRanks(mode?: RankMode): number {
  if (!mode) return unclaimedRanks("duel") + unclaimedRanks("br");
  const L = ladder(mode);
  const best = rankOf(L.best).index;
  let n = 0;
  for (let i = 1; i <= best; i++) if (!L.claimed.includes(i)) n++;
  return n;
}

export function applyMatchResult(r: { win: boolean; elims: number; shots: number; hits: number; streak: number; gold: number; xp: number }) {
  save = {
    ...save,
    xp: save.xp + r.xp,
    gold: save.gold + r.gold,
    stats: {
      wins: save.stats.wins + (r.win ? 1 : 0),
      matches: save.stats.matches + 1,
      elims: save.stats.elims + r.elims,
      shots: save.stats.shots + r.shots,
      hits: save.stats.hits + r.hits,
      bestStreak: Math.max(save.stats.bestStreak, r.streak),
      goldEarned: save.stats.goldEarned + r.gold,
    },
  };
  persist();
}

export function playerLevel() {
  return levelFromXp(save.xp);
}

/** Claim a battle pass tier (0-based) once it's unlocked. Returns an error or null. */
export function claimTier(i: number): string | null {
  const reward = PASS_TIERS[i];
  if (!reward) return "No such tier";
  if (save.passClaimed.includes(i)) return "Already claimed";
  if (passTier(save.xp) < i + 1) return `Reach tier ${i + 1} first`;
  if (reward.premium && !save.passPremium) return "Unlock the Premium Pass first";
  const owned = reward.item && !save.owned.includes(reward.item) ? [...save.owned, reward.item] : save.owned;
  save = {
    ...save,
    gold: save.gold + (reward.gold ?? 0),
    gems: save.gems + (reward.gems ?? 0),
    owned,
    passClaimed: [...save.passClaimed, i],
  };
  persist();
  return null;
}

/** Number of unlocked tiers whose reward hasn't been claimed yet. */
export function unclaimedTiers() {
  const t = passTier(save.xp);
  let n = 0;
  for (let i = 0; i < t; i++) if (!save.passClaimed.includes(i) && (!PASS_TIERS[i]!.premium || save.passPremium)) n++;
  return n;
}

/** The emotes on the wheel: the chosen ones you own, or (never chosen) the first EMOTE_SLOTS you own. */
export function equippedEmotes() {
  const owned = EMOTES.filter((e) => save.owned.includes(emoteItemId(e.id))).map((e) => e.id);
  const pick = save.emoteLoadout ? save.emoteLoadout.filter((id) => owned.includes(id)) : owned;
  return pick.slice(0, EMOTE_SLOTS);
}
export function equippedStickers() {
  const owned = STICKERS.filter((s) => save.owned.includes(stickerItemId(s.id))).map((s) => s.id);
  const pick = save.stickerLoadout ? save.stickerLoadout.filter((id) => owned.includes(id)) : owned;
  return pick.slice(0, STICKER_SLOTS);
}
/** Everything on the emote wheel: emote ids, then stickers as `sticker:<id>`. */
export function wheelItems() {
  return [...equippedEmotes(), ...equippedStickers().map((id) => `sticker:${id}`)];
}
/** Put an emote / sticker on the wheel or take it off (`on`: only put it on). Returns an error when the wheel is full. */
export function toggleLoadout(kind: "emote" | "sticker", id: string, on = false): string | null {
  const cur = kind === "emote" ? equippedEmotes() : equippedStickers();
  if (on && cur.includes(id)) {
    // never chosen before: the default (first owned) list becomes the saved one
    save = kind === "emote" ? { ...save, emoteLoadout: cur } : { ...save, stickerLoadout: cur };
    persist();
    return null;
  }
  const max = kind === "emote" ? EMOTE_SLOTS : STICKER_SLOTS;
  let next: string[];
  if (cur.includes(id)) next = cur.filter((x) => x !== id);
  else if (cur.length >= max) return `You can equip ${max} ${kind === "emote" ? "emotes" : "stickers"} at a time. Unequip one first`;
  else next = [...cur, id];
  save = kind === "emote" ? { ...save, emoteLoadout: next } : { ...save, stickerLoadout: next };
  persist();
  return null;
}

/** Unlock the Premium Pass with gems. */
export function buyPremiumPass(): string | null {
  if (save.passPremium) return "You already have the Premium Pass";
  if (save.gold < PASS_PREMIUM_GOLD) return `You need ${(PASS_PREMIUM_GOLD - save.gold).toLocaleString()} more gold`;
  save = { ...save, gold: save.gold - PASS_PREMIUM_GOLD, passPremium: true };
  persist();
  return null;
}
