import { Peer, type Link } from "@/game/net/peer";
import { friends } from "@/game/net/friends";

/**
 * Parties with join codes, peer to peer.
 *
 * The leader's browser registers with the free matchmaker as `dwroyale-<CODE>`; friends type the code in
 * the lobby and their browsers link straight to the leader's. The leader is the hub: it keeps the member
 * list, picks the mode, and when it presses Play every member starts the same match (same seed). In the
 * match the leader's browser runs the bots, the storm and the drop ship and passes the players' updates
 * on to everyone else.
 */
export type PartyMember = { id: string; name: string; skin: string; leader: boolean; /** friend code */ fc?: string };

export type PartyState = {
  /** "queue": public matchmaking (looking for other players, then bots fill the rest). */
  status: "idle" | "creating" | "joining" | "party" | "queue" | "error";
  code: string;
  leader: boolean;
  myId: string;
  members: PartyMember[];
  modeId: string;
  squad: "solo" | "duos";
  error: string;
  /** Matchmaking: seconds until the match starts (bots fill the empty places then); -1 = waiting for an opponent (1v1). */
  queueLeft: number;
  /** Matchmaking: bots added so far while the empty places fill up (counts up to the full lobby). */
  queueFill: number;
};

/** What every member needs to start the same match. */
export type MatchStart = {
  seed: number;
  modeId: string;
  squad: "solo" | "duos";
  hostId: string;
  players: { id: string; name: string; skin: string; team: number }[];
};

