import { Peer, type Link, type PeerEvents } from "@/game/net/peer";
import { cleanChat, cleanName, MAX_CHAT } from "@/game/net/chatFilter";
import { crazy } from "@/lib/crazygames";

/**
 * World chat and the player directory, free and serverless (like parties and matchmaking).
 *
 * Everyone with the game open joins the "world room": one player's browser holds the room's well-known id
 * on the free PeerJS matchmaker (`dwroyale-w-0`) and everyone else links to it. That browser (the hub) keeps
 * who is online (name, friend code, level, rank, in the lobby or in a match), passes chat on to everyone and
 * answers name searches. When the hub closes the game, the others notice and one of them takes over.
 * A full room (ROOM_MAX) opens room 1, 2...: those hubs link up to room 0 and pass the chat and their player
 * list on, so it's still one world.
 *
 * Moderation, on every message:
 * - the filter (chatFilter.ts) on the way out, on the hub, and on the way in;
 * - the hub's limits: one message every 2 s (a short burst allowed), no repeating the same message, and a
 *   short time out for anyone who keeps trying;
 * - Mute (only you stop seeing someone) and Report: players reported by three different people are muted
 *   for everyone for 15 minutes and their messages are taken down;
 * - chat is off whenever CrazyGames asks for it (its disableChat setting), and players can turn it off in
 *   Settings. World chat is only shown in the lobby.
 */
export type Presence = {
  /** friend code */
  fc: string;
  name: string;
  /** level */
  lv: number;
  /** rank name (battle royale) */
  rank: string;
  /** in the lobby or playing */
  st: "lobby" | "match";
  /** the mode they're playing / have picked */
  md: string;
  skin: string;
};
export type ChatLine = { id: string; fc: string; name: string; x: string; at: number; sys?: boolean };

export type WorldState = {
  status: "off" | "connecting" | "online" | "offline";
  /** Players online (all rooms). */
  online: number;
  lines: ChatLine[];
  /** Last search's results (null: no search yet). */
  results: Presence[] | null;
  searching: boolean;
  query: string;
  /** Friend codes muted on this device. */
  muted: string[];
  /** A short note for the chat box ("Slow down" ...). */
  notice: string;
  /** CrazyGames turned chat off (or this player did, in Settings). */
  chatOff: boolean;
};

const PREFIX = "dwroyale-w-";
const ROOMS = 4;
const ROOM_MAX = 40;
const HISTORY = 40;
const MUTE_KEY = "dwroyale-muted-v1";
/** Seconds between messages (with a burst of BURST). */
const SLOW = 2;
const BURST = 3;
const REPORTS_TO_MUTE = 3;
const REPORT_MUTE_MIN = 15;

type Msg = { t: string; [k: string]: unknown };
type Client = { link: Link; p?: Presence; bridge?: boolean; list?: Presence[]; count?: number; tokens: number; refill: number; last: string; lastAt: number; strikes: number; timeout: number; heard: number };

