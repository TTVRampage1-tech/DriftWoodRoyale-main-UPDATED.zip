import { useEffect, useRef, useState, type ComponentType } from "react";
import {
  Backpack,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Crosshair,
  Gamepad2,
  Gem,
  Home,
  Keyboard,
  MessageCircle,
  Monitor,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Swords,
  UserPlus,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  EMOTES,
  STICKERS,
  MODES,
  GAME_VERSION,
  keyLabel,
  levelFromXp,
  modeById,
  BOT_SKINS,
  gearById,
  PAD_ACTION_LABELS,
  type Action,
  type ModeId,
  type PadAction,
  type Settings as SettingsT,
  rankOf,
  RANK_WIN_RP,
  RANK_LOSS_RP,
} from "@/game/core/content";
import { activePad, padButtonDown, padButtonLabel, padKindOf, padName, type PadKind } from "@/game/core/gamepad";
import {
  applyMatchResult,
  applyRanked,
  applyRankedBR,
  type RankChange,
  getSave,
  loadSave,
  patchSave,
  patchSettings,
  playerLevel,
  resetBinds,
  resetPadBinds,
  setBind,
  setPadBind,
  subscribe,
  wheelItems,
  unclaimedTiers,
} from "@/game/core/save";
import type { BuildMat, HudState, MatchResult, PadInput } from "@/game/core/engine";
import { crazy, initCrazyGames } from "@/lib/crazygames";
import { party, PARTY_MAX, cleanCode, type MatchStart, type PartyState } from "@/game/net/party";
import { friends, cleanFriendCode, type FriendsState } from "@/game/net/friends";
import { world, type WorldState, type Presence, type ChatLine } from "@/game/net/world";
import { cleanChat, cleanName, MAX_CHAT } from "@/game/net/chatFilter";
import { BattlePass, Locker, PassIcon, Shop } from "@/components/game/Cosmetics";
import { CareerScreen, LegalScreen, NewsScreen, RankCard, RankRewards } from "@/components/game/RankNews";
import lobbyRoyale from "@/assets/ui/lobby-royale.jpg?url";
import lobbyDuel from "@/assets/ui/lobby-duel.jpg?url";
import lobbyBox from "@/assets/ui/lobby-boxfight.jpg?url";
import lobbyFree from "@/assets/ui/lobby-freebuild.jpg?url";
import loadSquad from "@/assets/ui/load-squad.jpg?url";
import loadGlide from "@/assets/ui/load-glide.jpg?url";
import modeRoyaleArt from "@/assets/ui/mode-royale.jpg?url";
import modeDuelArt from "@/assets/ui/mode-duel.jpg?url";
import modeBoxArt from "@/assets/ui/mode-boxfight.jpg?url";
import modeFreeArt from "@/assets/ui/mode-freebuild.jpg?url";
import loadChest from "@/assets/ui/load-chest.jpg?url";

type Screen = "lobby" | "modes" | "settings" | "locker" | "shop" | "pass" | "stats" | "match" | "ranks" | "news" | "terms" | "privacy";

/** The party you're in (code, members, leader's mode), kept live. */
function useFriends() {
  const [st, setSt] = useState<FriendsState>(friends.state);
  useEffect(() => friends.subscribe(setSt), []);
  return st;
}

function useWorld() {
  const [s, setS] = useState<WorldState>(world.state);
  useEffect(() => world.subscribe(setS), []);
  return s;
}

function useParty() {
  const [st, setSt] = useState<PartyState>(party.state);
  useEffect(() => party.subscribe(setSt), []);
  return st;
}

function useSave() {
  const [, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSave();
    setReady(true);
    return subscribe(() => setTick((n) => n + 1));
  }, []);
  return { save: getSave(), ready };
}

/** The match being played came from ranked matchmaking (its result moves that ladder's rank). */
let rankedMatch: "duel" | "br" | null = null;

/** Matchmaking: Play waits this long in the lobby before loading onto the spawn island. */
const LOBBY_SIZE = 16;

function urlNumber(key: string) {
  try {
    const v = new URLSearchParams(window.location.search).get(key);
    if (v === null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  } catch {
    return undefined;
  }
}

/** What the matchmaking card shows: real players found so far and seconds until bots fill the rest. */
export type QueueState = { found: number; left: number; t: number; fill: number; duel: boolean };

function queueView(p: PartyState, since: number): QueueState | null {
  if (p.status !== "queue") return null;
  return { found: Math.max(1, p.members.length), left: p.queueLeft, t: (performance.now() - since) / 1000, fill: p.queueFill, duel: p.modeId === "duel" || p.modeId === "boxfight" };
}

/** Lock the mouse to the game with raw mouse input where the browser supports it (no sudden camera jumps). */
function lockCanvas(el: HTMLCanvasElement | null) {
  if (!el) return;
  try {
    const p = (el.requestPointerLock as unknown as (o?: { unadjustedMovement?: boolean }) => Promise<void> | void).call(el, { unadjustedMovement: true });
    if (p && typeof (p as Promise<void>).catch === "function") (p as Promise<void>).catch(() => {
        const q = el.requestPointerLock?.() as Promise<void> | undefined;
        if (q && typeof q.catch === "function") q.catch(() => undefined);
      });
  } catch {
    el.requestPointerLock?.();
  }
}

/** This player as the world directory shows them. */
function myPresence(st: "lobby" | "match"): Presence {
  const sv = getSave();
  return { fc: friends.state.code, name: sv.name, lv: playerLevel(), rank: rankOf(sv.brRp ?? 0).name, st, md: sv.modeId, skin: sv.skinId };
}

export function GameApp() {
  const { save } = useSave();
  const [screen, setScreen] = useState<Screen>("lobby");
  /** The Ranks tab picked from Career (back goes to Career); from the lobby it follows the selected mode. */
  const [ranksTab, setRanksTab] = useState<"duel" | "br" | null>(null);
  const [ranksFrom, setRanksFrom] = useState<"lobby" | "stats">("lobby");
  useEffect(() => {
    if (screen === "lobby") setRanksTab(null);
  }, [screen]);
  const [toast, setToast] = useState("");
  const [queueSince, setQueueSince] = useState(0);
  const [matchBots, setMatchBots] = useState(LOBBY_SIZE - 1);
  /** A match started by the party leader (everyone in the party plays it together). */
  const [netMatch, setNetMatch] = useState<MatchStart | null>(null);
  const pst = useParty();

  useEffect(
    () =>
      party.onStart((m) => {
        // matchmaking that found nobody else: an ordinary match with bots
        setNetMatch(m.players.length > 1 ? m : null);
        setMatchBots(Math.max(0, LOBBY_SIZE - m.players.length));
        setScreen("match");
      }),
    [],
  );
  const [, tick] = useState(0);
  useEffect(() => {
    if (pst.status !== "queue") return;
    const id = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [pst.status]);
  const queue = queueView(pst, queueSince);
  // matchmaking problems (no connection for a 1v1) show as a message
  useEffect(() => {
    if (pst.status === "error" && pst.error) setToast(pst.error);
  }, [pst.status, pst.error]);
  const fstRoot = useFriends();
  // the friends menu closes when a match starts
  useEffect(() => {
    if (screen === "match") friends.show(false);
  }, [screen]);
  const cancelQueue = () => party.leave();
  // the leader's mode and team size follow the leader's lobby picks
  useEffect(() => {
    if (pst.status === "party" && pst.leader) party.setMode(save.modeId, save.squad ?? "solo");
  }, [pst.status, pst.leader, save.modeId, save.squad]);

  // the side mouse buttons are game buttons (bindable under Keys): never let them send the browser back or
  // forward out of the game
  useEffect(() => {
    const stop = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) e.preventDefault();
    };
    window.addEventListener("mouseup", stop, true);
    window.addEventListener("auxclick", stop, true);
    return () => {
      window.removeEventListener("mouseup", stop, true);
      window.removeEventListener("auxclick", stop, true);
    };
  }, []);

  const play = () => {
    // in a party with friends, the leader starts the match for everyone straight away
    if (party.inParty) {
      if (!party.state.leader) return;
      // (party matches with friends are never ranked)
      rankedMatch = null;
      // 1v1 Build Fights online is exactly two players
      if ((party.state.modeId === "duel" || party.state.modeId === "boxfight") && party.state.members.length !== 2) {
        setToast(`${modeById(party.state.modeId).name} needs exactly 2 players in the party`);
        return;
      }
      party.start();
      return;
    }
    setNetMatch(null);
    const sv = getSave();
    if (modeById(sv.modeId).map === "island") {
      // battle royale: look for real players first, then bots fill the empty places
      setQueueSince(performance.now());
      // ranked battle royale looks for players of a similar battle royale rank first
      rankedMatch = sv.brRanked !== false ? "br" : null;
      party.queue(sv.modeId, sv.squad ?? "solo", sv.name, sv.skinId, sv.brRanked !== false ? rankOf(sv.brRp ?? 0).group : undefined);
    } else if (sv.modeId === "boxfight" && !urlNumber("practice1v1")) {
      // 1v1 Box Fight: find a real player (its own matchmaking, never ranked)
      setQueueSince(performance.now());
      rankedMatch = null;
      party.queue("boxfight", "solo", sv.name, sv.skinId);
    } else if (sv.modeId === "duel" && !urlNumber("practice1v1")) {
      // 1v1 is against a real player (there's no bot any more): find one. Ranked looks in your rank group's
      // lobbies (and the group just above)
      setQueueSince(performance.now());
      rankedMatch = sv.ranked ? "duel" : null;
      party.queue("duel", "solo", sv.name, sv.skinId, sv.ranked ? rankOf(sv.rp ?? 0).group : undefined);
    } else {
      rankedMatch = null;
      setMatchBots(LOBBY_SIZE - 1);
      setScreen("match");
    }
  };

  useEffect(() => {
    // CrazyGames: menus are interactive now; pick up the player's CrazyGames name if they have one
    void initCrazyGames().then(async (ok) => {
      // the save (settings, key binds, items) can also live in the player's CrazyGames account: the newer copy
      // wins now the Data module is up
      if (ok) loadSave();
      // the friends list lives in the CrazyGames Data module (this browser's storage elsewhere)
      friends.start(getSave().name);
      // world chat and the player directory (online everywhere; chat shows in the lobby)
      world.setUserOff(getSave().settings.worldChat === false);
      world.start(myPresence("lobby"));
      if (!ok) return;
      crazy.loadingStop();
      const name = await crazy.username();
      if (name && getSave().name === "Builder") {
        patchSave({ name: name.slice(0, 16) });
        friends.setName(name.slice(0, 16));
      }
    });
  }, []);
  // what the directory shows about you: name, level, rank, lobby or playing (and which mode)
  useEffect(() => {
    world.update({ ...myPresence(screen === "match" ? "match" : "lobby"), md: screen === "match" && netMatch ? netMatch.modeId : save.modeId });
    world.setUserOff(save.settings.worldChat === false);
  }, [screen, save, netMatch]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  return (
    <main className="hex-bg relative h-dvh w-full overflow-hidden text-ink">
      {screen !== "match" && <MenuBackdrop lobby={screen === "lobby"} modeId={pst.status === "party" && !pst.leader && pst.members.length > 1 ? pst.modeId : save.modeId} />}
      <div className="relative z-10 h-full">
      {screen === "lobby" && <Lobby onGo={setScreen} onPlay={play} queue={queue} onCancel={cancelQueue} onRanks={(m) => { setRanksFrom("lobby"); setRanksTab(m); setScreen("ranks"); }} />}
      {screen === "modes" && (
        <ModeSelect
          selected={save.modeId}
          onPick={(id) => {
            patchSave({ modeId: id });
            setScreen("lobby");
          }}
          onBack={() => setScreen("lobby")}
        />
      )}
      {screen === "settings" && <SettingsScreen onBack={() => setScreen("lobby")} />}
      {screen === "locker" && <Locker onBack={() => setScreen("lobby")} toast={setToast} currencies={<Currencies onSettings={() => setScreen("settings")} />} />}
      {screen === "shop" && <Shop onBack={() => setScreen("lobby")} toast={setToast} currencies={<Currencies onSettings={() => setScreen("settings")} />} />}
      {screen === "pass" && <BattlePass onBack={() => setScreen("lobby")} toast={setToast} currencies={<Currencies onSettings={() => setScreen("settings")} />} />}
      {screen === "stats" && (
        <CareerScreen
          onBack={() => setScreen("lobby")}
          onRanks={(m) => {
            setRanksFrom("stats");
            setRanksTab(m);
            setScreen("ranks");
          }}
          currencies={<Currencies onSettings={() => setScreen("settings")} />}
        />
      )}
      {screen === "ranks" && <RankRewards key={ranksTab ?? "auto"} initial={ranksTab ?? (modeById(save.modeId).map === "island" ? "br" : "duel")} onBack={() => setScreen(ranksFrom)} toast={setToast} currencies={<Currencies onSettings={() => setScreen("settings")} />} />}
      {screen === "news" && <NewsScreen onBack={() => setScreen("lobby")} onDoc={(d) => setScreen(d)} />}
      {(screen === "terms" || screen === "privacy") && <LegalScreen doc={screen} onBack={() => setScreen("news")} />}
      {screen === "match" && (
        <Match
          key={netMatch ? `net${netMatch.seed}` : "solo"}
          modeId={netMatch ? netMatch.modeId : save.modeId}
          duos={netMatch ? netMatch.squad === "duos" : save.squad === "duos"}
          net={netMatch}
          bots={matchBots}
          onExit={() => {
            setNetMatch(null);
            // a matchmaking lobby ends with the match (a party of friends stays together)
            if (party.inQueue) party.leave();
            setScreen("lobby");
          }}
          onRequeue={() => {
            setNetMatch(null);
            if (party.inQueue) party.leave();
            setScreen("lobby");
            play();
          }}
        />
      )}
      </div>
      {queue && screen !== "lobby" && screen !== "match" && (
        <div className="absolute top-3 left-1/2 z-40 -translate-x-1/2">
          <QueueCard queue={queue} onCancel={cancelQueue} compact />
        </div>
      )}
      {fstRoot.panel && screen !== "match" && <FriendsScreen onClose={() => friends.show(false)} />}
      <FriendPopups inMatch={screen === "match"} />
      {toast && (
        <div className="pointer-events-none absolute top-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-bg-deep px-4 py-2 text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}
    </main>
  );
}

/** Island art behind every menu: a slow drift over the island, darkened at the edges, with a lit stage in the lobby. */
/** The map behind the menus: the selected mode's (Christmas) map. */
const LOBBY_ART: Record<string, string> = { royale: lobbyRoyale, duel: lobbyDuel, boxfight: lobbyBox, freebuild: lobbyFree };
function MenuBackdrop({ lobby, modeId }: { lobby: boolean; modeId: string }) {
  const mode = modeById(modeId);
  const cur = LOBBY_ART[mode.id] ?? (mode.map === "island" ? lobbyRoyale : lobbyDuel);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* switching modes fades from one map to the next */}
      {Object.entries(LOBBY_ART).map(([id, src]) => (
        <img key={id} src={src} alt="" className={`menu-drift absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${src === cur ? "opacity-100" : "opacity-0"}`} draggable={false} />
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,rgba(8,30,80,0)_0%,rgba(8,30,80,0.35)_55%,rgba(6,20,60,0.85)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#06163d]/85 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#06163d]/90 to-transparent" />
      {lobby && (
        <div className="absolute top-1/2 left-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2">
          <div className="stage-rays absolute inset-0 rounded-full" />
          <div className="absolute inset-[22%] rounded-full bg-[radial-gradient(circle,rgba(160,215,255,0.55)_0%,rgba(90,160,255,0.22)_40%,rgba(40,90,200,0)_70%)]" />
        </div>
      )}
      {!lobby && <div className="absolute inset-0 bg-[#06204f]/55 backdrop-blur-[2px]" />}
    </div>
  );
}

function TopNav({ active, onGo }: { active: Screen; onGo: (s: Screen) => void }) {
  const items: NavItem[] = [
    { id: "lobby", icon: Home, label: "Lobby" },
    { id: "pass", icon: PassIcon, label: "Battle Pass" },
    { id: "locker", icon: Swords, label: "Locker" },
    { id: "shop", icon: ShoppingCart, label: "Item Shop" },
  ];
  const badge = unclaimedTiers();
  return (
    <>
      <nav className="hidden items-end gap-6 px-2 md:flex" aria-label="Main">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => onGo(item.id)}
            className={`relative pb-1.5 font-display text-2xl tracking-wide uppercase italic transition-colors ${active === item.id ? "text-white" : "text-white/55 hover:text-white/90"}`}
          >
            {item.id === "lobby" ? "Play" : item.id === "shop" ? "Shop" : item.label}
            {item.id === "pass" && badge > 0 && <span className="absolute -top-1 -right-3 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 font-sans text-[11px] font-black text-white not-italic">{badge}</span>}
            {active === item.id && <span className="absolute inset-x-0 -bottom-0.5 h-1 rounded-full bg-play shadow-[0_0_12px_rgba(255,214,90,0.9)]" />}
          </button>
        ))}
      </nav>
      <NavIcons items={items} active={active} onGo={onGo} badge={badge} />
    </>
  );
}

type NavItem = { id: Screen; icon: ComponentType<{ size?: number; className?: string }>; label: string };
function NavIcons({ items, active, onGo, badge }: { items: NavItem[]; active: Screen; onGo: (s: Screen) => void; badge: number }) {
  return (
    <nav className="flex items-center gap-1 rounded-full bg-bg-deep/80 p-1 shadow-lg md:hidden">
      {items.map((item) => (
        <button
          key={item.id}
          aria-label={item.label}
          onClick={() => onGo(item.id)}
          className={`relative flex h-11 w-12 items-center justify-center rounded-full ${active === item.id ? "bg-panel text-ink" : "text-muted hover:text-ink"}`}
        >
          <item.icon size={20} />
          {item.id === "pass" && badge > 0 && <span className="absolute top-1.5 right-2.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-bg-deep" />}
        </button>
      ))}
    </nav>
  );
}

/** Top bar: friends (how many are online, and a badge for new friend requests). */
function FriendsButton() {
  const fst = useFriends();
  return (
    <button aria-label="Friends" onClick={() => friends.show(true)} className="relative flex h-10 items-center gap-1.5 rounded-full bg-bg-deep/85 px-3 text-sm font-extrabold">
      <Users size={17} />
      <span className="hidden sm:inline">Friends</span>
      {fst.online.length > 0 && <span className="text-ok">{fst.online.length}</span>}
      {fst.incoming.length > 0 && <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-black text-white">{fst.incoming.length}</span>}
    </button>
  );
}

function Currencies({ onSettings }: { onSettings: () => void }) {
  const save = getSave();
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 rounded-full bg-bg-deep/85 px-3 py-1.5 text-sm font-extrabold">
        <Gem size={16} className="text-gem" />
        {save.gems}
      </div>
      <div className="flex items-center gap-2 rounded-full bg-bg-deep/85 px-3 py-1.5 text-sm font-extrabold">
        <span className="grid h-4 w-4 place-items-center rounded-full bg-gold text-[10px] text-gold-ink">$</span>
        {save.gold}
      </div>
      <FriendsButton />
      <button aria-label="Settings" onClick={onSettings} className="grid h-10 w-10 place-items-center rounded-full bg-bg-deep/85">
        <Settings size={18} />
      </button>
    </div>
  );
}

/**
 * Lobby emotes, Fortnite style: hold the emote key (B) or the Emotes button to open the wheel, point at an
 * emote and let go to play it. Only emotes you own are on the wheel.
 */
/** What's on the emote wheel: the equipped emotes, then the equipped stickers. */
type WheelEntry = { id: string; name: string; icon: string; sticker?: (typeof STICKERS)[number] };
function wheelEntries(): WheelEntry[] {
  return wheelItems().flatMap((id): WheelEntry[] => {
    if (id.startsWith("sticker:")) {
      const st = STICKERS.find((x) => x.id === id.slice(8));
      return st ? [{ id, name: st.name, icon: st.icon, sticker: st }] : [];
    }
    const em = EMOTES.find((e) => e.id === id);
    return em ? [{ id, name: em.name, icon: em.icon }] : [];
  });
}
/** A sticker's round badge for the menus. */
function StickerBadge({ st, size = 40 }: { st: (typeof STICKERS)[number]; size?: number }) {
  return (
    <span className="grid place-items-center rounded-full font-black text-white ring-[3px] ring-white" style={{ width: size, height: size, background: st.color, fontSize: st.text ? size * 0.38 : size * 0.52 }}>
      {st.text ?? st.icon}
    </span>
  );
}