export const PARTY_MAX = 16;
const PREFIX = "dwroyale-";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCode() {
  let c = "";
  for (let i = 0; i < 5; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return c;
}

/** Normalise what a player typed into a party code (letters and digits, upper case). */
export function cleanCode(s: string) {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
}

type GameHandler = (from: string, msg: GameMsg) => void;
/** In-match messages; `to` (on the wire) is a member id, or absent for everyone. */
export type GameMsg = { t: string; [k: string]: unknown };

const fresh = (): PartyState => ({ status: "idle", code: "", leader: false, myId: "", members: [], modeId: "royale", squad: "solo", error: "", queueLeft: 0, queueFill: 0 });

/** Matchmaking: how long a lobby waits for real players before the bots fill it, and how many lobbies run at once. */
export const QUEUE_WAIT = (() => {
  try {
    const q = new URLSearchParams(location.search).get("queue");
    if (q !== null && q !== "" && Number.isFinite(Number(q))) return Math.min(40, Number(q));
  } catch {
    /* ignore */
  }
  return 40;
})();
const QUEUE_SLOTS = 8;
const QUEUE_MAX = 16;

class Party {
  state: PartyState = fresh();
  private peer: Peer | null = null;
  private subs = new Set<(s: PartyState) => void>();
  private startSubs = new Set<(m: MatchStart) => void>();
  private gameSubs = new Set<GameHandler>();
  private me = { name: "Builder", skin: "chainline" };
  /** The match currently being played together (so a late update still knows the players). */
  current: MatchStart | null = null;
  /** What this connection is for: a party of friends, or a public matchmaking lobby. */
  private kind: "party" | "queue" = "party";
  private qTimer = 0;
  private qEnds = 0;
  private qFallback = 0;
  private started = false;
  /** Bumped whenever the connection is replaced: events from an old one are ignored. */
  private gen = 0;

  /** Replace the connection with a new one under `id` (events from older connections are dropped). */
  private openPeer(id: string, ev: import("@/game/net/peer").PeerEvents) {
    const g = ++this.gen;
    const old = this.peer;
    this.peer = null;
    old?.destroy();
    const live = () => g === this.gen;
    this.peer = new Peer(id, {
      onReady: (x) => live() && ev.onReady?.(x),
      onLink: (l) => live() && ev.onLink?.(l),
      onData: (l, d) => live() && ev.onData?.(l, d),
      onLinkClosed: (l) => live() && ev.onLinkClosed?.(l),
      onError: (k, d) => live() && ev.onError?.(k, d),
    });
  }

  subscribe(fn: (s: PartyState) => void) {
    this.subs.add(fn);
    fn(this.state);
    return () => void this.subs.delete(fn);
  }
  onStart(fn: (m: MatchStart) => void) {
    this.startSubs.add(fn);
    return () => void this.startSubs.delete(fn);
  }
  private set(p: Partial<PartyState>) {
    this.state = { ...this.state, ...p };
    for (const f of this.subs) f(this.state);
  }

  get inParty() {
    return this.state.status === "party" && this.state.members.length > 1 && this.kind === "party";
  }
  /** Playing (or about to play) a public matchmaking match. */
  get inQueue() {
    return this.kind === "queue" && this.state.status !== "idle";
  }

  /** Make a new party and wait for friends to join with its code. */
  create(name: string, skin: string, modeId: string, squad: "solo" | "duos", tries = 0) {
    this.leave();
    this.kind = "party";
    this.me = { name, skin };
    const code = newCode();
    const id = PREFIX + code;
    this.set({ status: "creating", code, leader: true, myId: id, members: [{ id, name, skin, leader: true, fc: friends.state.code }], modeId, squad, error: "" });
    this.openPeer(id, {
      onReady: () => this.set({ status: "party" }),
      onLink: () => undefined,
      onData: (link, d) => this.onHostData(link, d as GameMsg),
      onLinkClosed: (link) => {
        this.set({ members: this.state.members.filter((m) => m.id !== link.id) });
        this.broadcastRoster();
        this.relayLeft(link.id);
      },
      onError: (kind) => {
        if (kind === "taken" && tries < 3) this.create(name, skin, modeId, squad, tries + 1);
        else if (kind === "server") this.set({ status: "error", error: "Couldn't reach the party server. Check your internet connection and try again." });
      },
    });
  }

  /** Join a friend's party with the code they read out. */
  join(codeIn: string, name: string, skin: string) {
    const code = cleanCode(codeIn);
    if (code.length !== 5) {
      this.set({ status: "error", error: "Party codes are 5 letters and numbers." });
      return;
    }
    this.leave();
    this.kind = "party";
    this.me = { name, skin };
    const id = `${PREFIX}${code}-${Math.random().toString(36).slice(2, 7)}`;
    const host = PREFIX + code;
    this.set({ status: "joining", code, leader: false, myId: id, members: [], error: "" });
    this.openPeer(id, {
      onReady: () => this.peer?.connect(host, { name, skin }),
      onLink: (link) => link.send({ t: "hello", name, skin, fc: friends.state.code }),
      onData: (_link, d) => this.onMemberData(d as GameMsg),
      onLinkClosed: () => {
        const was = this.state.status === "party";
        // tell a match in progress that the host is gone
        this.emitGame(host, { t: "left" });
        this.leave();
        if (was) this.set({ status: "error", error: "The party leader left." });
      },
      onError: (kind) => {
        if (kind === "unreachable") {
          this.leave();
          this.set({ status: "error", error: `No party found with code ${code} (or your network blocked the connection).` });
        } else if (kind === "server") this.set({ status: "error", error: "Couldn't reach the party server. Check your internet connection and try again." });
      },
    });
  }

  leave() {
    this.gen++;
    this.filling = false;
    window.clearInterval(this.qTimer);
    window.clearTimeout(this.qFallback);
    this.qTimer = 0;
    this.peer?.destroy();
    this.peer = null;
    this.current = null;
    this.started = false;
    this.kind = "party";
    this.state = fresh();
    for (const f of this.subs) f(this.state);
  }

  /* ---------- public matchmaking ----------
   * Lobbies have well-known ids (dwroyale-q-<mode>-<solo|duos>-<n>). Looking for a match tries to take
   * lobby 0's id: if that works this browser is the lobby and waits QUEUE_WAIT seconds for others; if the id
   * is taken someone else is already waiting there, so join them (a lobby that already started says "busy",
   * then try the next one). When the wait is over the lobby starts the match and bots fill the rest.
   */
  queue(modeId: string, squad: "solo" | "duos", name: string, skin: string, rankGroup?: number) {
    this.leave();
    // ranked 1v1 has its own lobbies per rank group: look for an opponent waiting in your group, then in the
    // group just above (and below), and if nobody is waiting, wait in your own group's lobby
    this.pool = rankGroup === undefined ? "" : `${modeId}r${rankGroup}`;
    // (the group just below is tried last: a player there is "a little higher" from their side)
    const pools = rankGroup === undefined ? [] : [rankGroup, rankGroup + 1, rankGroup - 1].filter((g) => g >= 0).map((g) => `${modeId}r${g}`);
    this.seekList = pools.flatMap((pool) => [0, 1].map((i) => [pool, i] as [string, number]));
    this.homePool = this.pool;
    this.kind = "queue";
    this.me = { name, skin };
    this.qStart = performance.now();
    this.set({ status: "queue", modeId, squad, members: [{ id: "me", name, skin, leader: true }], leader: false, myId: "", code: "", error: "", queueLeft: this.isDuel() ? -1 : QUEUE_WAIT, queueFill: 0 });
    // no answer from the matchmaker at all (offline, blocked): battle royale carries on here alone and the
    // bots fill in when the wait is over; a 1v1 can't be played without another player
    this.qFallback = window.setTimeout(() => {
      if (!this.peer?.ready && !this.started) this.offlineLobby();
    }, 7000);
    if (this.seekList.length) this.seek(0);
    else this.trySlot(0);
  }

  private pool = "";
  private homePool = "";
  private seekList: [string, number][] = [];
  /** Ranked: try to join the waiting lobbies on the list one by one, then wait in your own. */
  private seek(k: number) {
    if (this.kind !== "queue" || this.started) return;
    const next = this.seekList[k];
    if (!next) {
      this.pool = this.homePool;
      this.trySlot(0);
      return;
    }
    this.pool = next[0];
    this.joinSlot(next[1], () => this.seek(k + 1));
  }

  private qStart = 0;
  private filling = false;
  /** 1v1 matchmaking: two real players, no bots and no time limit. */
  private isDuel() {
    return this.state.modeId === "duel" || this.state.modeId === "boxfight";
  }
  private lobbyMax() {
    return this.isDuel() ? 2 : QUEUE_MAX;
  }
  /** No matchmaker: be your own lobby (the countdown and the bots filling in still show). */
  private offlineLobby() {
    if (this.started) return;
    if (this.isDuel()) {
      this.leave();
      this.set({ status: "error", error: "Couldn't reach matchmaking. 1v1 needs an internet connection (or play with a friend from Party)." });
      return;
    }
    this.gen++;
    this.peer?.destroy();
    this.peer = null;
    this.kind = "queue";
    this.qEnds = this.qStart + QUEUE_WAIT * 1000;
    this.set({ status: "queue", leader: true, myId: "me" });
    window.clearInterval(this.qTimer);
    this.qTimer = window.setInterval(() => this.queueTick(), 120);
  }

  private slotId(i: number) {
    return `${PREFIX}q-${this.pool || this.state.modeId}-${this.state.squad}-${i}`;
  }

  /** Try to be lobby `i`; if it's taken, join whoever is. */
  private trySlot(i: number) {
    if (this.kind !== "queue" || this.started) return;
    if (i >= QUEUE_SLOTS) return this.offlineLobby();
    const id = this.slotId(i);
    this.openPeer(id, {
      onReady: () => {
        window.clearTimeout(this.qFallback);
        // the wait counts from when you pressed Play
        this.qEnds = this.qStart + QUEUE_WAIT * 1000;
        this.set({ leader: true, myId: id, members: [{ id, name: this.me.name, skin: this.me.skin, leader: true, fc: friends.state.code }] });
        window.clearInterval(this.qTimer);
        this.qTimer = window.setInterval(() => this.queueTick(), 120);
      },
      onLink: () => undefined,
      onData: (link, d) => this.onHostData(link, d as GameMsg),
      onLinkClosed: (link) => {
        this.set({ members: this.state.members.filter((m) => m.id !== link.id) });
        this.broadcastRoster();
        this.relayLeft(link.id);
      },
      onError: (kind) => {
        if (kind === "taken") this.joinSlot(i);
        else if (kind === "server") this.offlineLobby();
      },
    });
  }

  private joinSlot(i: number, onFail?: () => void) {
    if (this.kind !== "queue" || this.started) return;
    const host = this.slotId(i);
    const id = `${host}-${Math.random().toString(36).slice(2, 7)}`;
    this.set({ leader: false, myId: id });
    this.openPeer(id, {
      onReady: () => {
        window.clearTimeout(this.qFallback);
        this.peer?.connect(host, this.me);
      },
      onLink: (link) => link.send({ t: "hello", name: this.me.name, skin: this.me.skin, queue: 1 }),
      onData: (_link, d) => {
        const m = d as GameMsg;
        if (m.t === "busy" || m.t === "full") {
          // that lobby already left (or is full): the next one
          if (onFail) onFail();
          else this.trySlot(i + 1);
          return;
        }
        this.onMemberData(m);
      },
      onLinkClosed: () => {
        if (this.started) this.emitGame(host, { t: "left" });
        else this.trySlot(i);
      },
      onError: (kind) => {
        if (kind === "unreachable") {
          if (onFail) onFail();
          else this.trySlot(i + 1);
        } else if (kind === "server") this.offlineLobby();
      },
    });
  }

  private queueTick() {
    if (!this.state.leader || this.started) return;
    const found = this.state.members.length;
    if (this.isDuel()) {
      // 1v1: wait (as long as it takes) for one opponent
      this.set({ queueLeft: -1 });
      this.broadcastRoster();
      if (found >= 2) {
        window.clearInterval(this.qTimer);
        this.start();
      }
      return;
    }
    const left = Math.max(0, (this.qEnds - performance.now()) / 1000);
    if (left > 0 && found < QUEUE_MAX && !this.filling) {
      this.set({ queueLeft: left });
      this.broadcastRoster();
      return;
    }
    // the wait is over: the empty places fill with bots one by one (you see the count go up), then the match
    this.filling = true;
    const fill = Math.min(QUEUE_MAX - found, this.state.queueFill + 1);
    this.set({ queueLeft: 0, queueFill: fill });
    this.broadcastRoster();
    if (found + fill >= QUEUE_MAX) {
      window.clearInterval(this.qTimer);
      // a moment on the full lobby, then go
      window.setTimeout(() => {
        if (this.started) return;
        if (this.state.members.length > 1) this.start();
        else this.soloStart();
      }, 700);
    }
  }

  /** Nobody else to play with: a normal match with bots. */
  private soloStart() {
    if (this.started) return;
    const me = { id: "me", name: this.me.name, skin: this.me.skin, team: 1 };
    const match: MatchStart = { seed: Math.floor(Math.random() * 2 ** 31), modeId: this.state.modeId, squad: this.state.squad, hostId: "me", players: [me] };
    this.leave();
    for (const f of this.startSubs) f(match);
  }

  /** Tell the others in the match that a player's connection closed. */
  private relayLeft(id: string) {
    this.emitGame(id, { t: "left" });
    for (const l of this.peer?.openLinks ?? []) l.send({ t: "g", from: id, m: { t: "left" } });
  }

  /** Leader: change the mode / team size for everyone. */
  setMode(modeId: string, squad: "solo" | "duos") {
    if (!this.state.leader) return;
    this.set({ modeId, squad });
    this.broadcastRoster();
  }

  private broadcastRoster() {
    if (!this.state.leader || !this.peer) return;
    const msg = { t: "roster", members: this.state.members, modeId: this.state.modeId, squad: this.state.squad, code: this.state.code, left: this.state.queueLeft, fill: this.state.queueFill };
    for (const l of this.peer.openLinks) l.send(msg);
  }

  private onHostData(link: Link, d: GameMsg) {
    if (d.t === "hello") {
      if (this.kind === "queue" && (this.started || this.filling || !d.queue)) {
        link.send({ t: "busy" });
        window.setTimeout(() => link.close(), 300);
        return;
      }
      if (this.state.members.length >= (this.kind === "queue" ? this.lobbyMax() : PARTY_MAX)) {
        link.send({ t: "full" });
        window.setTimeout(() => link.close(), 300);
        return;
      }
      const name = String(d.name ?? "Player").slice(0, 16);
      const skin = String(d.skin ?? "chainline");
      const fc = typeof d.fc === "string" ? d.fc.slice(0, 6) : undefined;
      if (!this.state.members.some((m) => m.id === link.id)) this.set({ members: [...this.state.members, { id: link.id, name, skin, leader: false, fc }] });
      this.broadcastRoster();
      return;
    }
    if (d.t === "g") {
      // a member's in-match message: pass it on, then handle it here too
      const to = d.to as string | undefined;
      const inner = d.m as GameMsg;
      const unreliable = !!d.u;
      if (to && to !== this.state.myId) this.peer?.openLinks.find((l) => l.id === to)?.send({ t: "g", from: link.id, m: inner }, unreliable);
      else if (!to) for (const l of this.peer?.openLinks ?? []) if (l.id !== link.id) l.send({ t: "g", from: link.id, m: inner }, unreliable);
      if (!to || to === this.state.myId) this.emitGame(link.id, inner);
    }
  }

  private onMemberData(d: GameMsg) {
    if (d.t === "roster") {
      this.set({ status: this.kind === "queue" ? "queue" : "party", members: d.members as PartyMember[], modeId: String(d.modeId), squad: d.squad === "duos" ? "duos" : "solo", queueLeft: Number(d.left ?? 0), queueFill: Number(d.fill ?? 0) });
      return;
    }
    if (d.t === "full") {
      this.leave();
      this.set({ status: "error", error: "That party is full." });
      return;
    }
    if (d.t === "start") {
      this.started = true;
      this.current = d.match as MatchStart;
      for (const f of this.startSubs) f(this.current);
      return;
    }
    if (d.t === "g") this.emitGame(String(d.from ?? ""), d.m as GameMsg);
  }

  /** Leader: start a match for the whole party. */
  start() {
    if (!this.state.leader) return null;
    const players = this.state.members.map((m, i) => ({ id: m.id, name: m.name, skin: m.skin, team: this.state.squad === "duos" ? 1 + Math.floor(i / 2) : 1 + i }));
    const match: MatchStart = { seed: Math.floor(Math.random() * 2 ** 31), modeId: this.state.modeId, squad: this.state.squad, hostId: this.state.myId, players };
    this.current = match;
    this.started = true;
    for (const l of this.peer?.openLinks ?? []) l.send({ t: "start", match });
    for (const f of this.startSubs) f(match);
    return match;
  }

  /* ---------- in-match messages ---------- */
  onGame(fn: GameHandler) {
    this.gameSubs.add(fn);
    return () => void this.gameSubs.delete(fn);
  }
  private emitGame(from: string, m: GameMsg) {
    for (const f of this.gameSubs) f(from, m);
  }
  /** Send to everyone in the match (or one member with `to`); the leader relays members' messages. */
  sendGame(m: GameMsg, opts?: { to?: string; unreliable?: boolean }) {
    if (!this.peer) return;
    if (this.state.leader) {
      for (const l of this.peer.openLinks) if (!opts?.to || l.id === opts.to) l.send({ t: "g", from: this.state.myId, m }, opts?.unreliable);
    } else {
      const host = this.peer.openLinks[0];
      host?.send({ t: "g", to: opts?.to, m, u: opts?.unreliable ? 1 : 0 }, opts?.unreliable);
    }
  }
}

export const party = new Party();