function cleanPresence(raw: unknown): Presence | null {
  const p = raw as Partial<Presence> | null;
  if (!p || typeof p !== "object") return null;
  const fc = String(p.fc ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  if (fc.length !== 6) return null;
  return {
    fc,
    name: cleanName(String(p.name ?? "Player")),
    lv: Math.max(1, Math.min(999, Math.floor(Number(p.lv) || 1))),
    rank: String(p.rank ?? "").slice(0, 24),
    st: p.st === "match" ? "match" : "lobby",
    md: String(p.md ?? "").slice(0, 16),
    skin: String(p.skin ?? "").slice(0, 32),
  };
}
function cleanLine(raw: unknown): ChatLine | null {
  const m = raw as Partial<ChatLine> | null;
  if (!m || typeof m !== "object") return null;
  const x = cleanChat(String(m.x ?? ""));
  const fc = String(m.fc ?? "").slice(0, 6);
  if (!x || !fc) return null;
  return { id: String(m.id ?? "").slice(0, 24) || Math.random().toString(36).slice(2), fc, name: cleanName(String(m.name ?? "Player")), x, at: Number(m.at) || Date.now() };
}

class World {
  state: WorldState = { status: "off", online: 0, lines: [], results: null, searching: false, query: "", muted: [], notice: "", chatOff: false };
  private subs = new Set<(s: WorldState) => void>();
  private peer: Peer | null = null;
  private gen = 0;
  private me: Presence | null = null;
  private started = false;
  /** Hub of room `room` (or a member linked to it). */
  private hubRoom = -1;
  private room = 0;
  private hubLink: Link | null = null;
  // hub state
  private clients = new Map<string, Client>();
  private history: ChatLine[] = [];
  private reports = new Map<string, Set<string>>();
  private mutedUntil = new Map<string, number>();
  private up: Link | null = null;
  private upTimer = 0;
  private tick = 0;
  private findN = 1;
  /** Searches passed up to room 0, and who asked. */
  private relayFinds = new Map<number, { link: Link | null; n: number }>();
  private myTokens = BURST;
  private myRefill = 0;
  private lastSay = "";
  /** When the hub was last heard from (it sends the player count every few seconds). */
  private heardHub = 0;
  private retry = 0;
  private userOff = false;

  subscribe(fn: (s: WorldState) => void) {
    this.subs.add(fn);
    fn(this.state);
    return () => void this.subs.delete(fn);
  }
  private set(p: Partial<WorldState>) {
    this.state = { ...this.state, ...p };
    for (const f of this.subs) f(this.state);
  }

  /** Come online (once the friend code is known). */
  start(me: Presence) {
    this.me = cleanPresence(me);
    if (!this.me || this.started) return;
    this.started = true;
    let muted: string[] = [];
    try {
      muted = JSON.parse(localStorage.getItem(MUTE_KEY) || "[]") as string[];
    } catch {
      /* none */
    }
    this.set({ muted: Array.isArray(muted) ? muted.slice(0, 500) : [], chatOff: this.userOff || crazy.chatDisabled });
    crazy.onChatSetting(() => this.set({ chatOff: this.userOff || crazy.chatDisabled }));
    this.tryRoom(0);
    this.tick = window.setInterval(() => this.onTick(), 5000);
  }
  /** Your name, level, rank or status changed (sent to the room). */
  update(me: Partial<Presence>) {
    if (!this.me) return;
    const next = cleanPresence({ ...this.me, ...me });
    if (!next || JSON.stringify(next) === JSON.stringify(this.me)) return;
    this.me = next;
    if (this.hubRoom >= 0) this.broadcastCount();
    else this.hubLink?.send({ t: "up", p: this.me });
  }
  /** The player's own "chat off" setting (CrazyGames' setting turns it off too). */
  setUserOff(off: boolean) {
    this.userOff = off;
    this.set({ chatOff: off || crazy.chatDisabled });
  }
  get myCode() {
    return this.me?.fc ?? "";
  }

  /* ---------- connection ---------- */
  private openPeer(id: string, ev: PeerEvents) {
    const g = ++this.gen;
    this.peer?.destroy();
    this.peer = null;
    const live = () => g === this.gen;
    this.peer = new Peer(id, {
      onReady: (x) => live() && ev.onReady?.(x),
      onLink: (l) => live() && ev.onLink?.(l),
      onData: (l, d) => live() && ev.onData?.(l, d),
      onLinkClosed: (l) => live() && ev.onLinkClosed?.(l),
      onError: (k, d) => live() && ev.onError?.(k, d),
    });
  }
  private resetHub() {
    this.clients.clear();
    this.relayFinds.clear();
    this.up = null;
    window.clearTimeout(this.upTimer);
    this.hubRoom = -1;
    this.hubLink = null;
  }
  /** Take room k's id (be its hub), or link to whoever has it. */
  private tryRoom(k: number) {
    this.resetHub();
    this.room = k;
    if (this.state.status !== "online") this.set({ status: "connecting" });
    this.openPeer(PREFIX + k, {
      onReady: () => this.becomeHub(k),
      onData: (link, d) => this.onHubData(link, d as Msg),
      onLinkClosed: (link) => this.onHubLinkClosed(link),
      onLink: (link) => {
        if (link === this.up) link.send({ t: "bridge", room: k });
      },
      onError: (kind, detail) => {
        if (kind === "taken") this.joinRoom(k);
        else if (kind === "server") {
          this.set({ status: "offline" });
          this.later(20000);
        }
        else if (kind === "unreachable" && detail === PREFIX + "0" && this.hubRoom > 0) {
          // (room 0 is gone: this room becomes room 0)
          this.up = null;
          this.later(1000 + Math.random() * 2000);
        }
      },
    });
  }
  private joinRoom(k: number) {
    this.resetHub();
    this.room = k;
    const host = PREFIX + k;
    this.openPeer(`${host}-${Math.random().toString(36).slice(2, 8)}`, {
      onReady: () => this.peer?.connect(host, { world: 1 }),
      onLink: (link) => {
        this.hubLink = link;
        this.heardHub = performance.now();
        this.retry = 0;
        link.send({ t: "hi", p: this.me });
        this.set({ status: "online" });
      },
      onData: (_link, d) => this.onMemberData(d as Msg),
      onLinkClosed: () => {
        // the hub left: someone takes over (a moment's wait so everyone doesn't try at once)
        this.hubLink = null;
        this.later(400 + Math.random() * 2600);
      },
      onError: (kind) => {
        if (kind === "unreachable") this.later(3000 + Math.random() * 4000);
        else if (kind === "server") {
          this.set({ status: "offline" });
          this.later(20000);
        }
      },
    });
  }
  private laterT = 0;
  private later(ms: number) {
    window.clearTimeout(this.laterT);
    this.retry++;
    this.laterT = window.setTimeout(() => this.tryRoom(0), Math.min(60000, ms * Math.min(4, 1 + this.retry * 0.25)));
  }

  /* ---------- the hub ---------- */
  private becomeHub(k: number) {
    this.hubRoom = k;
    this.retry = 0;
    this.set({ status: "online" });
    // keep the chat this browser had already seen
    this.history = this.state.lines.filter((l) => !l.sys).slice(-HISTORY);
    if (k > 0) this.linkUp();
    this.broadcastCount();
  }
  /** Room k > 0: link up to room 0 to share the chat and the player list. */
  private linkUp() {
    if (this.hubRoom <= 0 || !this.peer) return;
    this.peer.connect(PREFIX + "0", { world: 1, bridge: this.hubRoom });
    // (the link shows up in onLink: the first link we opened ourselves is the way up)
    const wait = window.setInterval(() => {
      const l = this.peer?.openLinks.find((x) => x.id === PREFIX + "0");
      if (l) {
        window.clearInterval(wait);
        this.up = l;
        l.send({ t: "bridge", room: this.hubRoom });
        this.sendPlist();
      }
    }, 300);
    window.setTimeout(() => window.clearInterval(wait), 20000);
  }
  private everyone(): Presence[] {
    const out: Presence[] = [];
    if (this.me) out.push(this.me);
    for (const c of this.clients.values()) {
      if (c.bridge) out.push(...(c.list ?? []));
      else if (c.p) out.push(c.p);
    }
    return out;
  }
  private totalCount() {
    let n = this.me ? 1 : 0;
    for (const c of this.clients.values()) n += c.bridge ? (c.count ?? c.list?.length ?? 0) : 1;
    return n;
  }
  private upCount = 0;
  private broadcastCount() {
    if (this.hubRoom < 0) return;
    const n = this.hubRoom > 0 && this.up ? Math.max(this.upCount, this.totalCount()) : this.totalCount();
    this.set({ online: n });
    for (const c of this.clients.values()) c.link.send({ t: "count", n });
    if (this.hubRoom > 0) this.sendPlist();
  }
  private sendPlist() {
    if (!this.up) return;
    const list = this.everyone();
    this.up.send({ t: "plist", list: list.slice(0, 80), count: list.length });
  }
  private onHubLinkClosed(link: Link) {
    if (link === this.up) {
      // room 0 went: try again in a moment (if nobody holds room 0 any more, this room becomes it)
      this.up = null;
      window.clearTimeout(this.upTimer);
      this.upTimer = window.setTimeout(() => this.linkUp(), 2000 + Math.random() * 3000);
      return;
    }
    this.clients.delete(link.id);
    this.broadcastCount();
  }
  private onHubData(link: Link, m: Msg) {
    if (link === this.up) {
      this.onUpData(m);
      return;
    }
    let c = this.clients.get(link.id);
    if (!c) {
      if (m.t !== "hi" && m.t !== "bridge") return;
      const people = [...this.clients.values()].filter((x) => !x.bridge).length;
      if (m.t === "hi" && people >= ROOM_MAX - 1) {
        link.send({ t: "full" });
        window.setTimeout(() => link.close(), 400);
        return;
      }
      c = { link, tokens: BURST, refill: performance.now(), last: "", lastAt: 0, strikes: 0, timeout: 0, heard: 0 };
      this.clients.set(link.id, c);
    }
    c.heard = performance.now();
    if (m.t === "hi" || m.t === "up") {
      const p = cleanPresence(m.p);
      if (!p) return;
      c.p = p;
      if (m.t === "hi") link.send({ t: "hist", m: this.history });
      this.broadcastCount();
    } else if (m.t === "bridge") {
      c.bridge = true;
      link.send({ t: "hist", m: this.history });
      this.broadcastCount();
    } else if (m.t === "plist" && c.bridge) {
      c.list = (Array.isArray(m.list) ? m.list : []).map(cleanPresence).filter((p): p is Presence => !!p).slice(0, 80);
      c.count = Math.max(c.list.length, Math.min(500, Number(m.count) || 0));
    } else if (m.t === "say" && !c.bridge) {
      const res = this.admit(c, String(m.x ?? ""), c.p);
      if (typeof res === "string") link.send({ t: "sys", x: res });
      // (the sender gets it back too: that's how they see their own message)
      else if (res) this.publish(res, null);
    } else if (m.t === "msg" && c.bridge) {
      // chat from another room: pass it on here (and to the other rooms)
      const line = cleanLine(m.m);
      if (line && !this.isTimedOut(line.fc)) this.publish(line, link);
    } else if (m.t === "find") {
      this.find(String(m.q ?? ""), (list) => link.send({ t: "found", n: m.n, list }), link, Number(m.n));
    } else if (m.t === "rep") {
      // (a room passing a report up says who made it)
      this.hubReport(String(m.fc ?? ""), c.bridge ? String(m.by ?? "") : (c.p?.fc ?? ""), !!c.bridge);
    } else if (m.t === "hide" && c.bridge) {
      this.takeDown(String(m.fc ?? ""), link);
    }
  }
  /** Room k > 0: messages from room 0. */
  private onUpData(m: Msg) {
    if (m.t === "msg") {
      const line = cleanLine(m.m);
      if (!line) return;
      this.pushHistory(line);
      for (const c of this.clients.values()) if (!c.bridge) c.link.send({ t: "msg", m: line });
      this.showLine(line);
    } else if (m.t === "count") {
      this.upCount = Number(m.n) || 0;
      this.set({ online: Math.max(this.upCount, this.totalCount()) });
      for (const c of this.clients.values()) c.link.send({ t: "count", n: this.state.online });
    } else if (m.t === "found") {
      const r = this.relayFinds.get(Number(m.n));
      this.relayFinds.delete(Number(m.n));
      const list = (Array.isArray(m.list) ? m.list : []).map(cleanPresence).filter((p): p is Presence => !!p);
      if (r?.link) r.link.send({ t: "found", n: r.n, list });
      else if (r) this.gotResults(r.n, list);
    } else if (m.t === "hide") {
      this.takeDown(String(m.fc ?? ""), this.up);
    } else if (m.t === "hist") {
      // (room 0's chat so far, on linking up)
      for (const l of (Array.isArray(m.m) ? m.m : []).map(cleanLine)) if (l && !this.history.some((h) => h.id === l.id)) this.pushHistory(l);
    }
  }
  private isTimedOut(fc: string) {
    return (this.mutedUntil.get(fc) ?? 0) > Date.now();
  }
  /**
   * The hub's checks on a message from a player: rate, repeats, time outs, the filter. Returns the line to
   * pass on, a reason it wasn't (sent back to the player), or null to drop it quietly.
   */
  private admit(c: { tokens: number; refill: number; last: string; lastAt: number; strikes: number; timeout: number }, raw: string, p: Presence | undefined | null): ChatLine | string | null {
    if (!p) return null;
    const now = performance.now();
    if (this.isTimedOut(p.fc)) return "You've been muted for a while after reports from other players.";
    if (c.timeout > now) return `Slow down: you can chat again in ${Math.ceil((c.timeout - now) / 1000)}s.`;
    c.tokens = Math.min(BURST, c.tokens + (now - c.refill) / 1000 / SLOW);
    c.refill = now;
    if (c.tokens < 1) {
      c.strikes++;
      // keeps trying: a short time out (longer each time)
      if (c.strikes >= 3) {
        c.timeout = now + 15000 * Math.min(4, c.strikes - 2);
        return "Slow down: chat paused for a few seconds.";
      }
      return "Slow down.";
    }
    const x = cleanChat(raw);
    if (!x) return null;
    if (x.toLowerCase() === c.last && now - c.lastAt < 30000) return "You just said that.";
    c.tokens -= 1;
    c.last = x.toLowerCase();
    c.lastAt = now;
    if (c.strikes > 0 && c.tokens >= BURST - 0.5) c.strikes = 0;
    return { id: `${p.fc}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, fc: p.fc, name: p.name, x, at: Date.now() };
  }
  private pushHistory(line: ChatLine) {
    this.history = [...this.history.filter((h) => h.id !== line.id), line].slice(-HISTORY);
  }
  /** Send a line to everyone in this room (and the linked rooms), except where it came from. */
  private publish(line: ChatLine, from: Link | null) {
    if (this.history.some((h) => h.id === line.id)) return;
    this.pushHistory(line);
    for (const c of this.clients.values()) if (c.link !== from) c.link.send({ t: "msg", m: line });
    if (this.up && this.up !== from) this.up.send({ t: "msg", m: line });
    this.showLine(line);
  }
  private hubReport(target: string, by: string, viaBridge: boolean) {
    if (!target || !by || target === by) return;
    if (this.hubRoom > 0 && this.up && !viaBridge) {
      // room 0 keeps the count for everyone
      this.up.send({ t: "rep", fc: target, by });
      return;
    }
    const set = this.reports.get(target) ?? new Set<string>();
    set.add(by);
    this.reports.set(target, set);
    if (set.size >= REPORTS_TO_MUTE && !this.isTimedOut(target)) {
      this.mutedUntil.set(target, Date.now() + REPORT_MUTE_MIN * 60000);
      this.reports.delete(target);
      this.takeDown(target, null);
    }
  }
  /** Take a player's messages down everywhere (muted after reports). */
  private takeDown(fc: string, from: Link | null) {
    if (!fc) return;
    this.mutedUntil.set(fc, Math.max(this.mutedUntil.get(fc) ?? 0, Date.now() + REPORT_MUTE_MIN * 60000));
    this.history = this.history.filter((h) => h.fc !== fc);
    for (const c of this.clients.values()) if (c.link !== from) c.link.send({ t: "hide", fc });
    if (this.up && this.up !== from) this.up.send({ t: "hide", fc });
    this.set({ lines: this.state.lines.filter((l) => l.fc !== fc) });
  }
  private find(qIn: string, reply: (list: Presence[]) => void, link: Link | null, n: number) {
    const q = qIn.trim().toLowerCase().slice(0, 16);
    // other rooms ask room 0, which knows everyone
    if (this.hubRoom > 0 && this.up) {
      const id = this.findN++;
      this.relayFinds.set(id, { link, n });
      this.up.send({ t: "find", q, n: id });
      window.setTimeout(() => {
        if (this.relayFinds.delete(id)) reply(searchList(this.everyone(), q));
      }, 4000);
      return;
    }
    reply(searchList(this.everyone(), q));
  }

  /* ---------- a member of the room ---------- */
  private onMemberData(m: Msg) {
    this.heardHub = performance.now();
    if (m.t === "full") {
      // this room is full: the next one
      if (this.room + 1 < ROOMS) this.tryRoom(this.room + 1);
      return;
    }
    if (m.t === "hist") {
      const lines = (Array.isArray(m.m) ? m.m : []).map(cleanLine).filter((l): l is ChatLine => !!l);
      const mine = this.state.lines.filter((l) => l.sys);
      this.set({ lines: [...lines.filter((l) => !this.state.muted.includes(l.fc)), ...mine].slice(-HISTORY) });
    } else if (m.t === "msg") {
      const line = cleanLine(m.m);
      if (line) this.showLine(line);
    } else if (m.t === "count") {
      this.set({ online: Math.max(1, Number(m.n) || 1) });
    } else if (m.t === "found") {
      const list = (Array.isArray(m.list) ? m.list : []).map(cleanPresence).filter((p): p is Presence => !!p);
      this.gotResults(Number(m.n), list);
    } else if (m.t === "sys") {
      this.sys(String(m.x ?? "").slice(0, 120));
    } else if (m.t === "hide") {
      const fc = String(m.fc ?? "");
      this.set({ lines: this.state.lines.filter((l) => l.fc !== fc) });
    }
  }
  private showLine(line: ChatLine) {
    if (this.state.muted.includes(line.fc)) return;
    if (this.state.lines.some((l) => l.id === line.id)) return;
    this.set({ lines: [...this.state.lines, line].slice(-HISTORY) });
  }
  private sys(x: string) {
    this.set({ notice: x });
    window.setTimeout(() => {
      if (this.state.notice === x) this.set({ notice: "" });
    }, 4000);
  }
  private onTick() {
    if (this.hubRoom >= 0) {
      // players not heard from for a while have gone
      const now = performance.now();
      for (const [id, c] of this.clients) {
        if (now - c.heard > 20000) {
          this.clients.delete(id);
          c.link.close();
        }
      }
      this.broadcastCount();
      // (old reports fade)
      if (Math.random() < 0.05) this.reports.clear();
      if (this.hubRoom > 0 && !this.up) this.linkUp();
    } else if (this.hubLink) {
      // a hub that has gone quiet has gone (a closed tab doesn't always close the link): someone takes over
      if (performance.now() - this.heardHub > 14000) {
        const l = this.hubLink;
        this.hubLink = null;
        this.gen++;
        l.close();
        this.peer?.destroy();
        this.peer = null;
        this.later(300 + Math.random() * 2500);
        return;
      }
      this.hubLink.send({ t: "up", p: this.me });
    }
  }

  /* ---------- what the lobby uses ---------- */
  /** Send a chat message. Returns a reason when it can't be sent. */
  say(raw: string): string {
    if (this.state.chatOff) return "Chat is turned off.";
    if (!this.me) return "Not online yet.";
    const x = cleanChat(raw);
    if (!x) return "";
    if (raw.length > MAX_CHAT * 1.5) return `Messages are up to ${MAX_CHAT} characters.`;
    // the same limits as the hub, here first (so the box can say why)
    const now = performance.now();
    this.myTokens = Math.min(BURST, this.myTokens + (now - this.myRefill) / 1000 / SLOW);
    this.myRefill = now;
    if (this.myTokens < 1) return "Slow down.";
    if (x.toLowerCase() === this.lastSay) return "You just said that.";
    if (this.hubRoom >= 0) {
      const res = this.admit(this.hubSelf, raw, this.me);
      if (typeof res === "string") return res;
      if (!res) return "";
      this.myTokens -= 1;
      this.lastSay = x.toLowerCase();
      this.publish(res, null);
      return "";
    }
    if (!this.hubLink) return "Connecting to world chat...";
    this.myTokens -= 1;
    this.lastSay = x.toLowerCase();
    window.setTimeout(() => {
      if (this.lastSay === x.toLowerCase()) this.lastSay = "";
    }, 30000);
    this.hubLink.send({ t: "say", x });
    return "";
  }
  private hubSelf = { tokens: BURST, refill: 0, last: "", lastAt: 0, strikes: 0, timeout: 0 };

  private pendingFind = 0;
  /** Look players up by name (or friend code). Results arrive in state.results. */
  search(q: string) {
    const query = q.trim().slice(0, 16);
    this.set({ query, searching: true });
    const n = ++this.pendingFind;
    if (this.hubRoom >= 0) {
      this.find(query, (list) => this.gotResults(n, list), null, n);
      return;
    }
    if (!this.hubLink) {
      this.gotResults(n, []);
      return;
    }
    this.hubLink.send({ t: "find", q: query, n });
    window.setTimeout(() => {
      if (this.pendingFind === n && this.state.searching) this.gotResults(n, []);
    }, 5000);
  }
  private gotResults(n: number, list: Presence[]) {
    if (n !== this.pendingFind) return;
    this.set({ results: list.filter((p) => p.fc !== this.me?.fc), searching: false });
  }
  clearSearch() {
    this.pendingFind++;
    this.set({ results: null, searching: false, query: "" });
  }

  /** Stop seeing a player's messages (this device only). */
  mute(fc: string, on = true) {
    const muted = on ? [...new Set([...this.state.muted, fc])] : this.state.muted.filter((m) => m !== fc);
    try {
      localStorage.setItem(MUTE_KEY, JSON.stringify(muted));
    } catch {
      /* fine */
    }
    this.set({ muted, lines: on ? this.state.lines.filter((l) => l.fc !== fc) : this.state.lines });
  }
  /** Report a player's chat (and mute them here). Three reports mute them for everyone for a while. */
  report(fc: string) {
    this.mute(fc, true);
    if (!this.me) return;
    if (this.hubRoom >= 0) this.hubReport(fc, this.me.fc, false);
    else this.hubLink?.send({ t: "rep", fc });
  }
}

/** Names that start with the search first, then names that contain it; a friend code matches exactly. */
function searchList(all: Presence[], q: string): Presence[] {
  const seen = new Set<string>();
  const uniq = all.filter((p) => !seen.has(p.fc) && seen.add(p.fc));
  if (!q) return uniq.slice(0, 30);
  const code = q.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const starts: Presence[] = [];
  const has: Presence[] = [];
  for (const p of uniq) {
    const n = p.name.toLowerCase();
    if (code.length === 6 && p.fc === code) starts.unshift(p);
    else if (n.startsWith(q)) starts.push(p);
    else if (n.includes(q)) has.push(p);
  }
  return [...starts, ...has].slice(0, 30);
}

export const world = new World();