/** Emote wheel geometry: a bigger ring with smaller buttons once there are more than eight emotes. */
function wheelLayout(n: number) {
  const big = n > 8;
  const R = big ? 196 : 150;
  const btn = big ? 72 : 86;
  const box = 2 * R + btn + 8;
  return { R, btn, box, c: box / 2 };
}

function LobbyEmotes({ onShop }: { onShop: () => void }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const [cur, setCur] = useState<string | null>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  /** The wheel was opened by pressing the Emotes button (released by letting go of the pointer). */
  const holdBtn = useRef(false);
  const selRef = useRef(-1);
  const mine = wheelEntries();
  const mineRef = useRef(mine);
  mineRef.current = mine;
  const emoteKey = getSave().settings.binds.emote ?? "KeyB";
  const [tossed, setTossed] = useState<{ k: number; st: (typeof STICKERS)[number] }[]>([]);
  const play = (id: string | null) => {
    if (id?.startsWith("sticker:")) {
      // stickers fly up over the character in the lobby too
      const st = STICKERS.find((x) => x.id === id.slice(8));
      if (st) {
        const k = performance.now();
        setTossed((list) => [...list, { k, st }]);
        window.setTimeout(() => setTossed((list) => list.filter((x) => x.k !== k)), 2200);
      }
      return;
    }
    setCur(id);
    void import("@/game/player/preview").then(({ previewEmote }) => previewEmote(id));
    // an emote in the lobby plays for 10 seconds, then stops on its own
    window.clearTimeout(stopTimer.current);
    if (id) stopTimer.current = window.setTimeout(() => playRef.current(null), 10000);
  };
  const stopTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(stopTimer.current), []);
  const playRef = useRef(play);
  playRef.current = play;
  useEffect(() => {
    const openWheel = () => {
      if (openRef.current) return;
      openRef.current = true;
      selRef.current = -1;
      setSel(-1);
      setOpen(true);
    };
    const release = () => {
      if (!openRef.current) return;
      openRef.current = false;
      setOpen(false);
      const em = mineRef.current[selRef.current];
      if (em) playRef.current(em.id);
    };
    // point the mouse (or finger) away from the centre toward an emote to pick it
    const track = (x: number, y: number) => {
      const el = wheelRef.current;
      const n = mineRef.current.length;
      if (!openRef.current || !el || !n) return;
      const r = el.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height / 2);
      let i = -1;
      if (Math.hypot(dx, dy) > r.width * 0.14) {
        const a = Math.atan2(dy, dx) + Math.PI / 2;
        i = ((Math.round((a / (Math.PI * 2)) * n) % n) + n) % n;
      }
      if (i !== selRef.current) {
        selRef.current = i;
        setSel(i);
      }
    };
    const typing = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable='true']");
    const down = (e: KeyboardEvent) => {
      if (e.code !== emoteKey || e.repeat || typing(e)) return;
      e.preventDefault();
      openWheel();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === emoteKey) release();
    };
    // the emote key can be a mouse button too (middle or side buttons)
    const mouseCode = (b: number) => (b === 1 ? "Mouse3" : b === 3 ? "Mouse4" : b === 4 ? "Mouse5" : "");
    const mDown = (e: MouseEvent) => {
      if (mouseCode(e.button) !== emoteKey) return;
      e.preventDefault();
      openWheel();
    };
    const mUp = (e: MouseEvent) => {
      if (mouseCode(e.button) === emoteKey) release();
    };
    const move = (e: PointerEvent) => track(e.clientX, e.clientY);
    const pointerUp = () => {
      // a press on the Emotes button opened the wheel: letting go picks the emote under the pointer
      if (holdBtn.current) {
        holdBtn.current = false;
        release();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("mousedown", mDown);
    window.addEventListener("mouseup", mUp);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("blur", release);
    openRef.current = false;
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("mousedown", mDown);
      window.removeEventListener("mouseup", mUp);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("blur", release);
    };
  }, [emoteKey]);
  useEffect(() => () => void import("@/game/player/preview").then(({ previewEmote }) => previewEmote(null)), []);
  const { R, btn, box, c } = wheelLayout(mine.length);
  return (
    <>
      {open && (
        <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
          <div ref={wheelRef} className="pop-in relative origin-center scale-[0.8] rounded-full bg-black/60 ring-2 ring-white/20 sm:scale-100" style={{ width: box, height: box }}>
            <div className="absolute top-1/2 left-1/2 w-40 -translate-x-1/2 -translate-y-1/2 text-center">
              <div className="screen-title text-3xl text-white">{sel >= 0 && mine[sel] ? mine[sel]!.name : "Emotes"}</div>
              <div className="hud-label text-[11px] text-white/60">{mine.length ? "Point at an emote and let go" : "No emotes yet: get them in the Item Shop"}</div>
            </div>
            {mine.map((em, i) => {
              const a = (i / Math.max(mine.length, 1)) * Math.PI * 2 - Math.PI / 2;
              const on = i === sel;
              return (
                <div
                  key={em.id}
                  className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-white ring-2 transition ${on ? "scale-110 bg-[#1a7ded] ring-white" : "bg-[#0b2a66]/90 ring-white/30"}`}
                  style={{ left: c + Math.cos(a) * R, top: c + Math.sin(a) * R, width: btn, height: btn }}
                >
                  {em.sticker ? <StickerBadge st={em.sticker} size={34} /> : <span className="text-3xl leading-none">{em.icon}</span>}
                  <span className="hud-label mt-1 text-[10px] leading-tight">{em.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {tossed.map(({ k, st }) => (
        <div key={k} className="sticker-toss pointer-events-none absolute top-[38%] left-1/2 z-20">
          <StickerBadge st={st} size={96} />
        </div>
      ))}
      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            holdBtn.current = true;
            if (!openRef.current) {
              openRef.current = true;
              selRef.current = -1;
              setSel(-1);
              setOpen(true);
            }
          }}
          className="hud-label touch-none rounded-full bg-[#0b2a66]/90 px-4 py-1.5 text-sm text-white ring-1 ring-white/40 select-none hover:bg-[#1a7ded]"
        >
          <span className="pointer-coarse:hidden">Hold {bindLabel(emoteKey, "B")} · </span>Emotes
        </button>
        {cur && (
          <button type="button" onClick={() => play(null)} className="hud-label rounded-full bg-black/55 px-3 py-1.5 text-sm text-white ring-1 ring-white/30 hover:bg-black/70">
            Stop
          </button>
        )}
        {!mine.length && (
          <button type="button" onClick={onShop} className="hud-label rounded-full bg-black/55 px-3 py-1.5 text-sm text-gold ring-1 ring-white/30 hover:bg-black/70">
            Get emotes
          </button>
        )}
      </div>
    </>
  );
}

function Lobby({ onGo, onPlay, queue, onCancel, onRanks }: { onGo: (s: Screen) => void; onPlay: () => void; queue: QueueState | null; onCancel: () => void; onRanks: (m: "duel" | "br") => void }) {
  const save = getSave();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [partyOpen, setPartyOpen] = useState(false);
  const [note, setNote] = useState("");
  const pst = useParty();
  const inParty = pst.status === "party" && pst.members.length > 1;
  const member = inParty && !pst.leader;
  // in someone else's party the leader's mode is shown (and only the leader can change it)
  const mode = modeById(member ? pst.modeId : save.modeId);
  const squad = member ? pst.squad : (save.squad ?? "solo");
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(""), 2600);
    return () => window.clearTimeout(t);
  }, [note]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dispose = () => {};
    let dead = false;
    void import("@/game/player/preview").then(({ mountPreview }) => {
      if (dead || !canvasRef.current) return;
      dispose = mountPreview(canvasRef.current, save.skinId, "none-pack", save.pickaxeId);
    });
    return () => {
      dead = true;
      dispose();
    };
  }, [save.skinId, save.backpackId, save.pickaxeId]);

  // the round avatar shows the outfit you have on
  const [avatar, setAvatar] = useState("");
  useEffect(() => {
    let dead = false;
    void import("@/game/player/thumbs")
      .then((m) => m.skinHeadshot(save.skinId))
      .then((u) => {
        if (!dead) setAvatar(u);
      })
      .catch(() => undefined);
    return () => {
      dead = true;
    };
  }, [save.skinId]);

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex items-start justify-between gap-3 p-3 sm:p-4">
        {/* your profile (click it for your Career), with your rank and the news right beside it */}
        <div className="flex items-center gap-2">
        <button onClick={() => onGo("stats")} aria-label="Career" title="Career" className="group flex items-center gap-3 rounded-2xl bg-bg-deep/55 p-2 pr-4 text-left ring-1 ring-transparent hover:bg-bg-deep/75 hover:ring-white/30">
          <div className="relative grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-panel">
            {avatar ? <img src={avatar} alt="" draggable={false} className="h-full w-full scale-110 object-cover" /> : <span className="font-display text-lg">{save.name.slice(0, 1).toUpperCase()}</span>}
            <span className="absolute -top-1 -left-1 rounded-full bg-gold px-1.5 text-xs font-extrabold text-gold-ink">{playerLevel()}</span>
          </div>
          <div>
            <div className="font-extrabold">{save.name}</div>
            <div className="text-xs font-bold text-ok group-hover:hidden">Ready</div>
            <div className="hidden text-xs font-bold text-white/80 group-hover:block">View career</div>
          </div>
        </button>
        <div className="hidden md:block">
          <RankCard mode={mode.map === "island" ? "br" : "duel"} onRanks={onRanks} onNews={() => onGo("news")} />
        </div>
        </div>
        <div className="hidden sm:block">
          <TopNav active="lobby" onGo={onGo} />
        </div>
        <Currencies onSettings={() => onGo("settings")} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div className="m-3 hidden w-56 flex-col gap-3 self-start lg:flex">
        <button
          onClick={() => onGo("shop")}
          className="flex flex-col overflow-hidden rounded-xl border-2 border-white/60 bg-[#0b2a66]/85 text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <div className="relative h-32">
            <img src={loadChest} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0b2a66] to-transparent" />
            <span className="absolute top-2 left-2 rounded bg-play px-1.5 py-0.5 font-display text-xs text-[#2a1d00] uppercase">New</span>
          </div>
          <div className="px-3 pb-3">
            <div className="font-display text-xs tracking-widest text-play uppercase">Item Shop · Daily Drop</div>
            <div className="font-display text-lg leading-tight uppercase italic">New gliders in stock</div>
          </div>
        </button>
        </div>

        <div className="relative min-h-48 flex-1 select-none outline-none">
          <canvas ref={canvasRef} className="h-full w-full outline-none" />
          <LobbyEmotes onShop={() => onGo("shop")} />
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 text-center">
            <div className="font-display text-2xl drop-shadow">{save.name}</div>
            <div className="text-sm font-extrabold text-ok">ready</div>
          </div>
          {/* Fortnite-style: party members beside you, and a blue + to invite friends */}
          <div className="absolute top-1/2 left-1/2 flex -translate-y-1/2 translate-x-[clamp(90px,14vw,190px)] flex-col items-start gap-2">
            {pst.status === "party" &&
              pst.members
                .filter((m) => m.id !== pst.myId)
                .slice(0, 6)
                .map((m) => (
                  <div key={m.id} className="rounded-full bg-bg-deep/75 px-3 py-1 text-sm font-extrabold text-white ring-1 ring-white/20">
                    {m.name}
                    {m.leader ? <span className="ml-1 text-gold">★</span> : null}
                  </div>
                ))}
            {pst.status === "party" && pst.members.length > 7 && <div className="text-xs font-bold text-white/70">+{pst.members.length - 7} more</div>}
            <button
              aria-label="Invite friends"
              title="Invite friends"
              onClick={() => friends.show(true)}
              className="grid h-14 w-14 place-items-center rounded-full bg-[#1a7ded] text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-4 ring-white/80 transition-transform hover:scale-105"
            >
              <Plus size={30} strokeWidth={3} />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-end justify-end gap-2 p-3 sm:p-4">
          {note && <div className="w-64 rounded-lg bg-black/60 px-3 py-2 text-center text-sm font-bold text-white sm:w-80">{note}</div>}
          <button onClick={() => (member ? setNote("Only the party leader can change the game mode") : onGo("modes"))} className="group w-64 overflow-hidden rounded-xl border-2 border-white/70 bg-[#0b2a66]/85 text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)] sm:w-80">
            <div className="[@media(max-height:520px)]:hidden">
              <ModeArt id={mode.id} />
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <div>
                <div className="font-display text-xl leading-none uppercase italic">{mode.name}</div>
                <div className="text-[11px] font-extrabold tracking-widest text-muted">{mode.map === "island" ? `${save.brRanked !== false ? "RANKED " : ""}BATTLE ROYALE · ${squad === "duos" ? "DUOS" : "SOLO"} · 16 PLAYERS` : mode.id === "freebuild" ? "PRACTICE · INFINITE MATS · NO ENEMIES" : mode.id === "boxfight" ? "1V1 · FROSTBITE LODGE · FIRST TO 5" : save.ranked ? "RANKED 1V1 · FIRST TO 5" : "1V1 · REAL PLAYERS · FIRST TO 5"}</div>
                {mode.id === "duel" && save.ranked && (
                  <div className="mt-1">
                    <RankBadge rp={save.rp ?? 0} size="sm" />
                  </div>
                )}
                {mode.map === "island" && save.brRanked !== false && (
                  <div className="mt-1">
                    <RankBadge rp={save.brRp ?? 0} size="sm" />
                  </div>
                )}
              </div>
              <ChevronRight size={22} className="text-white/70 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
          {queue ? (
            <>
              <QueueCard queue={queue} onCancel={onCancel} />
              <button onClick={onCancel} className="w-64 rounded-lg border-2 border-white/40 bg-[#3a4458]/90 py-3 font-display text-3xl tracking-wide text-white uppercase italic hover:bg-[#4a556c] sm:w-80">
                Cancel
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setPartyOpen(true)} className="w-64 rounded-lg border-2 border-white/30 bg-[#0b2a66]/80 py-2 font-display text-base tracking-wide text-white uppercase sm:w-80">
                {pst.status === "party" ? `Party ${pst.code} · ${pst.members.length}/${PARTY_MAX}` : `Party · ${mode.map === "island" && squad === "duos" ? "Duos" : "Solo"}`}
              </button>
              <button
                onClick={onPlay}
                disabled={member}
                className={`play-btn w-64 rounded-lg py-3 font-display tracking-wide text-[#2a1d00] uppercase italic sm:w-80 ${member ? "text-xl opacity-70" : "text-4xl"}`}
              >
                {member ? "Waiting for leader" : "Play"}
              </button>
            </>
          )}
        </div>
      </div>

      <footer className="flex items-center justify-between gap-3 bg-bg-deep/80 px-3 py-1.5 text-[11px] font-bold text-muted sm:text-xs">
        <span>{mode.map === "island" ? `${save.brRanked !== false ? `Ranked · ${rankOf(save.brRp ?? 0).name} · ` : ""}16 players · ${save.squad === "duos" ? "duos" : "solo"}` : mode.id === "freebuild" ? "Free Build · practice" : mode.id === "boxfight" ? "1v1 Box Fight · real players" : save.ranked ? `Ranked 1v1 · ${rankOf(save.rp ?? 0).name}` : "1v1 · real players"}</span>
        <span className="hidden sm:inline">Level {levelFromXp(save.xp)}</span>
        <span className="flex items-center gap-2">
          <button className="hover:text-white" onClick={() => onGo("terms")}>
            Terms
          </button>
          ·
          <button className="hover:text-white" onClick={() => onGo("privacy")}>
            Privacy
          </button>
          · Build Battle · {GAME_VERSION}
        </span>
      </footer>

      <div className="flex justify-center gap-2 pb-2 sm:hidden">
        <TopNav active="lobby" onGo={onGo} />
      </div>

      <WorldChat />
      {partyOpen && <PartyPanel onClose={() => setPartyOpen(false)} onPlay={onPlay} />}
    </div>
  );
}

/**
 * Party: play with friends using a code. Create a party and read the code out, or type a friend's code to
 * join theirs. The leader picks the mode (and solo / duos) and presses Play for everyone.
 */
/**
 * The friends menu (full screen, from the top bar): your friend code, add by code, friend requests, and your
 * friends (online first) with "Invite to party". Inviting without a party makes one first.
 */
function FriendsScreen({ onClose }: { onClose: () => void }) {
  const fst = useFriends();
  const pst = useParty();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  /** Invites waiting for the party being made to be ready. */
  const [pending, setPending] = useState<string[]>([]);
  const [sent, setSent] = useState<Record<string, number>>({});
  const inParty = pst.status === "party";
  useEffect(() => {
    if (!inParty || !pending.length) return;
    for (const c of pending) friends.invite(c, pst.code);
    setPending([]);
  }, [inParty, pending, pst.code]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const sorted = [...fst.friends].sort((a, b) => Number(fst.online.includes(b.code)) - Number(fst.online.includes(a.code)) || a.name.localeCompare(b.name));
  const add = () => {
    const err = friends.add(code);
    setMsg(err || "Friend request sent. They'll see it as soon as they're online.");
    if (!err) setCode("");
  };
  const invite = (c: string, name: string) => {
    if (inParty) friends.invite(c, pst.code);
    else {
      // no party yet: make one, then the invite goes out as soon as it's ready
      if (pst.status !== "creating") {
        const sv = getSave();
        party.create(sv.name, sv.skinId, sv.modeId, sv.squad ?? "solo");
      }
      setPending((p) => [...p, c]);
    }
    setSent((s) => ({ ...s, [c]: Date.now() }));
    setMsg(`Party invite sent to ${name}`);
  };
  const online = fst.friends.filter((f) => fst.online.includes(f.code)).length;
  return (
    <div className="absolute inset-0 z-40 overflow-y-auto bg-[#071a44]/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="screen-title text-5xl text-white">Friends</div>
            <div className="hud-label text-sm text-white/60">
              {fst.friends.length} friend{fst.friends.length === 1 ? "" : "s"} · {online} online
              {inParty ? ` · in party ${pst.code} (${pst.members.length}/${PARTY_MAX})` : ""}
            </div>
          </div>
          <button aria-label="Close" onClick={onClose} className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 font-display text-lg text-white ring-1 ring-white/25 hover:bg-white/20">
            <X size={18} /> Close
          </button>
        </div>
        <div className="mt-5 grid flex-1 gap-4 md:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <div className="rounded-xl bg-bg-deep/60 p-4 text-center ring-1 ring-white/15">
              <div className="text-xs font-bold tracking-widest text-white/60 uppercase">Your friend code</div>
              <div className="font-display text-5xl tracking-[0.2em] text-play select-all">{fst.code || "……"}</div>
              <div className="mt-1 text-xs text-white/60">Give it to friends so they can add you. Your list is saved with your CrazyGames account.</div>
            </div>
            <div className="rounded-xl bg-bg-deep/60 p-4 ring-1 ring-white/15">
              <div className="mb-2 text-xs font-bold tracking-widest text-white/60 uppercase">Add a friend</div>
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(cleanFriendCode(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && code.length === 6) add();
                  }}
                  placeholder="FRIEND CODE"
                  aria-label="Friend code"
                  maxLength={6}
                  className="w-0 flex-1 rounded-lg bg-black/30 px-3 py-2.5 text-center font-display text-xl tracking-[0.2em] text-white uppercase outline-none placeholder:text-white/25"
                />
                <button disabled={code.length !== 6} className="rounded-lg bg-[#1a7ded] px-4 font-display text-lg text-white disabled:opacity-50" onClick={add}>
                  Add
                </button>
              </div>
              {msg && <p className="mt-2 text-sm font-bold text-white/80">{msg}</p>}
            </div>
            <FindPlayers />
            {fst.incoming.length > 0 && (
              <div className="rounded-xl bg-bg-deep/60 p-4 ring-1 ring-white/15">
                <div className="mb-2 text-xs font-bold tracking-widest text-white/60 uppercase">Friend requests</div>
                <ul className="space-y-1.5">
                  {fst.incoming.map((r) => (
                    <li key={r.code} className="flex items-center gap-2 rounded-lg bg-black/25 px-3 py-2 text-white">
                      <span className="flex-1 font-extrabold">{r.name} added you</span>
                      <button className="rounded bg-play px-2.5 py-1 text-sm font-bold text-gold-ink" onClick={() => friends.accept(r.code)}>
                        Accept
                      </button>
                      <button className="rounded bg-white/15 px-2.5 py-1 text-sm font-bold" onClick={() => friends.decline(r.code)}>
                        Ignore
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {fst.outgoing.length > 0 && (
              <div className="rounded-xl bg-bg-deep/60 p-4 ring-1 ring-white/15">
                <div className="mb-2 text-xs font-bold tracking-widest text-white/60 uppercase">Waiting for an answer</div>
                <ul className="space-y-1.5">
                  {fst.outgoing.map((o) => (
                    <li key={o.code} className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-1.5 text-sm text-white">
                      <span className="flex-1">{o.name || o.code}</span>
                      <button className="rounded bg-white/10 px-2 py-0.5 text-xs font-bold" onClick={() => friends.cancel(o.code)}>
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="rounded-xl bg-bg-deep/60 p-4 ring-1 ring-white/15">
            <div className="mb-2 text-xs font-bold tracking-widest text-white/60 uppercase">Your friends</div>
            {sorted.length === 0 && <p className="rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-white/60">No friends yet. Add someone with their code, or with "+ Add friend" in your party.</p>}
            <ul className="space-y-2">
              {sorted.map((f) => {
                const on = fst.online.includes(f.code);
                const inMine = pst.members.some((m) => m.fc === f.code);
                const justSent = sent[f.code] && Date.now() - sent[f.code]! < 15000;
                return (
                  <li key={f.code} className="flex items-center gap-3 rounded-lg bg-black/25 px-3 py-2.5 text-white">
                    <span className={`h-3 w-3 shrink-0 rounded-full ${on ? "bg-ok" : "bg-white/25"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-xl leading-tight">{f.name}</span>
                      <span className="text-xs text-white/55">{inMine ? "In your party" : on ? "Online" : "Offline"}</span>
                    </span>
                    {on && !inMine && (
                      <button disabled={!!justSent} className="rounded-lg bg-[#1a7ded] px-3 py-1.5 font-display text-base text-white disabled:opacity-60" onClick={() => invite(f.code, f.name)}>
                        {justSent ? "Invite sent" : "Invite to party"}
                      </button>
                    )}
                    <button className="rounded bg-white/10 px-2 py-1 text-xs font-bold text-white/70 hover:bg-white/20" onClick={() => friends.remove(f.code)}>
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Short "what they're doing" for a player in the directory. */
function presenceStatus(p: Presence) {
  const m = MODES.find((x) => x.id === p.md);
  return p.st === "match" ? `Playing ${m?.name ?? "a match"}` : m ? `In the lobby · ${m.name}` : "In the lobby";
}

/**
 * A player's card (from a name in chat or a search): name, level, rank, what they're doing, and Add friend /
 * Mute / Report.
 */
function PlayerMenu({ p, onClose, anchor = "up" }: { p: { fc: string; name: string; lv?: number; rank?: string; st?: "lobby" | "match"; md?: string }; onClose: () => void; anchor?: "up" | "down" }) {
  const fst = useFriends();
  const w = useWorld();
  const [msg, setMsg] = useState("");
  const me = p.fc === fst.code;
  const isFriend = fst.friends.some((f) => f.code === p.fc);
  const asked = fst.outgoing.some((o) => o.code === p.fc);
  const muted = w.muted.includes(p.fc);
  return (
    <div className={`absolute left-0 z-30 w-60 rounded-xl bg-[#0b1d45] p-3 text-white shadow-[0_10px_30px_rgba(0,0,0,0.5)] ring-1 ring-white/25 ${anchor === "up" ? "bottom-full mb-1" : "top-full mt-1"}`} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-display text-xl leading-tight">{p.name}</div>
          <div className="text-xs text-white/60">
            {p.lv ? `Level ${p.lv}` : ""}
            {p.rank ? ` · ${p.rank}` : ""}
          </div>
          {p.st && <div className="text-xs font-bold text-ok">{presenceStatus(p as Presence)}</div>}
        </div>
        <button aria-label="Close" className="rounded p-0.5 text-white/60 hover:text-white" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      {me ? (
        <p className="mt-2 text-xs text-white/60">That's you.</p>
      ) : (
        <div className="mt-2 grid gap-1.5">
          <button
            disabled={isFriend || asked}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-[#1a7ded] py-1.5 font-display text-sm disabled:opacity-60"
            onClick={() => {
              const err = friends.add(p.fc, p.name);
              setMsg(err || `Friend request sent to ${p.name}`);
            }}
          >
            <UserPlus size={15} /> {isFriend ? "Friends" : asked ? "Request sent" : "Add friend"}
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button className="rounded-lg bg-white/10 py-1.5 text-sm font-bold hover:bg-white/20" onClick={() => world.mute(p.fc, !muted)}>
              {muted ? "Unmute" : "Mute"}
            </button>
            <button
              className="rounded-lg bg-[#7a1f2b] py-1.5 text-sm font-bold hover:bg-[#93283a]"
              onClick={() => {
                world.report(p.fc);
                setMsg(`Reported. You won't see ${p.name}'s messages any more.`);
              }}
            >
              Report
            </button>
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-xs font-bold text-white/80">{msg}</p>}
    </div>
  );
}

/**
 * World chat (lobby only): everyone online, filtered (see chatFilter.ts / world.ts). Click a name to add,
 * mute or report that player. Hidden when chat is off (Settings, or CrazyGames' setting).
 */
function WorldChat() {
  const w = useWorld();
  const save = getSave();
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem("dwroyale-chat-open") !== "0" && window.innerWidth >= 900;
    } catch {
      return window.innerWidth >= 900;
    }
  });
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [who, setWho] = useState<ChatLine | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** The chat key opened the (folded) chat: Enter with nothing typed folds it away again. */
  const byKey = useRef(false);
  // the open chat key (Settings → Keys, Enter by default) jumps to the chat box here too
  const chatKey = save.settings.binds.chat ?? "Enter";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.code !== chatKey || e.repeat || (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) return;
      if (friends.state.panel) return;
      e.preventDefault();
      setOpen((was) => {
        byKey.current = !was;
        return true;
      });
      window.setTimeout(() => inputRef.current?.focus(), 0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatKey]);
  const atBottom = useRef(true);
  useEffect(() => {
    try {
      localStorage.setItem("dwroyale-chat-open", open ? "1" : "0");
    } catch {
      /* fine */
    }
  }, [open]);
  useEffect(() => {
    const el = listRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [w.lines, open]);
  useEffect(() => {
    if (!err) return;
    const t = window.setTimeout(() => setErr(""), 3500);
    return () => window.clearTimeout(t);
  }, [err]);
  if (w.chatOff || save.settings.worldChat === false) return null;
  const send = () => {
    const t = text.trim();
    if (!t) return;
    const res = world.say(t);
    if (res) setErr(res);
    else setText("");
  };
  const note = err || w.notice;
  return (
    <div className="absolute bottom-10 left-3 z-20 w-[min(340px,calc(100%-24px))] max-sm:bottom-16" onClick={() => setWho(null)}>
      {open ? (
        <div className="flex flex-col overflow-hidden rounded-xl bg-[#071a44]/85 ring-1 ring-white/20 backdrop-blur-sm">
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-1.5">
            <MessageCircle size={16} className="text-play" />
            <span className="flex-1 font-display text-sm tracking-wide text-white uppercase">World chat</span>
            <span className="text-[11px] font-bold text-white/60">{w.status === "online" ? `${w.online} online` : w.status === "connecting" ? "Connecting..." : "Offline"}</span>
            <button aria-label="Find players" title="Find players" className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white" onClick={() => friends.show(true)}>
              <Search size={15} />
            </button>
            <button aria-label="Hide chat" title="Hide chat" className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white" onClick={() => setOpen(false)}>
              <X size={15} />
            </button>
          </div>
          <div
            ref={listRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            }}
            className="h-44 space-y-0.5 overflow-y-auto px-3 py-2 text-[13px] leading-snug [@media(max-height:560px)]:h-24"
          >
            {w.lines.length === 0 && <p className="py-6 text-center text-xs text-white/45">{w.status === "online" ? "Say hi to everyone online!" : w.status === "offline" ? "Can't reach world chat right now. Trying again..." : "Connecting to world chat..."}</p>}
            {w.lines.map((l) => (
              <div key={l.id} className="relative break-words text-white/90">
                <button className="mr-1 font-extrabold text-[#7fc4ff] hover:underline" onClick={(e) => { e.stopPropagation(); setWho(who?.id === l.id ? null : l); }}>
                  {l.name}:
                </button>
                {l.x}
                {who?.id === l.id && <PlayerMenu p={{ fc: l.fc, name: l.name }} onClose={() => setWho(null)} anchor={w.lines.indexOf(l) < 3 ? "down" : "up"} />}
              </div>
            ))}
          </div>
          {note && <div className="px-3 pb-1 text-[11px] font-bold text-gold">{note}</div>}
          <form
            className="flex gap-1.5 border-t border-white/10 p-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={inputRef}
              value={text}
              maxLength={MAX_CHAT}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                // Esc, or Enter with nothing typed: leave the chat box (and fold it away if the chat key opened it)
                if (e.key === "Escape" || (e.key === "Enter" && !text.trim())) {
                  e.preventDefault();
                  setText("");
                  e.currentTarget.blur();
                  if (byKey.current) setOpen(false);
                  byKey.current = false;
                }
              }}
              placeholder={w.status === "online" ? `Message everyone (${keyLabel(chatKey)} to chat)` : "Connecting..."}
              aria-label="World chat message"
              className="w-0 flex-1 rounded-lg bg-black/35 px-2.5 py-1.5 text-sm text-white outline-none placeholder:text-white/35 focus:ring-1 focus:ring-[#1a7ded]"
            />
            <button type="submit" aria-label="Send" disabled={!text.trim()} className="grid w-9 place-items-center rounded-lg bg-[#1a7ded] text-white disabled:opacity-40">
              <Send size={15} />
            </button>
          </form>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full bg-[#071a44]/85 px-3 py-2 text-white ring-1 ring-white/25 hover:bg-[#0b2a66]">
          <MessageCircle size={17} className="text-play" />
          <span className="font-display text-sm uppercase">World chat</span>
          {w.status === "online" && <span className="text-xs font-bold text-white/60">{w.online} online</span>}
        </button>
      )}
    </div>
  );
}

/** Find players by name (or friend code): who's online now, with what they're doing, plus your friends. */
function FindPlayers() {
  const w = useWorld();
  const fst = useFriends();
  const [q, setQ] = useState(w.query);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => () => world.clearSearch(), []);
  const go = () => world.search(q);
  // friends that match (they show even when offline)
  const ql = q.trim().toLowerCase();
  const friendHits = w.results ? fst.friends.filter((f) => ql && (f.name.toLowerCase().includes(ql) || f.code === q.trim().toUpperCase()) && !w.results!.some((r) => r.fc === f.code)) : [];
  return (
    <div className="rounded-xl bg-bg-deep/60 p-4 ring-1 ring-white/15">
      <div className="mb-2 text-xs font-bold tracking-widest text-white/60 uppercase">Find players</div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 16))}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Player name"
          aria-label="Player name"
          className="w-0 flex-1 rounded-lg bg-black/30 px-3 py-2.5 text-white outline-none placeholder:text-white/30"
        />
        <button type="submit" className="flex items-center gap-1 rounded-lg bg-[#1a7ded] px-3 font-display text-lg text-white" aria-label="Search">
          <Search size={16} /> Find
        </button>
      </form>
      <p className="mt-1 text-[11px] text-white/45">{w.status === "online" ? `${w.online} player${w.online === 1 ? "" : "s"} online. Leave it empty to see who's on.` : "Connecting..."}</p>
      {w.searching && <p className="mt-2 text-sm text-white/70">Searching...</p>}
      {w.results && !w.searching && (
        <ul className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
          {w.results.length === 0 && friendHits.length === 0 && <li className="rounded-lg bg-black/20 px-3 py-3 text-center text-sm text-white/60">{w.query ? "Nobody online by that name." : "Nobody else is online right now."}</li>}
          {w.results.map((p) => (
            <li key={p.fc} className="relative">
              <button className="flex w-full items-center gap-2 rounded-lg bg-black/25 px-3 py-2 text-left text-white hover:bg-black/40" onClick={() => setOpen(open === p.fc ? null : p.fc)}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{p.name}</span>
                  <span className="block truncate text-xs text-white/55">
                    Lv {p.lv}
                    {p.rank ? ` · ${p.rank}` : ""} · {presenceStatus(p)}
                  </span>
                </span>
                {fst.friends.some((f) => f.code === p.fc) && <span className="rounded bg-ok/20 px-1.5 text-[10px] font-bold text-ok">FRIEND</span>}
              </button>
              {open === p.fc && <PlayerMenu p={p} onClose={() => setOpen(null)} anchor="down" />}
            </li>
          ))}
          {friendHits.map((f) => (
            <li key={f.code} className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2 text-white">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white/25" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{f.name}</span>
                <span className="text-xs text-white/55">Friend · offline</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "<name> added you" and other friend popups: in the lobby and during every match. */
function FriendPopups({ inMatch }: { inMatch: boolean }) {
  const fst = useFriends();
  const pst = useParty();
  const notes = fst.notes;
  // thank-yous and info fade by themselves; requests and invites wait for an answer
  useEffect(() => {
    const auto = notes.filter((n) => n.kind === "accepted" || n.kind === "info");
    if (!auto.length) return;
    const t = window.setTimeout(() => auto.forEach((n) => friends.dismiss(n.id)), 6000);
    return () => window.clearTimeout(t);
  }, [notes]);
  if (!notes.length) return null;
  return (
    <div className="pointer-events-none absolute top-20 right-3 z-50 flex w-72 flex-col gap-2">
      {notes.map((n) => (
        <div key={n.id} className="pop-in pointer-events-auto rounded-xl bg-[#0b2a66]/95 p-3 text-white shadow-[0_8px_24px_rgba(0,0,0,0.45)] ring-2 ring-white/30">
          <div className="font-display text-lg leading-tight">
            {n.kind === "request" ? `${n.name} added you!` : n.kind === "accepted" ? `${n.name} accepted your friend request` : n.kind === "invite" ? `${n.name} invited you to their party` : n.text}
          </div>
          {n.kind === "request" && (
            <div className="mt-2 flex gap-2">
              <button
                className="flex-1 rounded bg-play py-1.5 text-sm font-bold text-gold-ink"
                onClick={() => {
                  friends.accept(n.code);
                  friends.dismiss(n.id);
                }}
              >
                Add back
              </button>
              <button className="rounded bg-white/15 px-3 py-1.5 text-sm font-bold" onClick={() => friends.dismiss(n.id)}>
                Later
              </button>
            </div>
          )}
          {n.kind === "invite" && (
            <div className="mt-2 flex gap-2">
              <button
                disabled={inMatch}
                className="flex-1 rounded bg-play py-1.5 text-sm font-bold text-gold-ink disabled:opacity-60"
                onClick={() => {
                  const sv = getSave();
                  if (!(pst.status === "party" && pst.code === n.party)) party.join(n.party, sv.name, sv.skinId);
                  friends.answerInvite(n.id, true);
                }}
              >
                {inMatch ? "Accept after this match" : "Accept"}
              </button>
              <button className="rounded bg-white/15 px-3 py-1.5 text-sm font-bold" onClick={() => friends.answerInvite(n.id, false)}>
                Decline
              </button>
            </div>
          )}
          {n.kind === "request" && inMatch && <div className="mt-1 text-[11px] text-white/60">Press Esc to free the mouse, or answer later in Friends.</div>}
        </div>
      ))}
    </div>
  );
}

function PartyPanel({ onClose, onPlay }: { onClose: () => void; onPlay: () => void }) {
  const save = getSave();
  const pst = useParty();
  const fst = useFriends();
  const [code, setCode] = useState("");
  const island = modeById(pst.status === "party" && !pst.leader ? pst.modeId : save.modeId).map === "island";
  const squad = pst.status === "party" && !pst.leader ? pst.squad : (save.squad ?? "solo");
  const inParty = pst.status === "party";
  const busy = pst.status === "creating" || pst.status === "joining";
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-bg-deep/60 p-4">
      <div className="pop-in max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-panel p-5 shadow-2xl">
        <div className="mb-1 flex items-center justify-between">
          <div className="font-display text-2xl">Party</div>
          <button aria-label="Close" onClick={onClose} className="rounded-lg bg-bg-deep/40 p-1.5">
            <X size={18} />
          </button>
        </div>
        {island && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(["solo", "duos"] as const).map((q) => (
              <button
                key={q}
                disabled={inParty && !pst.leader}
                onClick={() => patchSave({ squad: q })}
                className={`rounded-xl py-2 font-display text-lg uppercase ${squad === q ? "bg-play text-gold-ink" : "bg-bg-deep/40 text-white"} disabled:opacity-80`}
              >
                {q}
              </button>
            ))}
          </div>
        )}
        {inParty ? (
          <>
            <div className="mb-3 rounded-xl bg-bg-deep/50 p-3 text-center">
              <div className="text-xs font-bold tracking-widest text-muted uppercase">Party code</div>
              <div className="font-display text-4xl tracking-[0.3em] text-play select-all">{pst.code}</div>
              <div className="text-xs text-muted">{pst.leader ? "Friends type this code in their lobby (Party → Join) to play with you." : `${modeById(pst.modeId).name}${modeById(pst.modeId).map === "island" ? ` · ${pst.squad}` : ""} · the leader starts the match`}</div>
            </div>
            <ul className="mb-4 space-y-2">
              {pst.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl bg-bg-deep/40 px-3 py-2">
                  <span className="font-extrabold">
                    {m.name}
                    {m.id === pst.myId ? " (you)" : ""}
                  </span>
                  {m.id !== pst.myId && m.fc && m.fc !== fst.code && !fst.friends.some((f) => f.code === m.fc) && (
                    <button className="ml-auto mr-2 rounded bg-white/15 px-2 py-0.5 text-xs font-bold hover:bg-white/25" onClick={() => friends.add(m.fc!, m.name)}>
                      {fst.outgoing.some((o) => o.code === m.fc) ? "Request sent" : "+ Add friend"}
                    </button>
                  )}
                  <span className={`text-xs font-bold ${m.leader ? "text-gold" : "text-ok"}`}>{m.leader ? "Leader" : "Ready"}</span>
                </li>
              ))}
              {pst.members.length < 2 && <li className="rounded-xl border border-dashed border-white/25 px-3 py-2 text-sm text-muted">Waiting for friends to join…</li>}
            </ul>
            <div className="flex gap-2">
              <button className="flex-1 rounded-xl bg-bg-deep/40 py-3 font-bold" onClick={() => party.leave()}>
                Leave party
              </button>
              {pst.leader && (
                <button
                  className="flex-1 rounded-xl bg-play py-3 font-display text-gold-ink"
                  onClick={() => {
                    onClose();
                    onPlay();
                  }}
                >
                  Play
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Play with friends: make a party and give them the code, or join a friend's party with theirs. It's free and connects your browsers directly.</p>
            <button
              disabled={busy}
              className="mb-3 w-full rounded-xl bg-play py-3 font-display text-xl text-gold-ink disabled:opacity-60"
              onClick={() => party.create(save.name, save.skinId, save.modeId, save.squad ?? "solo")}
            >
              {pst.status === "creating" ? "Making party…" : "Create party"}
            </button>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(cleanCode(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && code.length === 5) party.join(code, save.name, save.skinId);
                }}
                placeholder="CODE"
                aria-label="Party code"
                maxLength={5}
                className="w-0 flex-1 rounded-xl bg-bg-deep/50 px-3 py-3 text-center font-display text-2xl tracking-[0.3em] uppercase outline-none placeholder:text-white/25"
              />
              <button disabled={busy || code.length !== 5} className="rounded-xl bg-[#1a7ded] px-5 font-display text-lg text-white disabled:opacity-50" onClick={() => party.join(code, save.name, save.skinId)}>
                {pst.status === "joining" ? "Joining…" : "Join"}
              </button>
            </div>
            {pst.status === "error" && <p className="mt-3 text-sm font-bold text-danger">{pst.error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

/** Fortnite-style matchmaking status: elapsed time, players found and the countdown to the spawn island. */
function QueueCard({ queue, onCancel, compact = false }: { queue: QueueState; onCancel: () => void; compact?: boolean }) {
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const total = queue.duel ? 2 : LOBBY_SIZE;
  const bots = queue.duel ? 0 : queue.fill;
  const filled = Math.min(total, queue.found + bots);
  const status = queue.duel
    ? queue.found >= 2
      ? "Opponent found · starting"
      : "Looking for an opponent"
    : queue.left > 0.05
      ? `Finding players · ${queue.found} found`
      : filled >= total
        ? "Lobby full · match starting"
        : `Adding bots · ${filled}/${total}`;
  return (
    <div className={`w-64 overflow-hidden rounded-lg border-2 border-white/60 bg-[#06163d]/90 text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)] sm:w-80 ${compact ? "flex items-center gap-3 px-3 py-2" : ""}`}>
      {compact ? (
        <>
          <span className="queue-spin h-4 w-4 rounded-full border-2 border-white/30 border-t-[#ffd84a]" />
          <div className="flex-1">
            <div className="font-display text-sm leading-none text-white">Matchmaking {mmss(queue.t)}</div>
            <div className="text-[11px] font-bold text-white/65">
              {filled}/{total} · {queue.duel ? "1v1" : queue.left > 0.05 ? `bots in ${Math.ceil(queue.left)}s` : "adding bots"}
            </div>
          </div>
          <button onClick={onCancel} className="rounded bg-white/15 px-2 py-1 font-display text-xs text-white hover:bg-white/25">
            Cancel
          </button>
        </>
      ) : (
        <div className="px-3 py-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="queue-spin h-4 w-4 rounded-full border-2 border-white/30 border-t-[#ffd84a]" />
              <span className="font-display text-lg leading-none text-white italic">Matchmaking</span>
            </div>
            <span className="font-display text-lg leading-none text-[#ffd84a] tabular-nums">{mmss(queue.t)}</span>
          </div>
          <div className="mt-1.5 text-xs font-bold text-white/75">{status}</div>
          <div className="mt-2 flex items-center gap-[3px]">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-sm transition-colors ${i < queue.found ? "bg-[#ffd84a]" : i < filled ? "bg-[#7fc4ff]" : "bg-white/15"}`} />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] font-bold text-white/60">
            <span>
              {filled}/{total} players{bots > 0 ? ` · ${bots} bots` : ""}
            </span>
            <span>{queue.duel ? "Real players only" : queue.left > 0.05 ? `Bots fill in ${Math.ceil(queue.left)}s` : "Filling with bots"}</span>
          </div>
        </div>
      )}
    </div>
  );
}

const MODE_ART: Record<string, string> = { royale: modeRoyaleArt, duel: modeDuelArt, boxfight: modeBoxArt, freebuild: modeFreeArt };

function ModeArt({ id }: { id: string }) {
  const mode = modeById(id);
  const art = MODE_ART[mode.id] ?? (mode.map === "island" ? modeRoyaleArt : modeDuelArt);
  return (
    <div className="relative h-24 w-full overflow-hidden" style={{ background: mode.accent }}>
      <img src={art} alt="" className="absolute inset-0 z-10 h-full w-full object-cover" draggable={false} />
      <div className="absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-black/40 to-transparent" />
      <div className="absolute top-3 left-3 z-20 font-display text-sm text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">{mode.kicker}</div>
    </div>
  );
}

function ModeSelect({ selected, onPick, onBack }: { selected: string; onPick: (id: ModeId) => void; onBack: () => void }) {
  const [id, setId] = useState<ModeId>((MODES.some((m) => m.id === selected) ? selected : "royale") as ModeId);
  const ranked = !!getSave().ranked;
  const rp = getSave().rp ?? 0;
  const brRanked = getSave().brRanked !== false;
  const brRp = getSave().brRp ?? 0;
  const blurb: Record<string, string[]> = {
    royale: ["Drop from the ferry onto Driftwood Isle", "15 rivals, loot, cars and the storm", "Last one standing wins"],
    duel: ["Skybox arena on the build grid", "Full mats, AR, pump, SMG and sniper", "First to 5 rounds · builds reset each round"],
    boxfight: ["Frostbite Lodge: a snowed-in winter hall · no builds to start", "500 wood, 300 brick & 300 metal a round", "First to 5 rounds · real players"],
    freebuild: ["The build arena all to yourself", "Infinite mats · no enemies · no rounds", "Practise builds and edits · clear builds from the pause menu"],
  };
  return (
    <div className="flex h-full flex-col p-3 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-bg-deep/85 text-white shadow-lg hover:bg-panel">
            <ChevronLeft size={24} />
          </button>
          <h1 className="font-display text-3xl uppercase italic sm:text-4xl">Select mode</h1>
        </div>
        <Currencies onSettings={onBack} />
      </div>
      <div className="settings-scroll grid min-h-0 flex-1 auto-rows-max grid-cols-1 content-start gap-4 overflow-y-auto sm:grid-cols-2">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            onClick={() => setId(mode.id)}
            onDoubleClick={() => onPick(mode.id)}
            className={`overflow-hidden rounded-2xl border-2 text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform hover:-translate-y-0.5 ${id === mode.id ? "border-play shadow-[0_0_0_3px_#ffd21f,0_8px_24px_rgba(0,0,0,0.45)]" : "border-white/40"} bg-[#0b2a66]/90`}
          >
            <div className="[&>div]:h-40 sm:[&>div]:h-52">
              <ModeArt id={mode.id} />
            </div>
            <div className="p-4">
              <div className="font-display text-xs tracking-widest text-play uppercase">{mode.kicker}</div>
              <div className="font-display text-3xl leading-none uppercase italic">{mode.name}</div>
              <ul className="mt-2 space-y-0.5 text-sm font-bold text-white/75">
                {(blurb[mode.id] ?? [mode.detail]).map((l) => (
                  <li key={l}>· {l}</li>
                ))}
              </ul>
              {mode.id === "duel" && <RankedSwitch on={ranked} rp={rp} label={`Win +${RANK_WIN_RP} trophies · loss −${RANK_LOSS_RP} · gold & gems for wins`} onToggle={() => {
                setId("duel");
                patchSave({ ranked: !ranked });
              }} />}
              {mode.map === "island" && <RankedSwitch on={brRanked} rp={brRp} label="Trophies for where you place and your eliminations · gold & gems for a top 5" onToggle={() => {
                setId(mode.id);
                patchSave({ brRanked: !brRanked });
              }} />}
            </div>
          </button>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <button className="play-btn w-64 rounded-lg py-3 font-display text-2xl text-[#2a1d00] uppercase italic" onClick={() => onPick(id)}>
          Select
        </button>
      </div>
    </div>
  );
}

function SettingsScreen({ onBack }: { onBack: () => void }) {
  const save = getSave();
  const [tab, setTab] = useState<"graphic" | "control" | "edit" | "keys" | "pad" | "net" | "audio">("graphic");
  const [capture, setCapture] = useState<Action | null>(null);
  const s = save.settings;

  useEffect(() => {
    if (!capture) return;
    const fn = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.code !== "Escape") setBind(capture, e.code);
      setCapture(null);
    };
    // reset edit can also take the scroll wheel or a mouse button
    const wheel = (e: WheelEvent) => {
      if (capture !== "resetEdit") return;
      e.preventDefault();
      setBind(capture, "MouseWheel");
      setCapture(null);
    };
    // any action can take the middle mouse button or the side buttons (left and right click stay fire / aim)
    const mouse = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) return;
      e.preventDefault();
      setBind(capture, e.button === 1 ? "Mouse3" : e.button === 3 ? "Mouse4" : "Mouse5");
      setCapture(null);
    };
    window.addEventListener("keydown", fn, true);
    window.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("mousedown", mouse, true);
    return () => {
      window.removeEventListener("keydown", fn, true);
      window.removeEventListener("wheel", wheel, true);
      window.removeEventListener("mousedown", mouse, true);
    };
  }, [capture]);

  const tabs = [
    { id: "graphic" as const, icon: Monitor, label: "Graphic" },
    { id: "control" as const, icon: Crosshair, label: "Control" },
    { id: "edit" as const, icon: Pencil, label: "Edit" },
    { id: "keys" as const, icon: Keyboard, label: "Keys" },
    { id: "pad" as const, icon: Gamepad2, label: "Gamepad" },
    { id: "net" as const, icon: Cloud, label: "Network" },
    { id: "audio" as const, icon: Volume2, label: "Audio" },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 overflow-x-auto bg-bg-deep px-2 py-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex h-12 min-w-12 items-center gap-2 rounded-lg px-3 ${tab === t.id ? "bg-panel" : "text-muted"}`}
          >
            <t.icon size={18} />
            <span className="hidden font-extrabold sm:inline">{t.label}</span>
          </button>
        ))}
      </div>
      <div className="settings-scroll min-h-0 flex-1 overflow-y-auto p-3 sm:p-6">
        <div className="max-w-xl space-y-2">
          {tab === "graphic" && (
            <>
              <CycleRow label="Quality" value={s.quality} options={["low", "medium", "high"]} onChange={(quality) => patchSettings({ quality: quality as SettingsT["quality"] })} />
              <CycleRow label="Render distance" value={s.renderDistance} options={["low", "medium", "high"]} onChange={(renderDistance) => patchSettings({ renderDistance: renderDistance as SettingsT["renderDistance"] })} />
              <CycleRow label="Potato graphics" value={s.potatoGraphics ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ potatoGraphics: v === "On" })} />
              {s.potatoGraphics && <p className="px-1 text-xs text-white/55">Lower render resolution, shorter view distance and no anti-aliasing or shadows. Applies next match.</p>}
              <CycleRow label="Shadows" value={s.shadows ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ shadows: v === "On" })} />
              <CycleRow label="Crosshair" value={s.showCrosshair ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ showCrosshair: v === "On" })} />
              <CycleRow label="FPS limit" value={s.fpsLimit === 0 ? "Unlimited" : String(s.fpsLimit)} options={["30", "60", "120", "144", "165", "240", "300", "Unlimited"]} onChange={(v) => patchSettings({ fpsLimit: v === "Unlimited" ? 0 : Number(v) })} />
              <SliderRow label="Field of view" value={s.fov ?? 80} min={65} max={105} suffix="°" onChange={(fov) => patchSettings({ fov })} />
              <SliderRow label="Brightness" value={s.brightness ?? 100} min={60} max={150} suffix="%" onChange={(brightness) => patchSettings({ brightness })} />
              <CycleRow label="Camera shake" value={s.cameraShake === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ cameraShake: v === "On" })} />
              <SliderRow label="UI scale" value={s.uiScale} min={80} max={120} suffix="%" onChange={(uiScale) => patchSettings({ uiScale })} />
            </>
          )}
          {tab === "control" && (
            <>
              <SliderRow label="Look sensitivity" value={s.mouseSens} min={1} max={100} suffix="%" onChange={(mouseSens) => patchSettings({ mouseSens })} />
              <SliderRow label="Aim sensitivity" value={s.adsSens} min={20} max={100} suffix="%" onChange={(adsSens) => patchSettings({ adsSens })} />
              <CycleRow label="Invert Y" value={s.invertY ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ invertY: v === "On" })} />
              <CycleRow label="Aim (right click)" value={s.aimToggle ? "Toggle" : "Hold"} options={["Hold", "Toggle"]} onChange={(v) => patchSettings({ aimToggle: v === "Toggle" })} />
              <CycleRow label="Turbo building" value={s.turboBuild === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ turboBuild: v === "On" })} />
              <CycleRow label="Auto material change" value={s.autoMaterial === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ autoMaterial: v === "On" })} />
              <CycleRow label="Reset building choice" value={s.resetBuildChoice ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ resetBuildChoice: v === "On" })} />
              <CycleRow label="Sprint by default" value={s.sprintByDefault === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ sprintByDefault: v === "On" })} />
              <CycleRow label="Scroll wheel switches weapons" value={s.scrollWeapons ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ scrollWeapons: v === "On" })} />
              <CycleRow label="Auto open doors" value={s.autoOpenDoors === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ autoOpenDoors: v === "On" })} />
            </>
          )}
          {tab === "edit" && (
            <>
              <div className="rounded-xl bg-panel/60 p-3">
                <div className="font-display text-lg uppercase italic">Quick Edit</div>
                <p className="mt-1 text-xs text-white/60">Press your edit key and the edit is made right where your crosshair is, no tile picking: on a wall, bottom = door, middle = window, top = half wall; a floor or cone loses the corner you look at; stairs turn half-width. Press it again on a cut-out part to put the piece back.</p>
              </div>
              <CycleRow label="Quick Edit" value={s.quickEdit ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ quickEdit: v === "On" })} />
              <CycleRow label="Tap an edited tile to reset" value={s.quickEditReset === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ quickEditReset: v === "On" })} />
              <CycleRow label="Stay in edit after a tap" value={s.quickEditStay ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ quickEditStay: v === "On" })} />
              <CycleRow label="Wall: middle tap makes" value={s.quickEditMiddle === "arch" ? "Arch" : "Window"} options={["Window", "Arch"]} onChange={(v) => patchSettings({ quickEditMiddle: v === "Arch" ? "arch" : "window" })} />
              <div className="pt-3 font-display text-lg uppercase italic">Editing</div>
              <CycleRow label="Confirm edit on release" value={s.editOnRelease === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ editOnRelease: v === "On" })} />
              <CycleRow
                label="Reset edit"
                value={keyLabel(s.binds.resetEdit ?? "MouseWheel")}
                options={["Scroll wheel", "Middle mouse", "Mouse 4", "Mouse 5", "G"]}
                onChange={(v) => setBind("resetEdit", ({ "Scroll wheel": "MouseWheel", "Middle mouse": "Mouse3", "Mouse 4": "Mouse4", "Mouse 5": "Mouse5", G: "KeyG" } as Record<string, string>)[v] ?? "MouseWheel")}
              />
              <p className="px-1 text-xs text-white/55">Edit key: {keyLabel(s.binds.edit)} (change it in the Keys tab).</p>
            </>
          )}
          {tab === "keys" && (
            <>
              <button className="mb-2 rounded-lg bg-panel px-3 py-2 text-sm font-extrabold" onClick={() => resetBinds()}>
                Reset all binds
              </button>
              {(Object.keys(s.binds) as Action[]).map((action) => (
                <div key={action} className="flex items-center gap-2 rounded-lg bg-panel/80">
                  <div className="w-36 px-3 py-2 text-sm font-bold capitalize">{action === "resetEdit" ? "reset edit" : action === "rotate" ? "rotate build" : action === "menu" ? "game menu" : action === "drop" ? "drop item" : action === "chat" ? "open chat" : action}</div>
                  <button className={`flex-1 rounded-md py-2 font-extrabold ${capture === action ? "bg-gold text-gold-ink" : "bg-bg-deep/50"}`} onClick={() => setCapture(action)}>
                    {capture === action ? (action === "resetEdit" ? "Press a key, mouse button or scroll" : "Press a key or mouse button") : keyLabel(s.binds[action])}
                  </button>
                </div>
              ))}
            </>
          )}
          {tab === "pad" && (
            <>
              <PadBinds padBinds={s.padBinds} />
              <SliderRow label="Look speed" value={s.gamepadSens} min={10} max={100} suffix="%" onChange={(gamepadSens) => patchSettings({ gamepadSens })} />
              <SliderRow label="Deadzone" value={s.deadzone} min={5} max={40} suffix="%" onChange={(deadzone) => patchSettings({ deadzone })} />
              <CycleRow label="Aim assist" value={s.aimAssist ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ aimAssist: v === "On" })} />
            </>
          )}
          {tab === "net" && (
            <>
              <CycleRow label="Region label" value={s.region} options={["Local", "Nearby", "Far"]} onChange={(region) => patchSettings({ region })} />
              <CycleRow label="Show FPS" value={s.showNet ? "On" : "Off"} options={["Off", "On"]} onChange={(v) => patchSettings({ showNet: v === "On" })} />
              <div className="pt-3 font-display text-lg uppercase italic">Chat</div>
              {crazy.chatDisabled ? (
                <p className="rounded-lg bg-panel/60 px-3 py-2 text-sm text-white/70">Chat is turned off on this site.</p>
              ) : (
                <>
                  <CycleRow label="World chat (lobby)" value={s.worldChat === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ worldChat: v === "On" })} />
                  <CycleRow label="Match chat" value={s.matchChat === false ? "Off" : "On"} options={["Off", "On"]} onChange={(v) => patchSettings({ matchChat: v === "On" })} />
                  <div className="flex items-center gap-2 rounded-lg bg-panel/80">
                    <div className="w-44 px-3 py-2 text-sm font-bold">Open chat key</div>
                    <button className={`flex-1 rounded-md py-2 font-extrabold ${capture === "chat" ? "bg-gold text-gold-ink" : "bg-bg-deep/50"}`} onClick={() => setCapture("chat")}>
                      {capture === "chat" ? "Press a key or mouse button" : keyLabel(s.binds.chat ?? "Enter")}
                    </button>
                    <button className="rounded-md bg-bg-deep/50 px-3 py-2 text-xs font-bold text-white/70 hover:text-white" onClick={() => setBind("chat", "Enter")}>
                      Default
                    </button>
                  </div>
                  <p className="px-1 text-xs text-white/55">Press it in a match to open the chat box (or in the lobby to jump to world chat). Enter sends, Esc closes.</p>
                  <MutedRow />
                  <p className="px-1 text-xs text-white/55">Chat is filtered: bad words are hidden and links, e-mails and phone numbers are removed. Never share personal information. Mute or report a player by clicking their name in chat.</p>
                </>
              )}
            </>
          )}
          {tab === "audio" && (
            <>
              <SliderRow label="Master" value={s.master} min={0} max={100} suffix="%" onChange={(master) => patchSettings({ master })} />
              <SliderRow label="Effects" value={s.sfx} min={0} max={100} suffix="%" onChange={(sfx) => patchSettings({ sfx })} />
            </>
          )}
        </div>
      </div>
      <div className="flex justify-end p-3">
        <button className="rounded-xl bg-panel px-6 py-3 font-display" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function CycleRow({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const i = Math.max(0, options.indexOf(value));
  const shift = (d: number) => onChange(options[(i + d + options.length) % options.length]!);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-panel/85">
      <div className="w-40 px-3 py-3 text-sm font-bold">{label}</div>
      <button aria-label={`Previous ${label}`} className="grid h-10 w-10 place-items-center rounded-md bg-line" onClick={() => shift(-1)}>
        <ChevronLeft size={18} />
      </button>
      <div className="flex-1 text-center font-extrabold">{value}</div>
      <button aria-label={`Next ${label}`} className="grid h-10 w-10 place-items-center rounded-md bg-line" onClick={() => shift(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

/** Settings: how many players you've muted, and unmute them all. */
function MutedRow() {
  const w = useWorld();
  return (
    <div className="flex items-center gap-2 rounded-lg bg-panel/80 px-3 py-2">
      <div className="flex-1 text-sm font-bold">Muted players: {w.muted.length}</div>
      <button disabled={!w.muted.length} className="rounded-md bg-bg-deep/50 px-3 py-1.5 text-sm font-extrabold disabled:opacity-40" onClick={() => w.muted.forEach((fc) => world.mute(fc, false))}>
        Unmute all
      </button>
    </div>
  );
}

function SliderRow({ label, value, min, max, suffix, onChange }: { label: string; value: number; min: number; max: number; suffix: string; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-3 rounded-lg bg-panel/85 px-3 py-3">
      <span className="w-40 text-sm font-bold">{label}</span>
      <input className="range flex-1" type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-14 text-right font-extrabold">
        {Math.round(value)}
        {suffix}
      </span>
    </label>
  );
}

const emptyPad = (): PadInput => ({
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  jump: false,
  fire: false,
  aim: false,
  crouch: false,
  edit: false,
  reload: false,
  wall: false,
  floor: false,
  ramp: false,
  roof: false,
  material: false,
});

const LOAD_ART = [loadSquad, loadGlide, loadChest];

/** Full-screen loading art with a progress bar, shown until the first frame of the match. */
function LoadingScreen({ progress, label, title, sub, fading }: { progress: number; label: string; title: string; sub: string; fading: boolean }) {
  const [pick] = useState(() => ({ art: LOAD_ART[Math.floor(Math.random() * LOAD_ART.length)]! }));
  return (
    <div className={`load-fade absolute inset-0 z-[60] overflow-hidden bg-[#06163d] ${fading ? "pointer-events-none opacity-0" : "opacity-100"}`}>
      <img src={pick.art} alt="" className="load-art absolute inset-0 h-full w-full object-cover" draggable={false} />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#06163d]/85 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#06163d] via-[#06163d]/80 to-transparent" />
      <div className="absolute top-5 left-6 sm:top-8 sm:left-10">
        <div className="font-display text-4xl leading-none text-white uppercase italic drop-shadow-[0_3px_0_rgba(0,0,0,0.45)] sm:text-6xl">{title}</div>
        <div className="mt-1 font-display text-base tracking-widest text-play uppercase drop-shadow sm:text-xl">{sub}</div>
      </div>
      <div className="absolute inset-x-6 bottom-6 sm:inset-x-10 sm:bottom-9">
        <div className="flex items-end justify-between gap-4 pb-1.5">
          <div className="font-display text-lg tracking-wide text-white uppercase italic sm:text-2xl">{label}</div>
          <div className="font-display text-lg text-white/80 sm:text-2xl">{Math.round(progress * 100)}%</div>
        </div>
        <div className="h-3.5 overflow-hidden rounded-full border-2 border-white/70 bg-black/45 sm:h-4">
          <div className="load-fill h-full rounded-full" style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

function Match({ modeId, duos, net, bots, onExit, onRequeue }: { modeId: string; duos: boolean; net: MatchStart | null; bots: number; onExit: () => void; onRequeue: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pad = useRef<PadInput>(emptyPad());
  const api = useRef<{ dispose: () => void; spectateNext: () => void; setPaused: (p: boolean) => void; swapSlots: (a: number, b: number) => void; dropItem: (item: number) => void; setBag: (open: boolean) => void; setEmotes: (open: boolean) => void; playEmote: (id: string) => void; clearBuilds?: () => void; setChat?: (open: boolean) => void } | null>(null);
  // match chat: the chat key (Enter by default) opens it in every match, unless chat is turned off
  const chatAllowed = !crazy.chatDisabled && getSave().settings.matchChat !== false;
  const [chatOpen, setChatOpen] = useState(false);
  const chatOpenRef = useRef(false);
  chatOpenRef.current = chatOpen;
  const [showSettings, setShowSettings] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [emotesOpen, setEmotesOpen] = useState(false);
  const [hud, setHud] = useState<HudState | null>(null);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [rankChange, setRankChange] = useState<RankChange | null>(null);
  /** Eliminated in battle royale: results hidden to watch the rest of the match. */
  const [specView, setSpecView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);
  const applied = useRef(false);
  const [coarse, setCoarse] = useState(false);
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [load, setLoad] = useState({ p: 0.04, label: "Loading characters" });
  const loadStart = useRef(0);
  const [loadState, setLoadState] = useState<"loading" | "fading" | "done">("loading");

  useEffect(() => {
    setCoarse(window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 800);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dead = false;
    applied.current = false;
    const save = getSave();
    const island = modeById(modeId).map === "island";
    setLoadState("loading");
    loadStart.current = performance.now();
    setLoad({ p: 0.06, label: "Loading characters" });
    const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    void import("@/game/player/character")
      .then(({ whenWorkerReady, whenOutfitsReady }) => {
        setLoad({ p: 0.22, label: "Loading weapons" });
        // outfit models: yours, the other players', and the ones bots wear (never waits more than 10 s:
        // anyone still loading shows in their outfit's colours)
        const outfits = [save.skinId, ...(net?.players ?? []).map((p) => p.skin), ...(island ? BOT_SKINS : [])];
        return whenWorkerReady().then(() => Promise.race([whenOutfitsReady(outfits), new Promise<void>((r) => window.setTimeout(r, 10000))]));
      })
      .then(() => {
        setLoad({ p: 0.48, label: island ? "Loading Driftwood Isle" : "Loading arena" });
        return import("@/game/core/engine");
      })
      .then(async (m) => {
        setLoad({ p: 0.72, label: island ? "Building houses and placing loot" : "Building the arena" });
        // let the loading screen paint before the (blocking) world build
        await nextPaint();
        return m;
      })
      .then(({ mountMatch }) => {
      if (dead) return;
      try {
        api.current = mountMatch(canvas, {
          modeId,
          skinId: save.skinId,
          pickaxeId: save.pickaxeId,
          backpackId: save.backpackId,
          gliderId: save.gliderId,
          getSettings: () => (crazy.muted ? { ...getSave().settings, master: 0 } : getSave().settings),
          pad: pad.current,
          bots,
          duos,
          net: net ? { start: net, myId: party.state.myId, host: party.state.leader, send: (m, o) => party.sendGame(m, o), onMessage: (fn) => party.onGame(fn) } : undefined,
          pregame: urlNumber("pregame") ?? 60,
          onHud: (h) => {
            if (dead) return;
            setHud(h);
            setLoadState((s) => (s === "loading" ? "fading" : s));
          },
          onEnd: (r) => {
            if (applied.current) return;
            applied.current = true;
            crazy.gameplayStop();
            if (r.win) crazy.happytime();
            if (modeById(modeId).aim) return;
            applyMatchResult({ win: r.win, elims: r.elims, shots: r.shots, hits: r.hits, streak: r.streak, gold: r.gold, xp: r.xp });
            if (rankedMatch === "duel" && modeId === "duel") setRankChange(applyRanked(r.win));
            if (rankedMatch === "br" && modeById(modeId).map === "island") setRankChange(applyRankedBR(r.placement, r.elims));
            setResult(r);
          },
          onPause: () => {
            setPaused(true);
            crazy.gameplayStop();
          },
          onBag: (open) => setBagOpen(open),
          onEmotes: (open) => setEmotesOpen(open),
          // the chat key opens the chat box, and closes it again if it's open (nothing typed)
          onChat: chatAllowed
            ? () => {
                if (chatOpenRef.current) {
                  setChatOpen(false);
                  api.current?.setChat?.(false);
                } else setChatOpen(true);
              }
            : undefined,
          ownedEmotes: () => wheelItems(),
        });
        setLoad({ p: 0.94, label: island ? "Joining the spawn island" : "Dropping in" });
        crazy.gameplayStart();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start the match");
      }
    })
      .catch((err) => {
        if (!dead) setError(err instanceof Error ? err.message : "Could not load the character");
      });
    return () => {
      dead = true;
      crazy.gameplayStop();
      api.current?.dispose();
      api.current = null;
    };
  }, [modeId, nonce]);

  const mode = modeById(modeId);
  const ui = getSave().settings.uiScale / 100;

  const [fadeOut, setFadeOut] = useState(false);
  useEffect(() => {
    if (loadState !== "fading") {
      setFadeOut(false);
      return;
    }
    setLoad((l) => ({ ...l, p: 1 }));
    // keep the art up a moment, then fade into the match
    const hold = Math.max(300, 1200 - (performance.now() - loadStart.current));
    const a = window.setTimeout(() => setFadeOut(true), hold);
    const b = window.setTimeout(() => setLoadState("done"), hold + 500);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [loadState]);

  return (
    <div className="relative h-full w-full touch-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {loadState !== "done" && !error && (
        <LoadingScreen
          progress={load.p}
          label={load.label}
          title={mode.map === "island" ? "Driftwood Royale" : mode.name}
          sub={mode.map === "island" ? "Battle Royale · Solo · 16 Players" : mode.kicker}
          fading={fadeOut}
        />
      )}
      {hud && <Hud hud={hud} modeName={mode.name} aim={mode.aim} ui={ui} onSlot={(s) => (pad.current.slot = s)} />}
      {hud && chatAllowed && !result && (
        <MatchChat
          net={net && net.players.length > 1 ? net : null}
          open={chatOpen && !paused}
          coarse={coarse}
          onOpen={() => {
            setChatOpen(true);
            api.current?.setChat?.(true);
          }}
          onClose={() => {
            setChatOpen(false);
            api.current?.setChat?.(false);
          }}
        />
      )}
      {hud && !hud.pointerLocked && !coarse && !paused && !result && !chatOpen && (
        <button className="hud-label absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-[4px] bg-black/60 px-4 py-2 text-sm text-white ring-1 ring-white/30" onClick={() => lockCanvas(canvasRef.current)}>
          Click to look
        </button>
      )}
      {coarse && !paused && !result && (
        <TouchPad
          pad={pad.current}
          onLookStart={(e) => {
            lookId.current = e.pointerId;
            lookLast.current = { x: e.clientX, y: e.clientY };
          }}
          onLookMove={(e) => {
            if (lookId.current !== e.pointerId) return;
            const dx = e.clientX - lookLast.current.x;
            const dy = e.clientY - lookLast.current.y;
            lookLast.current = { x: e.clientX, y: e.clientY };
            pad.current.lookX += dx;
            pad.current.lookY += dy;
          }}
          onLookEnd={(e) => {
            if (lookId.current === e.pointerId) lookId.current = null;
          }}
        />
      )}
      <button
        aria-label="Menu"
        className="absolute top-3 left-3 z-30 grid h-10 w-10 place-items-center rounded-[6px] bg-black/45 text-white/90 ring-1 ring-white/20 hover:bg-black/60"
        onClick={() => {
          setPaused(true);
          api.current?.setPaused(true);
          crazy.gameplayStop();
        }}
      >
        <Settings size={18} />
      </button>
      {showSettings && (
        <div className="absolute inset-0 z-50 flex flex-col bg-[#071a3d]">
          <SettingsScreen onBack={() => setShowSettings(false)} />
        </div>
      )}
      {emotesOpen && !paused && !result && (
        <EmoteWheel
          onPick={(id) => {
            api.current?.playEmote(id);
            api.current?.setEmotes(false);
          }}
          onClose={() => api.current?.setEmotes(false)}
        />
      )}
      {bagOpen && hud && !paused && !result && (
        <BackpackScreen
          hud={hud}
          onSwap={(a, b) => api.current?.swapSlots(a, b)}
          onDrop={(item) => api.current?.dropItem(item)}
          onClose={() => api.current?.setBag(false)}
        />
      )}
      {(paused || error) && !result && (
        <div className="absolute inset-0 z-40 flex items-center bg-gradient-to-r from-[#050b1a]/90 via-[#050b1a]/60 to-transparent p-6 sm:pl-14">
          <div className="pop-in w-full max-w-xs">
            <div className="screen-title text-4xl text-white">{error ? "Graphics error" : "Menu"}</div>
            <div className="hud-label mt-0.5 text-xs text-white/60">{mode.name}</div>
            {error && <p className="mt-2 text-sm">{error}</p>}
            {!error && (
              <button
                className="play-btn mt-5 w-full rounded-[6px] py-3 font-display text-2xl text-[#2a1d00] italic"
                onClick={() => {
                  setPaused(false);
                  api.current?.setPaused(false);
                  crazy.gameplayStart();
                  lockCanvas(canvasRef.current);
                }}
              >
                Resume
              </button>
            )}
            {!error && mode.id === "freebuild" && (
              <button
                className="mt-2 w-full rounded-[6px] bg-white/10 py-3 font-display text-lg text-white ring-1 ring-white/20 hover:bg-white/20"
                onClick={() => {
                  api.current?.clearBuilds?.();
                  setPaused(false);
                  api.current?.setPaused(false);
                  lockCanvas(canvasRef.current);
                }}
              >
                Clear builds
              </button>
            )}
            {!error && (
              <button className="mt-2 w-full rounded-[6px] bg-white/10 py-3 font-display text-lg text-white ring-1 ring-white/20 hover:bg-white/20" onClick={() => setShowSettings(true)}>
                Settings
              </button>
            )}
            <button className="mt-2 w-full rounded-[6px] bg-white/10 py-3 font-display text-lg text-white ring-1 ring-white/20 hover:bg-white/20" onClick={onExit}>
              Quit match
            </button>
          </div>
        </div>
      )}
      {hud?.spectate && (!result || specView) && !paused && (
        <div className="absolute top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-black/55 px-4 py-2 ring-1 ring-white/20">
          <div className="text-left">
            <div className="hud-label text-[11px] text-white/70">{hud.spectate.mate ? "Spectating your teammate" : "Spectating"}</div>
            <div className="font-display text-xl leading-none text-white">{hud.spectate.name}</div>
            <div className="mt-1 flex gap-1">
              <span className="h-1.5 w-20 rounded bg-white/15">
                <span className="block h-full rounded bg-[#3d9df5]" style={{ width: `${hud.spectate.shield}%` }} />
              </span>
              <span className="h-1.5 w-20 rounded bg-white/15">
                <span className="block h-full rounded bg-[#5fd35a]" style={{ width: `${hud.spectate.hp}%` }} />
              </span>
            </div>
          </div>
          <button className="pointer-events-auto rounded bg-white/15 px-3 py-1.5 font-display text-sm text-white hover:bg-white/25" onClick={() => api.current?.spectateNext()}>
            Next player (Space)
          </button>
          {result && (
            <button className="pointer-events-auto rounded bg-[#ffd84a] px-3 py-1.5 font-display text-sm text-[#2a1d00]" onClick={() => setSpecView(false)}>
              Results
            </button>
          )}
        </div>
      )}
      {result && !specView && (
        <div className={`absolute inset-0 z-40 grid place-items-center p-4 ${result.win ? "result-win" : "result-loss"}`}>
          <div className="pop-in w-full max-w-lg text-center">
            {mode.map === "island" && <div className="hud-num text-5xl leading-none text-white/90">#{result.placement}</div>}
            <div className={`screen-title mt-1 text-6xl leading-none sm:text-7xl ${result.win ? "victory-text" : "text-white"}`}>
              {result.win ? (mode.map === "island" ? "Victory Royale" : "Victory") : result.title}
            </div>
            <p className="hud-label mt-2 text-sm text-white/80">{result.subtitle}</p>
            <div className="mx-auto mt-5 grid max-w-md grid-cols-4 gap-1.5 text-sm">
              <Stat n={result.placement} l="Place" />
              <Stat n={result.elims} l="Elims" />
              <Stat n={result.shots ? Math.round((result.hits / result.shots) * 100) : 0} l="Accuracy %" />
              <Stat n={result.gold + (rankChange?.gold ?? 0)} l="Gold" />
            </div>
            {rankChange && <RankResult ch={rankChange} />}
            <button
              className="play-btn mx-auto mt-6 block w-full max-w-xs rounded-[6px] py-3 font-display text-2xl text-[#2a1d00] italic"
              onClick={() => {
                // a midgame ad between matches (resolves straight away when ads are off)
                void crazy.midgameAd().then(() => {
                  // battle royale goes back through matchmaking; 1v1 restarts straight away
                  if (mode.map === "island" || ((mode.id === "duel" || mode.id === "boxfight") && !urlNumber("practice1v1"))) return onRequeue();
                  setResult(null);
                  setPaused(false);
                  setNonce((n) => n + 1);
                });
              }}
            >
              Play again
            </button>
            {!result.win && hud?.spectate && (
              <button className="mx-auto mt-2 block w-full max-w-xs rounded-[6px] bg-white/10 py-3 font-display text-lg text-white ring-1 ring-white/20 hover:bg-white/20" onClick={() => setSpecView(true)}>
                Spectate
              </button>
            )}
            <button className="mx-auto mt-2 block w-full max-w-xs rounded-[6px] bg-white/10 py-3 font-display text-lg text-white ring-1 ring-white/20 hover:bg-white/20" onClick={() => void crazy.midgameAd().then(onExit)}>
              Return to lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type MatchChatLine = { id: number; name: string; fc: string; x: string; at: number; me?: boolean };
let matchChatId = 1;
/**
 * Chat with the other players in a match (Enter, or the chat button on touch screens). Every message goes
 * through the filter on both ends, one message every 1.5 s per player, muted players (Settings / clicking a
 * name) are hidden. Lines fade after a few seconds unless the box is open.
 */
function MatchChat({ net, open, coarse, onOpen, onClose }: { net: MatchStart | null; open: boolean; coarse: boolean; onOpen: () => void; onClose: () => void }) {
  const [lines, setLines] = useState<MatchChatLine[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [who, setWho] = useState<MatchChatLine | null>(null);
  const [, tick] = useState(0);
  const lastSent = useRef(0);
  const lastText = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const muted = useWorld().muted;
  const save = getSave();
  useEffect(() => {
    if (!net) return;
    const seen = new Map<string, number>();
    return party.onGame((from, m) => {
      if (m.t !== "chat") return;
      const now = performance.now();
      // (one message every 1.5 s per player: anything faster is dropped)
      if (now - (seen.get(from) ?? -1e9) < 1400) return;
      seen.set(from, now);
      const x = cleanChat(String(m.x ?? ""));
      if (!x) return;
      const fc = String(m.fc ?? "").slice(0, 6);
      const p = net.players.find((q) => q.id === from);
      const name = cleanName(p?.name ?? String(m.n ?? "Player"));
      setLines((ls) => [...ls, { id: matchChatId++, name, fc, x, at: Date.now() }].slice(-30));
    });
  }, [net]);
  useEffect(() => {
    if (!lines.length) return;
    const t = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [lines.length]);
  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
    else setWho(null);
  }, [open]);
  useEffect(() => {
    if (!err) return;
    const t = window.setTimeout(() => setErr(""), 3000);
    return () => window.clearTimeout(t);
  }, [err]);
  const send = () => {
    const raw = text.trim();
    if (!raw) return onClose();
    const x = cleanChat(raw);
    if (!x) return onClose();
    const now = performance.now();
    if (now - lastSent.current < 1500) return setErr("Slow down.");
    if (x.toLowerCase() === lastText.current) return setErr("You just said that.");
    lastSent.current = now;
    lastText.current = x.toLowerCase();
    if (net) party.sendGame({ t: "chat", x, n: save.name, fc: friends.state.code });
    setLines((ls) => [...ls, { id: matchChatId++, name: cleanName(save.name), fc: friends.state.code, x, at: Date.now(), me: true }].slice(-30));
    setText("");
    onClose();
  };
  const now = Date.now();
  const shown = lines.filter((l) => !muted.includes(l.fc) && (open || now - l.at < 10000)).slice(open ? -12 : -6);
  return (
    <>
      {coarse && !open && (
        <button aria-label="Chat" className="absolute top-3 left-16 z-30 grid h-10 w-10 place-items-center rounded-[6px] bg-black/45 text-white/90 ring-1 ring-white/20" onClick={onOpen}>
          <MessageCircle size={18} />
        </button>
      )}
      <div className={`absolute left-3 z-30 w-[min(380px,70vw)] ${coarse ? "top-16" : "bottom-[150px]"} ${open ? "" : "pointer-events-none"}`}>
        <div className={`space-y-0.5 rounded-lg px-2 py-1 text-[13px] leading-snug ${open ? "bg-black/55 ring-1 ring-white/15" : ""}`}>
          {shown.map((l) => {
            const age = now - l.at;
            return (
              <div key={l.id} className="relative break-words text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]" style={{ opacity: open ? 1 : age > 8000 ? Math.max(0, 1 - (age - 8000) / 2000) : 1 }}>
                <button disabled={!open || l.me} className={`mr-1 font-extrabold ${l.me ? "text-gold" : "text-[#7fc4ff] enabled:hover:underline"}`} onClick={() => setWho(who?.id === l.id ? null : l)}>
                  {l.name}:
                </button>
                {l.x}
                {who?.id === l.id && <PlayerMenu p={{ fc: l.fc, name: l.name }} onClose={() => setWho(null)} anchor="down" />}
              </div>
            );
          })}
          {open && shown.length === 0 && <div className="py-1 text-xs text-white/50">{net ? "Chat with everyone in this match." : "No other real players in this match: nobody else will see your messages."}</div>}
          {!open && !coarse && !!net && shown.length === 0 && (
            <div className="text-[11px] font-bold text-white/45 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
              <span className="rounded bg-black/40 px-1.5 py-0.5 text-white/70">{keyLabel(save.settings.binds.chat ?? "Enter")}</span> chat
            </div>
          )}
        </div>
        {open && (
          <form
            className="mt-1 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={inputRef}
              value={text}
              maxLength={MAX_CHAT}
              onChange={(e) => setText(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                e.stopPropagation();
                // Esc, or Enter with nothing typed: close the chat
                if (e.key === "Escape" || (e.key === "Enter" && !text.trim())) {
                  e.preventDefault();
                  setText("");
                  onClose();
                }
              }}
              onBlur={() => window.setTimeout(() => !who && onClose(), 150)}
              placeholder="Say something (Enter to send, Esc to cancel)"
              aria-label="Match chat message"
              className="w-0 flex-1 rounded-md bg-black/70 px-2.5 py-1.5 text-sm text-white ring-1 ring-white/30 outline-none placeholder:text-white/40 focus:ring-[#1a7ded]"
            />
          </form>
        )}
        {err && <div className="mt-0.5 text-[11px] font-bold text-gold">{err}</div>}
      </div>
    </>
  );
}

/**
 * Backpack (I): the hotbar laid out big, like Fortnite's inventory screen. Click a gun, then another
 * slot, to swap them (or drag one slot onto another). The pickaxe always stays in the first slot.
 */
/** Emote wheel (B): pick an emote with the mouse or its number key. */
function EmoteWheel({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const mine = wheelEntries();
  const { R, btn, box, c } = wheelLayout(mine.length);
  const keyOf = (i: number) => (i < 9 ? String(i + 1) : i === 9 ? "0" : "");
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-[#050b1a]/55" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pop-in relative max-h-[96vh] origin-center scale-[0.85] rounded-full bg-black/45 ring-2 ring-white/20 backdrop-blur-sm sm:scale-100" style={{ width: box, height: box }}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="screen-title text-3xl text-white">Emotes</div>
          <div className="hud-label text-[11px] text-white/60">{mine.length ? `Click or press 1-${Math.min(mine.length, 9)}${mine.length > 9 ? ", 0" : ""} · Esc closes` : "No emotes yet: get them in the Item Shop"}</div>
        </div>
        {mine.map((em, i) => {
          const a = (i / Math.max(mine.length, 1)) * Math.PI * 2 - Math.PI / 2;
          return (
            <button
              key={em.id}
              type="button"
              onClick={() => onPick(em.id)}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-[#0b2a66]/90 text-white ring-2 ring-white/30 transition hover:scale-110 hover:bg-[#1a7ded] hover:ring-white"
              style={{ left: c + Math.cos(a) * R, top: c + Math.sin(a) * R, width: btn, height: btn }}
            >
              {em.sticker ? <StickerBadge st={em.sticker} size={34} /> : <span className="text-3xl leading-none">{em.icon}</span>}
              <span className="hud-label mt-1 px-1 text-center text-[10px] leading-tight">{em.name}</span>
              {keyOf(i) && <span className="absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-gold text-[11px] font-extrabold text-gold-ink">{keyOf(i)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BackpackScreen({ hud, onSwap, onDrop, onClose }: { hud: HudState; onSwap: (a: number, b: number) => void; onDrop: (item: number) => void; onClose: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const order = hud.bag.order;
  const names = ["Pickaxe", "Assault Rifle", "Shotgun", "SMG", "Sniper Rifle", "Heals", "Shields"];
  const RAR = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];
  const choose = (pos: number) => {
    if (pos === 0) return;
    if (pick === null) setPick(pos);
    else {
      if (pick !== pos) onSwap(pick, pos);
      setPick(null);
    }
  };
  const ammoRow: [string, number, string][] = [
    ["Light (SMG)", hud.bag.reserve.smg, "#6f7d8c"],
    ["Medium (AR)", hud.bag.reserve.ar, "#5d7a3a"],
    ["Shells", hud.bag.reserve.shotgun, "#c8322b"],
    ["Heavy (Sniper)", hud.bag.reserve.sniper, "#3d4a5a"],
  ];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050b1a]/80 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pop-in w-full max-w-3xl">
        <div className="flex items-end justify-between">
          <div className="screen-title text-4xl text-white">Backpack</div>
          <button className="hud-label rounded-[4px] bg-white/10 px-3 py-1.5 text-sm text-white ring-1 ring-white/25 hover:bg-white/20" onClick={onClose}>
            Close (I)
          </button>
        </div>
        <div className="mt-4 grid grid-cols-6 gap-2">
          {order.map((item, pos) => {
            const owned = hud.inv.owned[item];
            const rar = hud.inv.rarity[item] ?? 0;
            const color = item === 0 ? "#7f8a99" : item === 5 ? "#3fae6a" : item === 6 ? "#3d8ff0" : (hud.inv.colors[rar] ?? "#b8bec6");
            const sel = pick === pos;
            return (
              <button
                key={pos}
                type="button"
                draggable={pos > 0}
                onDragStart={() => setDrag(pos)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (drag !== null && drag !== pos && pos > 0) onSwap(drag, pos);
                  setDrag(null);
                }}
                onClick={() => choose(pos)}
                className={`slot !h-auto !w-auto aspect-[3/4] flex-col gap-1 p-2 ${owned ? "" : "is-empty"} ${sel ? "is-sel" : ""} ${pos === 0 ? "cursor-default" : "cursor-pointer"}`}
                style={owned ? ({ "--rc": color } as React.CSSProperties) : undefined}
              >
                <span className="slot-key">{pos + 1}</span>
                {owned && <WeaponIcon slot={item} cons={item === 6 ? hud.cons6 : hud.cons} />}
                <span className="hud-label text-center text-[11px] leading-tight text-white">
                  {owned ? (item > 0 && item < 5 ? `${RAR[rar]} ${names[item]}` : item === 5 ? `Bandages ${hud.bag.bandages} · Med Kits ${hud.bag.medkits}/3` : item === 6 ? `Minis ${hud.bag.minis}/6 · Shield Potions ${hud.bag.bigPots}/3` : names[item]) : "Empty"}
                </span>
                {owned && item > 0 && item < 5 && <span className="hud-num text-sm text-white/85">{hud.inv.ammo[item]} in mag</span>}
                {owned && item > 0 && item < 7 && (
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDrop(item);
                    }}
                    className="hud-label mt-1 rounded-[4px] bg-danger/80 px-2 py-0.5 text-[11px] text-white hover:bg-danger"
                  >
                    Drop
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ammoRow.map(([label, n, c]) => (
            <div key={label} className="flex items-center gap-2 rounded-[6px] bg-black/40 px-3 py-2 ring-1 ring-white/10">
              <span className="h-5 w-3 rounded-sm" style={{ background: c }} />
              <span className="hud-label flex-1 text-xs text-white/75">{label}</span>
              <span className="hud-num text-xl text-white">{n}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          {(["wood", "brick", "metal"] as const).map((m) => (
            <div key={m} className="flex items-center gap-2 rounded-[6px] bg-black/40 px-3 py-2 ring-1 ring-white/10">
              <MatIcon mat={m} size={22} />
              <span className="hud-num text-xl text-white">{hud.infiniteWood ? "∞" : hud.mats[m]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <div className="rounded-[4px] bg-black/45 py-2 ring-1 ring-white/10">
      <div className="hud-num text-3xl leading-none text-white">{n}</div>
      <div className="hud-label mt-1 text-[10px] text-white/60">{l}</div>
    </div>
  );
}

/**
 * Fortnite-style scope view. Sniper: a big lens with a fine cross, heavy outer posts and range ticks.
 * AR: a red-dot holographic sight seen from behind (1v1.LOL): a black frame with a soft-edged window,
 * a red dot in the middle and the back of the gun under it, the world still visible all round.
 */
function RedDotSight() {
  const W = "min(34vw, 60vh)";
  return (
    <div className="scope-in pointer-events-none absolute inset-0">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: W, aspectRatio: "600 / 400" }}>
        <svg viewBox="0 0 600 400" className="absolute inset-0 h-full w-full">
          <defs>
            <filter id="rd-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
            <mask id="rd-win">
              <rect x="0" y="0" width="600" height="400" fill="white" />
              <path d="M84 30 H516 L568 118 V300 L534 372 H66 L32 300 V118 Z" fill="black" />
            </mask>
            <clipPath id="rd-clip">
              <path d="M84 30 H516 L568 118 V300 L534 372 H66 L32 300 V118 Z" />
            </clipPath>
          </defs>
          {/* soft dark edge just inside the window */}
          <g clipPath="url(#rd-clip)">
            <rect x="0" y="0" width="600" height="400" fill="#000" mask="url(#rd-win)" />
            <path d="M84 30 H516 L568 118 V300 L534 372 H66 L32 300 V118 Z" fill="none" stroke="#000" strokeWidth="70" filter="url(#rd-blur)" />
          </g>
          {/* the frame */}
          <path d="M70 0 H530 L600 104 V310 L556 400 H44 L0 310 V104 Z" fill="#0d0e10" mask="url(#rd-win)" />
          <path d="M70 0 H530 L600 104 V310 L556 400 H44 L0 310 V104 Z" fill="none" stroke="#1a1c20" strokeWidth="6" />
          <rect x="294" y="194" width="12" height="12" fill="#ff2a1a" />
        </svg>
      </div>
      {/* the back of the black AK: the sight sits right on it (no gap), down off the bottom of the screen */}
      <svg
        viewBox="0 0 600 300"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-1/2 -translate-x-1/2"
        style={{ width: "min(34vw, 60vh)", top: "calc(50% + min(34vw, 60vh) / 3 - 8px)" }}
      >
        <path d="M44 0 H556 L560 40 V300 H40 V40 Z" fill="#111214" />
        <path d="M40 40 L60 0 H175 L95 95 L40 95 Z" fill="#1d1f23" />
        <path d="M560 40 L540 0 H425 L505 95 L560 95 Z" fill="#1d1f23" />
        <rect x="150" y="0" width="300" height="24" fill="#08090a" />
      </svg>
    </div>
  );
}

function ScopeOverlay({ kind }: { kind: "sniper" | "ar" }) {
  if (kind === "ar") return <RedDotSight />;
  const R = kind === "sniper" ? "min(40vh, 40vw)" : "min(31vh, 31vw)";
  const D = kind === "sniper" ? "min(80vh, 80vw)" : "min(62vh, 62vw)";
  return (
    <div className="scope-in absolute inset-0">
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 0, rgba(0,0,0,0) ${R}, rgba(6,9,14,0.97) calc(${R} + 2px))` }} />
      <div
        className="absolute top-1/2 left-1/2 aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ width: D, boxShadow: "inset 0 0 50px 16px rgba(0,0,0,0.6), inset 0 0 0 2px rgba(120,190,255,0.35), 0 0 0 4px rgba(0,0,0,0.95)", background: "radial-gradient(circle at 35% 30%, rgba(160,210,255,0.08), rgba(0,0,0,0) 45%)" }}
      />
      <div className="absolute top-1/2 left-1/2 h-px -translate-x-1/2 bg-black/90" style={{ width: D }} />
      <div className="absolute top-1/2 left-1/2 w-px -translate-y-1/2 bg-black/90" style={{ height: D }} />
      {kind === "sniper" ? (
        <>
          {/* heavy posts from the edge in toward the middle */}
          <div className="absolute top-1/2 h-[5px] -translate-y-1/2 bg-black" style={{ width: "min(24vh, 24vw)", left: "calc(50% + min(16vh, 16vw))" }} />
          <div className="absolute top-1/2 h-[5px] -translate-y-1/2 bg-black" style={{ width: "min(24vh, 24vw)", right: "calc(50% + min(16vh, 16vw))" }} />
          <div className="absolute left-1/2 w-[5px] -translate-x-1/2 bg-black" style={{ height: "min(24vh, 24vw)", top: "calc(50% + min(16vh, 16vw))" }} />
          {/* range ticks under the centre */}
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="absolute left-1/2 h-px -translate-x-1/2 bg-black" style={{ width: i % 2 ? 18 : 30, top: `calc(50% + ${i * 2.6}vh)` }} />
          ))}
          <div className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff3b30] shadow-[0_0_6px_#ff3b30]" />
        </>
      ) : (
        <>
          <div className="absolute top-1/2 left-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black/85" />
          <div className="absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff3b30]" />
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------
 * In-match HUD, laid out like Fortnite's Battle Royale HUD:
 *   top centre   compass strip (heading + cardinal points), banners, 1v1 scoreboard
 *   top right    square minimap, then storm timer · players left · eliminations, then storm status
 *   left         elimination feed
 *   bottom left  shield (4 segments) over health, with big condensed numbers
 *   bottom right materials, weapon name + ammo, and the rarity-coloured hotbar (build pieces in build mode)
 *   centre       crosshair, hit marker, damage direction arcs, "ELIMINATED" pop, build health
 * ------------------------------------------------------------------------------------------- */
/** The controller that is plugged in (checked a few times a second), or null. */
function usePad() {
  const [pad, setPad] = useState<{ id: string; kind: PadKind } | null>(null);
  useEffect(() => {
    const check = () => {
      const gp = activePad();
      setPad((cur) => (gp ? (cur?.id === gp.id ? cur : { id: gp.id, kind: padKindOf(gp.id) }) : cur ? null : cur));
    };
    check();
    const id = window.setInterval(check, 400);
    window.addEventListener("gamepadconnected", check);
    window.addEventListener("gamepaddisconnected", check);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("gamepadconnected", check);
      window.removeEventListener("gamepaddisconnected", check);
    };
  }, []);
  return pad;
}

/** Settings → Gamepad: the detected controller and a rebindable button for every controller action. */
function PadBinds({ padBinds }: { padBinds: SettingsT["padBinds"] }) {
  const pad = usePad();
  const kind: PadKind = pad?.kind ?? "xbox";
  const [capture, setCapture] = useState<PadAction | null>(null);
  useEffect(() => {
    if (!capture) return;
    // wait for a button that wasn't already held when "change" was pressed
    const gp0 = activePad();
    const held = new Set<number>();
    if (gp0) gp0.buttons.forEach((_, i) => padButtonDown(gp0, i) && held.add(i));
    let raf = 0;
    const tick = () => {
      const gp = activePad();
      if (gp) {
        for (let i = 0; i < gp.buttons.length; i++) {
          const d = padButtonDown(gp, i);
          if (d && !held.has(i)) {
            setPadBind(capture, i);
            setCapture(null);
            return;
          }
          if (!d) held.delete(i);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const esc = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        setCapture(null);
      }
    };
    window.addEventListener("keydown", esc, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", esc, true);
    };
  }, [capture]);
  return (
    <div className="space-y-2">
      <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${pad ? "bg-ok/20" : "bg-panel/80"}`}>
        <Gamepad2 size={18} />
        {pad ? `${padName(pad.kind)} detected` : "No controller found: plug one in and press any button on it"}
      </div>
      <button className="rounded-lg bg-panel px-3 py-2 text-sm font-extrabold" onClick={() => resetPadBinds()}>
        Reset controller binds
      </button>
      {(Object.keys(PAD_ACTION_LABELS) as PadAction[]).map((action) => (
        <div key={action} className="flex items-center gap-2 rounded-lg bg-panel/80">
          <div className="w-44 px-3 py-2 text-sm font-bold">{PAD_ACTION_LABELS[action]}</div>
          <button
            className={`flex-1 rounded-md py-2 font-extrabold ${capture === action ? "bg-gold text-gold-ink" : "bg-bg-deep/50"}`}
            onClick={() => setCapture(capture === action ? null : action)}
          >
            {capture === action ? (pad ? "Press a button on your controller" : "Connect a controller first") : padButtonLabel(kind, padBinds[action] ?? 0)}
          </button>
        </div>
      ))}
    </div>
  );
}

function bindLabel(code: string | undefined, fallback: string) {
  if (!code) return fallback;
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Key")) return code.slice(3);
  if (code === "Mouse3") return "M3";
  if (code === "Mouse4") return "M4";
  if (code === "Mouse5") return "M5";
  return code.length > 4 ? fallback : code;
}

function Hud({ hud, aim, ui, onSlot }: { hud: HudState; modeName: string; aim: boolean; ui: number; onSlot: (s: number) => void }) {
  const settings = getSave().settings;
  const showCross = settings.showCrosshair && !hud.emoting;
  const net = settings.showNet;
  const binds = settings.binds as Record<string, string | undefined>;
  const r = hud.royale;
  const stormLabel = !r
    ? null
    : r.stormStage === "pre"
      ? "Storm forming"
      : r.stormStage === "wait"
        ? "Storm eye shrinks in"
        : r.stormStage === "shrink"
          ? "Storm eye shrinking"
          : "Final circle";
  return (
    <div className="hud pointer-events-none absolute inset-0 select-none" style={{ zoom: ui }}>
      {/* ---------- top centre ---------- */}
      <div className="absolute top-2 left-1/2 flex -translate-x-1/2 flex-col items-center">
        <Compass heading={hud.heading} />
        {hud.duel && (
          <div className="mt-2 flex items-stretch overflow-hidden rounded-[4px] shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
            <div className="hud-num flex items-center gap-2 bg-[#2a8cf0] px-3 text-2xl text-white">
              <span className="text-xs tracking-wider opacity-85">YOU</span>
              {hud.duel.you}
            </div>
            <div className="bg-[#0b1426]/85 px-3 py-1 text-center">
              <div className="hud-label text-[10px] text-white/60">Round {hud.duel.round}</div>
              <div className="hud-label text-xs text-[#ffd84a]">First to {hud.duel.limit}</div>
            </div>
            <div className="hud-num flex items-center gap-2 bg-[#ef3b4f] px-3 text-2xl text-white">
              {hud.duel.them}
              <span className="text-xs tracking-wider opacity-85">RIVAL</span>
            </div>
          </div>
        )}
        {hud.teams && (
          <div className="hud-num mt-2 text-2xl">
            <span className="text-[#5fb6ff]">{hud.scoreBlue}</span>
            <span className="px-2 text-white/60">–</span>
            <span className="text-[#ff6070]">{hud.scoreRed}</span>
          </div>
        )}
        {aim && (
          <div className="hud-num mt-2 text-3xl">
            {hud.aimScore} <span className="text-base text-[#ffd84a]">STREAK {hud.aimStreak}</span>
          </div>
        )}
        {hud.banner && <div className="hud-ribbon mt-3">{hud.banner}</div>}
        {r?.stage === "bus" && (
          <div className="hud-ribbon mt-3 text-center">
            <div className="text-xl leading-tight">{r.canJump ? `Jump to drop in · ${Math.ceil(r.busLeft)}s` : r.jumpIn > 0 ? `You can jump in ${Math.ceil(r.jumpIn)}s` : "Boarding the drop ship"}</div>
            {r.thank && <div className="mt-1 text-sm text-white/80">Press {bindLabel(binds.emote, "B")} to thank the driver</div>}
          </div>
        )}
        {hud.pregame && (
          <div className="hud-ribbon mt-3 text-center">
            <div className="text-xl leading-tight">
              Drop ship leaves in <span className="text-[#ffd84a] tabular-nums">{fmtClock(hud.pregame.t)}</span>
            </div>
          </div>
        )}
      </div>

      {/* ---------- top left ---------- */}
      {net && <div className="hud-label absolute top-3 left-16 rounded bg-black/40 px-2 py-0.5 text-xs text-[#8dff8d]">{hud.fps} FPS</div>}

      {/* ---------- top right: minimap + stats (the full map takes this corner while on the drop ship) ---------- */}
      <div className={`absolute top-3 right-3 flex flex-col items-end ${r?.stage === "bus" && r.bigMap ? "invisible" : ""}`}>
        <Minimap data={hud.minimap} />
        <div className="mt-1.5 flex items-center gap-3 pr-0.5">
          {hud.stormEta >= 0 && !hud.duel && (
            <HudStat icon={<StormIcon />} value={fmtClock(hud.stormEta)} warn={hud.stormEta < 10 && r?.stormStage === "wait"} />
          )}
          {!aim && !hud.duel && <HudStat icon={<PlayersIcon />} value={hud.alive} />}
          {hud.duel ? (
            <HudStat icon={<TrophyIcon />} value={`${hud.duel.you}-${hud.duel.them}`} />
          ) : (
            !aim && <HudStat icon={<ElimIcon />} value={hud.elims} />
          )}
        </div>
        {stormLabel && r?.stage === "ground" && (
          <div className={`hud-label mt-0.5 text-[11px] ${r.stormStage === "shrink" ? "text-[#d9b8ff]" : "text-white/75"}`}>{stormLabel}</div>
        )}
      </div>

      {/* ---------- centre ---------- */}
      {hud.scope && <ScopeOverlay kind={hud.scope} />}
      {showCross && !hud.scope && (
        <div className="absolute top-1/2 left-1/2" style={{ transform: "translate(-50%, -50%)", opacity: 1 - hud.ads * 0.15 }}>
          <i className="absolute h-[2px] w-2.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]" style={{ left: -hud.gap - 10, top: -1 }} />
          <i className="absolute h-[2px] w-2.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]" style={{ left: hud.gap, top: -1 }} />
          <i className="absolute h-2.5 w-[2px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]" style={{ top: -hud.gap - 10, left: -1 }} />
          <i className="absolute h-2.5 w-[2px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]" style={{ top: hud.gap, left: -1 }} />
          <i className="absolute h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" />
        </div>
      )}
      {hud.hit > 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          {[45, 135, 225, 315].map((a) => (
            <i
              key={a}
              className="absolute block h-[3px] w-3 rounded-full"
              style={{ background: hud.head ? "#ffd21f" : "#ffffff", boxShadow: "0 0 0 1px rgba(0,0,0,0.6)", transform: `rotate(${a}deg) translateX(9px)`, transformOrigin: "0 50%", left: 0, top: -1.5 }}
            />
          ))}
        </div>
      )}
      {hud.hurtDirs.map((d, i) => (
        <div key={i} className="absolute top-1/2 left-1/2 h-0 w-0" style={{ transform: `rotate(${d.ang}rad)`, opacity: d.a }}>
          <svg width="130" height="34" viewBox="-65 -17 130 34" className="absolute -left-[65px]" style={{ top: -150 }} aria-hidden>
            <path d="M-56 10 Q0 -16 56 10" fill="none" stroke="#ff2a2a" strokeWidth="9" strokeLinecap="round" opacity="0.9" />
            <path d="M-56 10 Q0 -16 56 10" fill="none" stroke="#ffb0a8" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          </svg>
        </div>
      ))}
      {hud.elimPop && (
        <div key={hud.elimPop.name + hud.elims} className="elim-pop absolute top-[63%] left-1/2 -translate-x-1/2 text-center">
          <div className="hud-num flex items-center justify-center gap-2 text-3xl leading-none text-white">
            <span className="text-[#ff4040]">
              <SkullIcon />
            </span>
            <span className="text-[#ff4f4f]">ELIMINATED</span>
            <span>{hud.elimPop.name}</span>
          </div>
          <div className="hud-label mt-1 text-sm text-white/80">
            {hud.elims} Elimination{hud.elims === 1 ? "" : "s"}
          </div>
        </div>
      )}
      {hud.buildInfo && <BuildHealth info={hud.buildInfo} />}
      {hud.squad && <SquadHud squad={hud.squad} />}
      {(hud.squad?.prompt || r?.prompt || hud.prompt) && (
        <div className="absolute top-1/2 left-1/2 mt-12 flex -translate-x-1/2 items-center gap-2 rounded-[4px] bg-black/55 px-2.5 py-1 text-white">
          <span className="pointer-coarse:hidden">
            <Kbd>{hud.pad ? padButtonLabel(hud.pad, settings.padBinds?.interact ?? 2) : bindLabel(binds.interact, "X")}</Kbd>
          </span>
          <span className="hidden pointer-coarse:inline">
            <Kbd>USE</Kbd>
          </span>
          <span className="hud-label text-sm">{hud.squad?.prompt || r?.prompt || hud.prompt}</span>
        </div>
      )}
      {hud.phase === "countdown" && (
        <div key={hud.countdown} className="count-pop absolute top-[30%] left-1/2 -translate-x-1/2 text-center">
          <div className="hud-num text-8xl text-[#ffd84a]" style={{ WebkitTextStroke: "3px rgba(0,0,0,0.55)", paintOrder: "stroke fill" }}>
            {hud.countdown}
          </div>
          <div className="hud-label text-sm text-white/85">{hud.duel ? "Round starting" : "Get ready"}</div>
        </div>
      )}
      {hud.barrier > 0 && (
        <div className="pointer-events-none absolute top-[17%] left-1/2 -translate-x-1/2 text-center">
          <div className="hud-label text-sm text-[#d6f1ff] drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)]">Barrier drops in</div>
          <div key={hud.barrier} className="count-pop hud-num text-6xl text-white" style={{ WebkitTextStroke: "3px rgba(20,60,110,0.6)", paintOrder: "stroke fill" }}>
            {hud.barrier}
          </div>
        </div>
      )}
      {hud.inStorm && <div className="storm-tint absolute inset-0" />}
      {hud.hurt > 0 && <div className="absolute inset-0 shadow-[inset_0_0_110px_rgba(220,30,30,0.5)]" />}
      {hud.floaters.map((f, i) => (
        <div key={i} className={`dmg-num absolute ${f.crit ? "text-[#ffd84a]" : "text-white"}`} style={{ left: f.x, top: f.y, opacity: Math.min(1, f.life * 2.4), transform: `translate(-50%, -50%) scale(${f.crit ? 1.25 : 1})` }}>
          {f.text}
        </div>
      ))}
      {hud.royale?.bigMap && hud.minimap.bg && <BigMap hud={hud} compact={hud.royale.stage === "bus"} />}

      {/* ---------- left: elimination feed ---------- */}
      <div className="absolute bottom-[9.5rem] left-3 flex w-72 flex-col gap-1 pointer-coarse:top-24 pointer-coarse:bottom-auto">
        {hud.feed
          .slice()
          .reverse()
          .map((line, i) => {
            const mine = line.startsWith("You");
            return (
              <div key={line + i} className={`feed-line hud-label flex items-center gap-1.5 px-2 py-0.5 text-[13px] ${mine ? "feed-mine" : ""}`}>
                <span className={mine ? "text-[#ffd84a]" : "text-white/70"}>
                  <SkullIcon size={12} />
                </span>
                <span className="truncate normal-case">{line}</span>
              </div>
            );
          })}
      </div>

      {/* ---------- bottom left: shield + health ---------- */}
      {hud.vehicle && (
        <div className="absolute bottom-28 left-4 w-56 rounded-[4px] bg-[#0b1426]/75 px-3 py-2 shadow-[0_2px_8px_rgba(0,0,0,0.4)] pointer-coarse:left-44">
          <div className="flex items-baseline justify-between">
            <div className="hud-num text-3xl leading-none text-white">
              {hud.vehicle.speed}
              <span className="ml-1 text-xs tracking-wider text-white/60">KM/H</span>
            </div>
            <div className="hud-label text-[10px] text-white/60">Vehicle</div>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden bg-black/50">
            <div className="h-full transition-[width]" style={{ width: `${(hud.vehicle.hp / hud.vehicle.max) * 100}%`, background: hud.vehicle.hp / hud.vehicle.max > 0.35 ? "#ffcf3a" : "#ff5a3a" }} />
          </div>
          <div className="mt-1 text-[10px] font-bold text-white/55 pointer-coarse:hidden">W/S drive · A/D steer · Space brake</div>
        </div>
      )}
      <Vitals hp={hud.hp} shield={hud.shield} healing={hud.healing} />

      {/* ---------- bottom right: mats, ammo, hotbar ---------- */}
      <div className="absolute right-4 bottom-3 z-30 flex flex-col items-end pointer-coarse:right-1/2 pointer-coarse:translate-x-1/2 pointer-coarse:items-center">
        <div className="mb-1.5 flex gap-1.5">
          {(["wood", "brick", "metal"] as const).map((m) => (
            <div key={m} className={`mat-chip ${hud.mat === m ? "is-on" : ""}`}>
              <MatIcon mat={m} size={20} />
              <span className="hud-num text-lg leading-none tabular-nums">{hud.infiniteWood ? "∞" : hud.mats[m]}</span>
            </div>
          ))}
        </div>
        <WeaponReadout hud={hud} />
        {hud.build ? <BuildBar hud={hud} binds={binds} /> : <Hotbar hud={hud} binds={binds} onSlot={onSlot} />}
      </div>
    </div>
  );
}

function fmtClock(s: number) {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <span className="inline-block min-w-5 rounded-[3px] border border-white/75 bg-black/50 px-1 text-center text-[10px] leading-4 font-extrabold text-white">{children}</span>;
}

function HudStat({ icon, value, warn = false }: { icon: React.ReactNode; value: React.ReactNode; warn?: boolean }) {
  return (
    <div className={`flex items-center gap-1 ${warn ? "text-[#ff6b6b]" : "text-white"}`}>
      <span className="opacity-90">{icon}</span>
      <span className="hud-num text-[22px] leading-none tabular-nums">{value}</span>
    </div>
  );
}

/** Fortnite's top-centre compass: a strip of ticks every 5°, numbers every 15°, cardinal letters, and the heading. */
function Compass({ heading }: { heading: number }) {
  const W = 420;
  const span = 100; // degrees visible across the strip
  const px = W / span;
  const marks: React.ReactNode[] = [];
  const start = Math.ceil((heading - span / 2) / 5) * 5;
  const names: Record<number, string> = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = start; d <= heading + span / 2; d += 5) {
    const deg = ((d % 360) + 360) % 360;
    const x = W / 2 + (d - heading) * px;
    const name = names[deg];
    const major = deg % 15 === 0;
    marks.push(
      <div key={d} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: x }}>
        <i className={`block w-[2px] ${name ? "h-2.5 bg-white" : major ? "h-2 bg-white/80" : "h-1.5 bg-white/45"}`} />
        {(name || major) && (
          <span className={`hud-num leading-none ${name ? (deg === 0 ? "text-[17px] text-[#ffd84a]" : "text-[15px] text-white") : "text-[11px] text-white/65"}`}>{name ?? deg}</span>
        )}
      </div>,
    );
  }
  return (
    <div className="flex flex-col items-center pointer-coarse:scale-75">
      <div className="compass relative h-7 overflow-hidden" style={{ width: W }}>
        {marks}
      </div>
      <div className="-mt-0.5 flex flex-col items-center">
        <i className="block h-0 w-0 border-x-[5px] border-b-[6px] border-x-transparent border-b-white" />
        <span className="hud-num rounded-[3px] bg-black/45 px-1.5 text-sm leading-[18px] text-white tabular-nums">{Math.round(heading) % 360}</span>
      </div>
    </div>
  );
}

/** Shield (four 25-point cells) above health, like Fortnite's bottom-left vitals. */
/** Duos: your teammate's health above yours, the knocked banner with the bleed-out bar, revive progress. */
function SquadHud({ squad }: { squad: NonNullable<HudState["squad"]> }) {
  return (
    <>
      <div className="absolute bottom-[6.5rem] left-4 flex w-[17rem] flex-col gap-1.5 pointer-coarse:bottom-[5.2rem] pointer-coarse:w-48">
        {squad.mates.map((m, i) => (
          <div key={i} className="rounded-[4px] bg-black/45 px-2 py-1">
            <div className="flex items-center justify-between">
              <span className="hud-label truncate text-xs text-[#b9d6ff]">{m.name}</span>
              <span className="hud-label text-[11px] text-white/70">{!m.alive ? "OUT" : m.knocked ? "KNOCKED" : `${m.hp}`}</span>
            </div>
            <div className="mt-0.5 flex h-1.5 gap-[2px]">
              {m.alive && !m.knocked ? (
                <>
                  <div className="h-full bg-[#2ea7f2]" style={{ width: `${Math.min(100, m.shield) / 2}%` }} />
                  <div className="h-full bg-[#3fd65a]" style={{ width: `${Math.min(100, m.hp) / 2}%` }} />
                </>
              ) : m.alive ? (
                <div className="h-full bg-[#f0503a]" style={{ width: `${m.knockHp}%` }} />
              ) : null}
            </div>
          </div>
        ))}
      </div>
      {squad.knocked && (
        <div className="absolute top-[22%] left-1/2 w-72 -translate-x-1/2 text-center">
          <div className="hud-label text-2xl text-[#ff5a4a]" style={{ WebkitTextStroke: "1px rgba(0,0,0,0.5)" }}>
            KNOCKED
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-black/55">
            <div className="h-full bg-[#f0503a]" style={{ width: `${squad.knockHp}%` }} />
          </div>
          <div className="hud-label mt-1 text-xs text-white/80">{squad.reviveText || "Crawl to your teammate so they can revive you"}</div>
        </div>
      )}
      {squad.revive > 0 && (
        <div className="absolute top-1/2 left-1/2 mt-20 w-56 -translate-x-1/2 text-center">
          <div className="hud-label text-xs text-white">{squad.reviveText}</div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-black/55">
            <div className="h-full bg-[#5ff07a]" style={{ width: `${squad.revive * 100}%` }} />
          </div>
        </div>
      )}
    </>
  );
}

function Vitals({ hp, shield, healing }: { hp: number; shield: number; healing: number }) {
  const h = Math.max(0, Math.min(100, hp));
  const s = Math.max(0, Math.min(100, shield));
  return (
    <div className="absolute bottom-4 left-4 w-[17rem] pointer-coarse:bottom-2 pointer-coarse:w-48">
      <div className="flex items-center gap-2">
        <span className="grid w-6 place-items-center text-[#5fc8ff]">
          <ShieldIcon />
        </span>
        <span className="hud-num w-10 text-right text-xl leading-none text-white tabular-nums">{Math.ceil(s)}</span>
        <div className="flex flex-1 gap-[3px]">
          {[0, 1, 2, 3].map((k) => {
            const f = Math.max(0, Math.min(1, (s - k * 25) / 25));
            return (
              <div key={k} className="vital-track h-3 flex-1">
                <div className="vital-fill h-full" style={{ width: `${f * 100}%`, background: "linear-gradient(180deg,#9be3ff,#2ea7f2 55%,#1677d6)" }} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="grid w-6 place-items-center text-[#5ff07a]">
          <HealthIcon />
        </span>
        <span className="hud-num w-10 text-right text-[28px] leading-none text-white tabular-nums">{Math.ceil(h)}</span>
        <div className="vital-track relative h-5 flex-1">
          <div className="vital-fill h-full" style={{ width: `${h}%`, background: h > 30 ? "linear-gradient(180deg,#a8ff9a,#3fd65a 55%,#1f9c3c)" : "linear-gradient(180deg,#ffb09a,#f0503a 55%,#b8261a)" }} />
          {healing > 0 && <div className="absolute inset-y-0 left-0 bg-white/35" style={{ width: `${Math.min(100, h + healing * 15)}%`, mixBlendMode: "overlay" }} />}
        </div>
      </div>
      {healing > 0 && (
        <div className="mt-1 ml-[4.5rem] flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden bg-black/50">
            <div className="h-full bg-[#5ff07a]" style={{ width: `${healing * 100}%` }} />
          </div>
          <span className="hud-label text-[10px] text-white/80">Healing</span>
        </div>
      )}
    </div>
  );
}

const SLOT_SHORT = ["Pickaxe", "Assault Rifle", "Shotgun", "SMG", "Sniper", "Heals", "Shields"];

function WeaponReadout({ hud }: { hud: HudState }) {
  const gun = !hud.build && hud.slot > 0 && hud.slot < 5;
  const rc = hud.inv.colors[hud.inv.rarity[hud.slot] ?? 0] ?? "#ffffff";
  return (
    <div className="mb-1 flex items-end gap-3 pointer-coarse:hidden">
      <div className="text-right">
        <div className="hud-label text-[13px] leading-tight" style={{ color: hud.build ? "#bfe6ff" : hud.slot > 0 && hud.slot < 5 ? rc : "#ffffff" }}>
          {hud.weapon}
        </div>
      </div>
      {gun && (
        <div className="hud-num flex items-baseline leading-none text-white tabular-nums">
          {hud.reloading ? (
            <span className="text-lg text-[#ffd84a]">RELOADING</span>
          ) : (
            <>
              <span className={`text-[30px] ${hud.mag === 0 ? "text-[#ff5a5a]" : ""}`}>{hud.mag}</span>
              <span className="px-1 text-lg text-white/50">|</span>
              <span className="text-lg text-white/75">{hud.reserve}</span>
            </>
          )}
        </div>
      )}
      {hud.slot === 5 && !hud.build && <span className="hud-num text-[30px] leading-none text-white">{hud.heals}</span>}
    </div>
  );
}

function Hotbar({ hud, binds, onSlot }: { hud: HudState; binds: Record<string, string | undefined>; onSlot: (s: number) => void }) {
  return (
    <div className="flex items-end gap-1">
      {hud.bag.order.map((i, pos) => {
        const name = SLOT_SHORT[i]!;
        const owned = hud.inv.owned[i];
        const rar = hud.inv.rarity[i] ?? 0;
        const color = i === 0 ? "#7f8a99" : i === 5 ? "#3fae6a" : i === 6 ? "#3d8ff0" : hud.inv.colors[rar] ?? "#b8bec6";
        const sel = hud.slot === i;
        const ammo = hud.inv.ammo[i];
        return (
          <button
            key={name}
            type="button"
            tabIndex={-1}
            aria-label={name}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSlot(pos);
            }}
            className={`slot pointer-coarse:pointer-events-auto ${sel ? "is-sel" : ""} ${owned ? "" : "is-empty"}`}
            style={owned ? ({ "--rc": color } as React.CSSProperties) : undefined}
          >
            <span className="slot-key">{bindLabel(binds[`slot${pos + 1}`], String(pos + 1))}</span>
            {owned && <WeaponIcon slot={i} cons={i === 6 ? hud.cons6 : hud.cons} />}
            {owned && ammo !== null && ammo !== undefined && <span className="slot-ammo hud-num">{ammo}</span>}
          </button>
        );
      })}
    </div>
  );
}

function BuildBar({ hud, binds }: { hud: HudState; binds: Record<string, string | undefined> }) {
  const pb = getSave().settings.padBinds;
  const pieces = [
    ["wall", binds.wall, "R", pb?.buildWall ?? 7],
    ["floor", binds.floor, "F", pb?.buildFloor ?? 5],
    ["ramp", binds.ramp, "E", pb?.buildStairs ?? 6],
    ["pyramid", binds.roof, "C", pb?.buildCone ?? 4],
  ] as const;
  return (
    <div className="flex items-end gap-1">
      {pieces.map(([id, code, fb, btn]) => {
        const on = hud.build === id;
        return (
          <div key={id} className={`slot build-slot ${on ? "is-sel" : ""}`}>
            <span className="slot-key">{hud.pad ? padButtonLabel(hud.pad, btn) : bindLabel(code, fb)}</span>
            <BuildGlyph kind={id} size={on ? 40 : 34} />
            <span className="slot-ammo hud-num">10</span>
          </div>
        );
      })}
    </div>
  );
}

/** White weapon silhouettes for the hotbar (side view, muzzle to the right). */
function WeaponIcon({ slot: slotIn, cons }: { slot: number; cons?: string | null }) {
  // the heals & shields slot shows whichever item it's on: a shield flask, or the med kit
  const slot = slotIn === 5 || slotIn === 6 ? (cons === "mini" ? 6 : cons === "big" ? 7 : cons === "bandage" ? 8 : 5) : slotIn;
  const f = "#ffffff";
  return (
    <svg viewBox="0 0 64 30" className="slot-icon" aria-hidden>
      {slot === 0 && (
        <g fill={f}>
          <path d="M14 28 L40 6 L43 9 L17 30 Z" />
          <path d="M28 9 Q40 -1 58 9 L56 12 Q42 5 33 12 Z" />
          <path d="M34 6 Q27 2 19 7 L21 10 Q27 6 34 9 Z" />
          <rect x="11" y="25" width="7" height="4" rx="1.5" transform="rotate(-40 14 27)" />
        </g>
      )}
      {slot === 1 && (
        <g fill={f}>
          <path d="M2 11 L13 10 L15 13 L15 17 L5 21 L2 21 Z" />
          <rect x="13" y="10" width="26" height="8" rx="1" />
          {/* the AK's black red-dot sight (never a sniper scope) */}
          <path d="M21 10 L22.5 4 H31.5 L33 10 Z" />
          <rect x="24.5" y="5.6" width="5" height="2.6" fill="#0b1a33" />
          <circle cx="27" cy="6.9" r="0.9" fill="#ff3b2b" />
          <rect x="39" y="11" width="12" height="6" rx="1" />
          <rect x="51" y="12.5" width="11" height="2.5" />
          <rect x="47" y="8" width="2" height="3" />
          <path d="M27 18 L33 18 L35 27 L29 28 Z" />
          <path d="M17 18 L22 18 L20 25 L15 25 Z" />
        </g>
      )}
      {slot === 2 && (
        <g fill={f}>
          <path d="M2 12 L15 11 L17 14 L17 17 L5 21 L2 20 Z" />
          <rect x="15" y="10" width="16" height="7.5" rx="1" />
          <rect x="31" y="10" width="31" height="3" />
          <rect x="31" y="14" width="24" height="2.5" />
          <rect x="35" y="13" width="13" height="5.5" rx="1.5" />
          <path d="M18 17.5 L23 17.5 L21 24 L16 24 Z" />
        </g>
      )}
      {slot === 3 && (
        <g fill={f}>
          <path d="M4 10 L14 10 L14 12 L7 12 L7 16 L14 16 L14 18 L4 18 Z" />
          <rect x="14" y="9" width="25" height="8.5" rx="1" />
          <rect x="21" y="6.5" width="9" height="2.5" />
          <rect x="39" y="11" width="9" height="3.5" />
          <rect x="48" y="9.8" width="11" height="6" rx="1.5" />
          <rect x="30" y="17.5" width="5" height="10" rx="1" />
          <path d="M17 17.5 L22 17.5 L20 24 L15 24 Z" />
        </g>
      )}
      {slot === 4 && (
        <g fill={f}>
          <path d="M1 12 L12 12 L16 15 L16 18 L3 21 L1 21 Z" />
          <rect x="15" y="12" width="20" height="6" rx="1" />
          <rect x="35" y="13.5" width="28" height="2.5" />
          <rect x="18" y="5" width="16" height="4.5" rx="2" />
          <rect x="16" y="4.5" width="3.5" height="5.5" rx="1" />
          <rect x="32.5" y="4" width="3.5" height="6.5" rx="1" />
          <rect x="21" y="9" width="2" height="3" />
          <rect x="29" y="9" width="2" height="3" />
          <path d="M19 18 L24 18 L22 24 L17 24 Z" />
          <rect x="26" y="18" width="5" height="4" />
        </g>
      )}
      {slot === 5 && (
        <g>
          <rect x="18" y="5" width="28" height="21" rx="4" fill={f} />
          <rect x="29" y="9" width="6" height="13" fill="#e23b3b" />
          <rect x="25.5" y="12.5" width="13" height="6" fill="#e23b3b" />
        </g>
      )}
      {slot === 6 && (
        <g>
          {/* mini shield: a small round flask with a cork, light blue */}
          <rect x="29.5" y="4" width="5" height="3.5" rx="1" fill="#c9a36b" />
          <rect x="30" y="7" width="4" height="5" fill={f} />
          <circle cx="32" cy="19.5" r="7.5" fill={f} />
          <path d="M25.6 20.5 A6.4 6.4 0 0 0 38.4 20.5 Z" fill="#6cc4ff" />
        </g>
      )}
      {slot === 7 && (
        <g>
          {/* big shield potion: a tall jug with a cap, deep blue */}
          <rect x="27" y="0.5" width="10" height="4" rx="1.2" fill="#9ec9ff" />
          <rect x="28.5" y="4" width="7" height="3.5" fill={f} />
          <path d="M22 11 Q22 7.5 26 7.5 H38 Q42 7.5 42 11 V26 Q42 29.5 38 29.5 H26 Q22 29.5 22 26 Z" fill={f} />
          <path d="M24 15 H40 V26 Q40 27.5 38 27.5 H26 Q24 27.5 24 26 Z" fill="#1f7ae0" />
          <rect x="24" y="17.5" width="16" height="3" fill="#d6ebff" opacity="0.7" />
        </g>
      )}
      {slot === 8 && (
        <g>
          {/* bandages: a roll with a red band */}
          <rect x="17" y="9" width="30" height="13" rx="6.5" fill={f} />
          <rect x="29" y="9" width="6" height="13" fill="#e23b3b" />
          <ellipse cx="17.5" cy="15.5" rx="3" ry="6.5" fill="#d9dde3" />
        </g>
      )}
    </svg>
  );
}

/** The Ranked on/off switch on a mode card (1v1 and battle royale each have their own ladder). */
function RankedSwitch({ on, rp, label, onToggle }: { on: boolean; rp: number; label: string; onToggle: () => void }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span
        role="switch"
        aria-checked={on}
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 font-display text-sm uppercase italic ring-2 ${on ? "bg-gold text-gold-ink ring-gold" : "bg-black/35 text-white ring-white/30"}`}
      >
        <span className={`relative inline-block h-4 w-8 rounded-full ${on ? "bg-[#2a1d00]/40" : "bg-white/25"}`}>
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${on ? "left-4" : "left-0.5"}`} />
        </span>
        Ranked {on ? "on" : "off"}
      </span>
      <RankBadge rp={rp} size="sm" />
      <span className="hud-label text-[11px] text-white/60">{on ? label : "Turn on to climb the ranks"}</span>
    </div>
  );
}

function RankBadge({ rp, size = "md" }: { rp: number; size?: "sm" | "md" }) {
  const r = rankOf(rp);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-black/40 font-display uppercase italic ring-2 ${size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-base"}`} style={{ color: r.color, ["--tw-ring-color" as string]: r.color }}>
      <span className="not-italic">{r.icon}</span>
      {r.name}
    </span>
  );
}

function RankResult({ ch }: { ch: RankChange }) {
  const r = rankOf(ch.after);
  const d = ch.after - ch.before;
  return (
    <div className="mx-auto mt-4 max-w-md rounded-[8px] bg-black/45 p-3 ring-1 ring-white/15">
      <div className="flex items-center justify-between gap-2">
        <span className="hud-label text-xs text-white/70">Ranked</span>
        <RankBadge rp={ch.after} />
        <span className={`hud-num text-xl ${d >= 0 ? "text-ok" : "text-danger"}`}>
          {d >= 0 ? "+" : ""}
          {d} 🏆
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.round(r.progress * 100)}%`, background: r.color }} />
      </div>
      {ch.up && <div className="screen-title mt-2 text-2xl text-gold">Rank up!</div>}
      {(ch.gold > 0 || ch.gems > 0) && (
        <div className="hud-label mt-1 text-xs text-white/80">
          Ranked rewards: +{ch.gold} gold{ch.gems ? ` · +${ch.gems} gem${ch.gems > 1 ? "s" : ""}` : ""}
        </div>
      )}
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden>
      <path d="M9 1 L17 4 V10 C17 15 13 18 9 19 C5 18 1 15 1 10 V4 Z" fill="currentColor" stroke="#062a4a" strokeWidth="1.4" />
      <path d="M9 4 L14 6 V10 C14 13 12 15 9 16 Z" fill="#ffffff" opacity="0.45" />
    </svg>
  );
}
function HealthIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path d="M7 1 H13 V7 H19 V13 H13 V19 H7 V13 H1 V7 H7 Z" fill="currentColor" stroke="#0b3a14" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}
function StormIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="8" fill="none" stroke="#c9a6ff" strokeWidth="2.4" />
      <path d="M10 5 V10 L13.5 12" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function PlayersIcon() {
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden>
      <circle cx="9" cy="5" r="4" fill="#ffffff" />
      <path d="M1 19 C1 13 4.5 10.5 9 10.5 C13.5 10.5 17 13 17 19 Z" fill="#ffffff" />
    </svg>
  );
}
function ElimIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="6.5" fill="none" stroke="#ffffff" strokeWidth="2.2" />
      <path d="M10 0.5 V6 M10 14 V19.5 M0.5 10 H6 M14 10 H19.5" stroke="#ffffff" strokeWidth="2.2" />
      <circle cx="10" cy="10" r="1.6" fill="#ff4f4f" />
    </svg>
  );
}
function TrophyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path d="M5 2 H15 V8 C15 11 13 13 10 13 C7 13 5 11 5 8 Z" fill="#ffd84a" />
      <path d="M5 4 H2 C2 8 4 9 5.5 9 M15 4 H18 C18 8 16 9 14.5 9" fill="none" stroke="#ffd84a" strokeWidth="1.6" />
      <rect x="8.5" y="12.5" width="3" height="3.5" fill="#ffd84a" />
      <rect x="5.5" y="16" width="9" height="2.5" rx="1" fill="#ffd84a" />
    </svg>
  );
}
function SkullIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d="M10 1.5 C5 1.5 2 5 2 9 C2 11.5 3.3 13.2 5 14 V17.5 H15 V14 C16.7 13.2 18 11.5 18 9 C18 5 15 1.5 10 1.5 Z" fill="currentColor" />
      <circle cx="6.8" cy="9.4" r="2.2" fill="#000" opacity="0.8" />
      <circle cx="13.2" cy="9.4" r="2.2" fill="#000" opacity="0.8" />
      <path d="M8.5 15 V17.5 M11.5 15 V17.5" stroke="#000" strokeOpacity="0.6" strokeWidth="1" />
    </svg>
  );
}

/** Fortnite-style health readout for the build under the crosshair: orange while it is still going up, green once finished. */
function BuildHealth({ info }: { info: NonNullable<HudState["buildInfo"]> }) {
  const pct = Math.max(0, Math.min(1, info.hp / info.max));
  const color = info.building ? "#f5a524" : pct < 0.3 ? "#ef4444" : "#5ad25a";
  return (
    <div className="absolute top-1/2 left-1/2 mt-7 -translate-x-1/2">
      <div className="relative h-[15px] w-36 overflow-hidden rounded-[3px] bg-black/55 shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
        <div className="absolute inset-y-0 left-0 transition-[width] duration-100" style={{ width: `${pct * 100}%`, background: color }} />
        <div className="relative flex h-full items-center gap-1 px-1.5 text-[10px] leading-none font-extrabold text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.7)]">
          <MatIcon mat={info.mat} size={11} />
          <span className="tabular-nums">{info.hp}</span>
          <span className="opacity-70">|</span>
          <span className="tabular-nums">{info.max}</span>
        </div>
      </div>
    </div>
  );
}

function MatIcon({ mat, size = 18 }: { mat: BuildMat; size?: number }) {
  if (mat === "wood")
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
        <rect x="2" y="5" width="16" height="10" rx="3" fill="#c8833f" stroke="#5a3415" strokeWidth="1.2" />
        <ellipse cx="15" cy="10" rx="3" ry="5" fill="#f0c486" stroke="#5a3415" strokeWidth="1.2" />
        <ellipse cx="15" cy="10" rx="1.2" ry="2.2" fill="none" stroke="#a4682f" strokeWidth="0.9" />
        <path d="M4 8h8M4 12h7" stroke="#8d5428" strokeWidth="0.9" />
      </svg>
    );
  if (mat === "brick")
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
        <rect x="2" y="3" width="16" height="14" rx="1.5" fill="#6a5a50" />
        <rect x="3" y="4" width="7" height="3.6" fill="#c25e3c" />
        <rect x="11" y="4" width="6" height="3.6" fill="#a84e34" />
        <rect x="3" y="8.4" width="3.5" height="3.6" fill="#b55a3c" />
        <rect x="7.5" y="8.4" width="9.5" height="3.6" fill="#c96a46" />
        <rect x="3" y="12.8" width="8" height="3.4" fill="#9a462f" />
        <rect x="12" y="12.8" width="5" height="3.4" fill="#c25e3c" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d="M3 7l7-3 7 3v7l-7 3-7-3z" fill="#8e959d" stroke="#2b3036" strokeWidth="1.2" />
      <path d="M3 7l7 3 7-3M10 10v7" fill="none" stroke="#2b3036" strokeWidth="1.1" />
      <path d="M4.5 8.5l4.5 2v4.5" fill="none" stroke="#c9cfd5" strokeWidth="0.8" />
    </svg>
  );
}

/** Glossy light-blue structure icons, modelled on Fortnite's build bar. */
function BuildGlyph({ kind, size = 32 }: { kind: "wall" | "floor" | "ramp" | "pyramid"; size?: number }) {
  const hi = "#e8f6ff";
  const mid = "#8fd0ff";
  const lo = "#3d8fd6";
  const edge = "#ffffff";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.5))" }}>
      {kind === "wall" && (
        <>
          <path d="M11 9 L27 5 L27 33 L11 37 Z" fill={mid} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M27 5 L31 7 L31 35 L27 33 Z" fill={lo} stroke={edge} strokeWidth="1" strokeLinejoin="round" />
          <path d="M11 9 L27 5 L31 7 L15 11 Z" fill={hi} stroke={edge} strokeWidth="1" strokeLinejoin="round" />
          <path d="M13 12 L25 9" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.4" />
        </>
      )}
      {kind === "floor" && (
        <>
          <path d="M4 21 L20 13 L36 21 L20 29 Z" fill={hi} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M4 21 L20 29 L20 33 L4 25 Z" fill={mid} stroke={edge} strokeWidth="1" strokeLinejoin="round" />
          <path d="M20 29 L36 21 L36 25 L20 33 Z" fill={lo} stroke={edge} strokeWidth="1" strokeLinejoin="round" />
        </>
      )}
      {kind === "ramp" && (
        <>
          <path d="M6 34 L6 30 L12 30 L12 24 L18 24 L18 18 L24 18 L24 12 L30 12 L30 6 L34 6 L34 34 Z" fill={lo} stroke={edge} strokeWidth="1.1" strokeLinejoin="round" />
          {[30, 24, 18, 12, 6].map((y, i) => (
            <path key={y} d={`M${6 + i * 6} ${y} L${12 + i * 6} ${y} L${15 + i * 6} ${y - 2} L${9 + i * 6} ${y - 2} Z`} fill={hi} stroke={edge} strokeWidth="0.8" strokeLinejoin="round" />
          ))}
          <path d="M8 32 L32 8" stroke={mid} strokeWidth="2" strokeOpacity="0.6" />
        </>
      )}
      {kind === "pyramid" && (
        <>
          <path d="M20 6 L5 27 L20 34 Z" fill={hi} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M20 6 L20 34 L35 27 Z" fill={mid} stroke={edge} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M20 6 L5 27 L20 21 L35 27 Z" fill="none" stroke={edge} strokeOpacity="0.5" strokeWidth="0.8" />
        </>
      )}
    </svg>
  );
}

const mapImages = new Map<string, HTMLImageElement>();
function mapImage(src: string) {
  let img = mapImages.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    mapImages.set(src, img);
  }
  return img;
}

function Minimap({ data }: { data: HudState["minimap"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;
    const w = c.width;
    const h = c.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = data.bg ? "#2f7fcf" : "rgba(20,90,40,0.85)";
    g.fillRect(0, 0, w, h);
    // island maps show a 170 m window around the player; arenas show everything
    const view = data.bg ? 85 : data.bounds;
    const cx = data.bg ? data.px : 0;
    const cz = data.bg ? data.pz : 0;
    const mapX = (x: number) => (((x - cx) / view) * 0.5 + 0.5) * w;
    const mapY = (z: number) => (((z - cz) / view) * 0.5 + 0.5) * h;
    const scale = (r: number) => (r / view) * w * 0.5;
    if (data.bg) {
      const img = mapImage(data.bg);
      if (img.complete) {
        const B = data.bounds;
        g.drawImage(img, mapX(-B), mapY(-B), scale(B * 2), scale(B * 2));
      }
    } else {
      // arena: sky, then the deck with its blue (your) and red (rival) halves and the build grid
      // the 1v1 floor: grey Creative grid on grass, blue home strip (you) and red (rival)
      g.fillStyle = "#62b84a";
      g.fillRect(0, 0, w, h);
      const A = data.bounds - 6;
      g.fillStyle = "#c4c9d1";
      g.fillRect(mapX(-A), mapY(-A), scale(A * 2), scale(A * 2));
      if (!data.practice) {
        // your half's strip in blue, the rival's in red (Box Fight splits the hall across x, the long sides)
        const home = data.homeSign ?? 1;
        const strip = Math.min(8, A * 0.3);
        for (const [sg, col] of [
          [home, "rgba(63,169,255,0.45)"],
          [-home, "rgba(255,79,94,0.45)"],
        ] as const) {
          g.fillStyle = col;
          if (data.split === "x") g.fillRect(sg > 0 ? mapX(A - strip) : mapX(-A), mapY(-A), scale(strip), scale(A * 2));
          else g.fillRect(mapX(-A), sg > 0 ? mapY(A - strip) : mapY(-A), scale(A * 2), scale(strip));
        }
      }
      g.strokeStyle = "rgba(60,68,82,0.35)";
      g.lineWidth = 1;
      for (let k = -A; k <= A; k += 4) {
        g.beginPath();
        g.moveTo(mapX(k), mapY(-A));
        g.lineTo(mapX(k), mapY(A));
        g.moveTo(mapX(-A), mapY(k));
        g.lineTo(mapX(A), mapY(k));
        g.stroke();
      }
      if (!data.practice) {
        g.fillStyle = "#ffffff";
        if (data.split === "x") g.fillRect(mapX(0) - 1, mapY(-A), 2, scale(A * 2));
        else g.fillRect(mapX(-A), mapY(0) - 1, scale(A * 2), 2);
      }
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 2;
      g.strokeRect(mapX(-A), mapY(-A), scale(A * 2), scale(A * 2));
    }
    if (data.isle) {
      // spawn island: sand ring, grass top, launch pad
      const ix = mapX(data.isle.x);
      const iz = mapY(data.isle.z);
      g.fillStyle = "#e8d29a";
      g.beginPath();
      g.arc(ix, iz, scale(data.isle.r), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#62bf4b";
      g.beginPath();
      g.arc(ix, iz, scale(data.isle.r * 0.78), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#2a6fd6";
      g.beginPath();
      g.arc(ix, iz, scale(8.5), 0, Math.PI * 2);
      g.fill();
    }
    if (data.next) {
      g.strokeStyle = "rgba(255,255,255,0.95)";
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.arc(mapX(data.next.x), mapY(data.next.z), Math.max(1, scale(data.next.r)), 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    if (data.storm) {
      g.strokeStyle = "rgba(120,90,255,0.95)";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(mapX(data.storm.x), mapY(data.storm.z), Math.max(1, scale(data.storm.r)), 0, Math.PI * 2);
      g.stroke();
    }
    for (const d of data.dots) {
      g.fillStyle = d.team === 1 ? "#8ad7ff" : d.team === 3 ? "#ffe08a" : "#ff4f5e";
      g.strokeStyle = "#000";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(mapX(d.x), mapY(d.z), 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.save();
    g.translate(mapX(data.px), mapY(data.pz));
    g.rotate(-data.yaw);
    g.fillStyle = "#ffffff";
    g.strokeStyle = "#000000";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(5, 6);
    g.lineTo(-5, 6);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }, [data]);
  return (
    <div className="minimap relative">
      <canvas ref={ref} width={220} height={220} className="block h-24 w-24 sm:h-44 sm:w-44" />
      <span className="hud-num absolute top-0.5 left-1/2 -translate-x-1/2 text-xs leading-none text-[#ffd84a] drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">N</span>
    </div>
  );
}

/** Full island map: shown while riding the drop ship and when the player presses M. */
function BigMap({ hud, compact = false }: { hud: HudState; compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const r = hud.royale;
  const data = hud.minimap;
  useEffect(() => {
    const c = ref.current;
    if (!c || !data.bg) return;
    const g = c.getContext("2d");
    if (!g) return;
    const S = c.width;
    const B = data.bounds;
    const P = (v: number) => ((v + B) / (B * 2)) * S;
    const img = mapImage(data.bg);
    g.clearRect(0, 0, S, S);
    if (img.complete) g.drawImage(img, 0, 0, S, S);
    if (r?.bus) {
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.beginPath();
      g.moveTo(P(r.bus.x0), P(r.bus.z0));
      g.lineTo(P(r.bus.x1), P(r.bus.z1));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#2fb8a0";
      g.strokeStyle = "#ffffff";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(P(r.bus.x), P(r.bus.z), 9, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    if (data.next) {
      g.strokeStyle = "rgba(255,255,255,0.95)";
      g.lineWidth = 2.5;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.arc(P(data.next.x), P(data.next.z), Math.max(2, (data.next.r / (B * 2)) * S), 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    if (data.storm && r?.stormStage !== "pre") {
      g.strokeStyle = "rgba(120,90,255,0.95)";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(P(data.storm.x), P(data.storm.z), Math.max(2, (data.storm.r / (B * 2)) * S), 0, Math.PI * 2);
      g.stroke();
    }
    if (r?.stage !== "bus") {
      g.fillStyle = "#ffe14a";
      g.strokeStyle = "#000";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(P(data.px), P(data.pz), 7, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }, [data, r]);
  if (compact)
    return (
      <div className="pointer-events-none absolute top-3 right-3 z-10 text-center">
        <canvas ref={ref} width={480} height={480} className="h-[min(44vh,34vw)] w-[min(44vh,34vw)] rounded-[10px] border-2 border-white/90 shadow-xl" />
        <div className="hud-label mt-1.5 rounded-[4px] bg-black/55 px-3 py-0.5 text-[11px]">Dashed line: drop ship route · ring: first safe zone</div>
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-black/25">
      <div className="relative">
        <canvas ref={ref} width={640} height={640} className="h-[min(72vh,72vw)] w-[min(72vh,72vw)] rounded-[10px] border-2 border-white/90 shadow-2xl" />
        <div className="hud-label absolute -bottom-9 left-1/2 -translate-x-1/2 rounded-[4px] bg-black/60 px-3 py-1 text-xs whitespace-nowrap">Press M to close the map</div>
      </div>
    </div>
  );
}

function TouchPad({
  pad,
  onLookStart,
  onLookMove,
  onLookEnd,
}: {
  pad: PadInput;
  onLookStart: (e: React.PointerEvent) => void;
  onLookMove: (e: React.PointerEvent) => void;
  onLookEnd: (e: React.PointerEvent) => void;
}) {
  const stick = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  return (
    <>
      <div
        className="absolute inset-y-0 right-0 z-20 w-1/2"
        onPointerDown={onLookStart}
        onPointerMove={onLookMove}
        onPointerUp={onLookEnd}
        onPointerCancel={onLookEnd}
      />
      <div
        className="absolute bottom-28 left-4 z-30 h-32 w-32 rounded-full border-2 border-ink/50 bg-bg-deep/40"
        onPointerDown={(e) => {
          stick.current = e.pointerId;
          origin.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (stick.current !== e.pointerId) return;
          const dx = (e.clientX - origin.current.x) / 48;
          const dy = (e.clientY - origin.current.y) / 48;
          pad.moveX = Math.max(-1, Math.min(1, dx));
          pad.moveY = Math.max(-1, Math.min(1, -dy));
        }}
        onPointerUp={() => {
          stick.current = null;
          pad.moveX = 0;
          pad.moveY = 0;
        }}
      />
      <div className="absolute right-3 bottom-3 z-30 grid grid-cols-2 gap-2">
        <Hold label="Fire" on={(v) => (pad.fire = v)} />
        <Hold label="Aim" on={(v) => (pad.aim = v)} />
        <Hold label="Jump" on={(v) => (pad.jump = v)} />
        <Hold label="Build" on={(v) => (pad.wall = v)} />
        <Hold label="Mat" on={(v) => (pad.material = v)} />
        <Hold label="Use" on={(v) => (pad.interact = v)} />
      </div>
    </>
  );
}

function Hold({ label, on }: { label: string; on: (v: boolean) => void }) {
  return (
    <button
      className="hud-label pointer-events-auto h-12 w-16 rounded-full bg-black/40 text-xs text-white ring-2 ring-white/40 active:bg-white/30"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        on(true);
      }}
      onPointerUp={() => on(false)}
      onPointerCancel={() => on(false)}
    >
      {label}
    </button>
  );
}


void Backpack;
void X;
void gearById;
void Home;
