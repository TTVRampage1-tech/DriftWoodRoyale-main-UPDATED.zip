import { crazy } from "@/lib/crazygames";
import { Peer, type Link } from "@/game/net/peer";

/**
 * Friends, free and serverless.
 *
 * Every player gets a 6-character friend code. The friend list (and requests still waiting) is saved with the
 * CrazyGames Data module, so on CrazyGames it follows the player's account to any device (in other builds it
 * falls back to this browser's localStorage). While the game is open the browser is reachable on the free
 * PeerJS matchmaker as `dwroyale-f-<code>`: adding someone sends a request straight to their browser, they
 * get a "<name> added you" popup, and accepting makes you friends on both sides. Requests to someone who isn't
 * online wait and are sent again when they are. Friends can invite each other to their party.
 */
export type Friend = { code: string; name: string; since: number };
export type FriendNote =
  | { id: number; kind: "request"; code: string; name: string }
  | { id: number; kind: "accepted"; code: string; name: string }
  | { id: number; kind: "invite"; code: string; name: string; party: string }
  | { id: number; kind: "info"; code: string; name: string; text: string };

type NoteIn = FriendNote extends infer N ? (N extends FriendNote ? Omit<N, "id"> : never) : never;

export type FriendsState = {
  /** This player's friend code ("" until loaded). */
  code: string;
  friends: Friend[];
  /** Requests I sent that haven't been answered yet. */
  outgoing: { code: string; name: string; at: number }[];
  /** Requests waiting for my answer. */
  incoming: { code: string; name: string; at: number }[];
  /** Friend codes seen online recently. */
  online: string[];
  /** Popups to show (newest last). */
  notes: FriendNote[];
  /** The full-screen friends menu is open. */
  panel: boolean;
};

const KEY = "dwroyale-friends-v1";
const PREFIX = "dwroyale-f-";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function cleanFriendCode(s: string) {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

type Saved = { code: string; friends: Friend[]; outgoing: FriendsState["outgoing"]; incoming: FriendsState["incoming"] };
type Msg = { t: string; code?: string; name?: string; party?: string };

class Friends {
  state: FriendsState = { code: "", friends: [], outgoing: [], incoming: [], online: [], notes: [], panel: false };
  private subs = new Set<(s: FriendsState) => void>();
  private peer: Peer | null = null;
  private name = "Builder";
  private noteId = 1;
  private timer = 0;
  private started = false;
  private retryTimer = 0;
  /** Messages waiting for a link to a friend's browser to open. */
  private outbox = new Map<string, Msg[]>();
  /** When each friend's browser was last heard from. */
  private seen = new Map<string, number>();

  subscribe(fn: (s: FriendsState) => void) {
    this.subs.add(fn);
    fn(this.state);
    return () => void this.subs.delete(fn);
  }
  private set(p: Partial<FriendsState>, save = false) {
    this.state = { ...this.state, ...p };
    for (const f of this.subs) f(this.state);
    if (save) this.save();
  }
  private save() {
    const s: Saved = { code: this.state.code, friends: this.state.friends, outgoing: this.state.outgoing, incoming: this.state.incoming };
    crazy.dataSet(KEY, JSON.stringify(s));
  }
  private load(): Saved {
    try {
      const raw = crazy.dataGet(KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<Saved>;
        if (s.code && /^[A-Z0-9]{6}$/.test(s.code)) return { code: s.code, friends: s.friends ?? [], outgoing: s.outgoing ?? [], incoming: s.incoming ?? [] };
      }
    } catch {
      /* start fresh */
    }
    let code = "";
    for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return { code, friends: [], outgoing: [], incoming: [] };
  }

  /** Load the list (call after the CrazyGames SDK is ready) and come online for friends. */
  start(name: string) {
    this.name = name || "Builder";
    if (this.started) return;
    this.started = true;
    const s = this.load();
    this.set({ code: s.code, friends: s.friends, outgoing: s.outgoing, incoming: s.incoming }, true);
    this.goOnline();
    // every so often: see which friends are on, and re-send requests that are still waiting
    this.timer = window.setInterval(() => this.refresh(), 45000);
    window.setTimeout(() => this.refresh(), 2500);
  }
  setName(name: string) {
    this.name = name || "Builder";
  }

  private goOnline() {
    if (!this.state.code) return;
    window.clearTimeout(this.retryTimer);
    this.peer?.destroy();
    this.peer = new Peer(PREFIX + this.state.code, {
      onLink: (link) => this.flush(link),
      onData: (link, d) => this.onData(link, d as Msg),
      onError: (kind, detail) => {
        // a friend who isn't online: forget what was waiting for them (requests are kept and sent again later)
        if (kind === "unreachable" && detail) this.outbox.delete(detail);
        // the game is open in another tab (that one is online for friends), or the matchmaker is out of reach
        if (kind === "server" || kind === "taken") {
          window.clearTimeout(this.retryTimer);
          this.retryTimer = window.setTimeout(() => this.goOnline(), 15000);
        }
      },
    });
  }

  /** Send to a friend's browser, opening a link to it if needed (dropped quietly if they aren't online). */
  private send(code: string, m: Msg) {
    if (!this.peer || !code || code === this.state.code) return;
    const id = PREFIX + code;
    const open = this.peer.openLinks.find((l) => l.id === id);
    if (open) {
      open.send(m);
      return;
    }
    const q = this.outbox.get(id) ?? [];
    q.push(m);
    this.outbox.set(id, q);
    this.peer.connect(id, { code: this.state.code, name: this.name });
  }
  private flush(link: Link) {
    const code = link.id.slice(PREFIX.length);
    this.markOnline(code, true);
    const q = this.outbox.get(link.id);
    if (q) {
      this.outbox.delete(link.id);
      for (const m of q) link.send(m);
    }
    // a short visit: close the link after a while (the next message opens a new one)
    window.setTimeout(() => link.close(), 8000);
  }
  private markOnline(code: string, _on: boolean) {
    this.seen.set(code, Date.now());
    if (!this.state.online.includes(code)) this.set({ online: [...this.state.online, code] });
  }

  private note(n: NoteIn) {
    const full = { ...n, id: this.noteId++ } as FriendNote;
    this.set({ notes: [...this.state.notes.slice(-3), full] });
  }
  dismiss(id: number) {
    this.set({ notes: this.state.notes.filter((n) => n.id !== id) });
  }
  /** Open or close the full-screen friends menu (from the top bar of any menu screen). */
  show(open: boolean) {
    this.set({ panel: open });
  }
  isFriend(code: string) {
    return this.state.friends.some((f) => f.code === code);
  }

  private onData(link: Link, m: Msg) {
    const code = cleanFriendCode(m.code ?? link.id.slice(PREFIX.length));
    const name = String(m.name ?? "Player").slice(0, 16);
    if (!code || code === this.state.code) return;
    this.markOnline(code, true);
    if (m.t === "freq") {
      if (this.isFriend(code)) {
        // already friends (they lost their list): just confirm
        link.send({ t: "facc", code: this.state.code, name: this.name });
        return;
      }
      // they asked me while I'd asked them: that's a yes from both
      if (this.state.outgoing.some((o) => o.code === code)) {
        this.befriend(code, name);
        link.send({ t: "facc", code: this.state.code, name: this.name });
        this.note({ kind: "accepted", code, name });
        return;
      }
      if (!this.state.incoming.some((r) => r.code === code)) this.set({ incoming: [...this.state.incoming, { code, name, at: Date.now() }] }, true);
      this.note({ kind: "request", code, name });
    } else if (m.t === "facc") {
      const wasNew = !this.isFriend(code);
      this.befriend(code, name);
      if (wasNew) this.note({ kind: "accepted", code, name });
    } else if (m.t === "fdel") {
      this.set({ friends: this.state.friends.filter((f) => f.code !== code) }, true);
    } else if (m.t === "finv" && m.party && this.isFriend(code)) {
      // one popup per friend: a newer invite replaces the older one
      this.set({ notes: this.state.notes.filter((n) => !(n.kind === "invite" && n.code === code)) });
      this.note({ kind: "invite", code, name, party: String(m.party) });
    } else if (m.t === "fdec") {
      this.note({ kind: "info", code, name, text: `${name} declined your party invite` });
    } else if (m.t === "fyes") {
      this.note({ kind: "info", code, name, text: `${name} accepted your party invite` });
    } else if (m.t === "hi") {
      // a friend checking who's online: say hi back (and keep their name current)
      if (this.isFriend(code)) this.set({ friends: this.state.friends.map((f) => (f.code === code ? { ...f, name } : f)) }, true);
    }
  }

  private befriend(code: string, name: string) {
    const friends = this.isFriend(code) ? this.state.friends.map((f) => (f.code === code ? { ...f, name } : f)) : [...this.state.friends, { code, name, since: Date.now() }];
    this.set(
      {
        friends,
        outgoing: this.state.outgoing.filter((o) => o.code !== code),
        incoming: this.state.incoming.filter((r) => r.code !== code),
      },
      true,
    );
  }

  /** Send a friend request to a code (the popup on their side says "<my name> added you"). */
  add(codeIn: string, name = ""): string {
    const code = cleanFriendCode(codeIn);
    if (code.length !== 6) return "Friend codes are 6 letters and numbers.";
    if (code === this.state.code) return "That's your own code.";
    if (this.isFriend(code)) return "You're already friends.";
    // they already asked me: accepting is the same thing
    if (this.state.incoming.some((r) => r.code === code)) {
      this.accept(code);
      return "";
    }
    if (!this.state.outgoing.some((o) => o.code === code)) this.set({ outgoing: [...this.state.outgoing, { code, name, at: Date.now() }] }, true);
    this.send(code, { t: "freq", code: this.state.code, name: this.name });
    return "";
  }
  accept(code: string) {
    this.dropRequestNotes(code);
    const r = this.state.incoming.find((x) => x.code === code);
    this.befriend(code, r?.name ?? "Player");
    this.send(code, { t: "facc", code: this.state.code, name: this.name });
  }
  /** Answered (here or in the menu): the "added you" popup for them goes away. */
  private dropRequestNotes(code: string) {
    this.set({ notes: this.state.notes.filter((n) => !(n.kind === "request" && n.code === code)) });
  }
  decline(code: string) {
    this.dropRequestNotes(code);
    this.set({ incoming: this.state.incoming.filter((r) => r.code !== code) }, true);
  }
  cancel(code: string) {
    this.set({ outgoing: this.state.outgoing.filter((o) => o.code !== code) }, true);
  }
  remove(code: string) {
    this.set({ friends: this.state.friends.filter((f) => f.code !== code) }, true);
    this.send(code, { t: "fdel", code: this.state.code, name: this.name });
  }
  /** Ask a friend to join my party (they get a popup to accept or decline). */
  invite(code: string, partyCode: string) {
    this.send(code, { t: "finv", code: this.state.code, name: this.name, party: partyCode });
  }
  /** Answer a party invite: the friend who sent it sees whether it was accepted or declined. */
  answerInvite(noteId: number, yes: boolean) {
    const n = this.state.notes.find((x) => x.id === noteId);
    this.dismiss(noteId);
    if (!n || n.kind !== "invite") return;
    this.send(n.code, { t: yes ? "fyes" : "fdec", code: this.state.code, name: this.name });
  }

  /** Check who is online and re-send requests nobody has answered yet. */
  refresh() {
    if (!this.peer) return;
    for (const f of this.state.friends) this.send(f.code, { t: "hi", code: this.state.code, name: this.name });
    for (const o of this.state.outgoing) this.send(o.code, { t: "freq", code: this.state.code, name: this.name });
    // whoever hasn't been heard from for a couple of checks is shown offline
    const now = Date.now();
    this.set({ online: this.state.online.filter((c) => now - (this.seen.get(c) ?? 0) < 100000) });
  }

  stop() {
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.timer);
    this.peer?.destroy();
    this.peer = null;
    this.started = false;
  }
}

export const friends = new Friends();
