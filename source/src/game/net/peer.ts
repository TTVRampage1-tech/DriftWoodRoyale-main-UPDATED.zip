/**
 * Free peer-to-peer links between players' browsers.
 *
 * Browsers find each other through a "matchmaker" (signaling server) that only passes a few small
 * introduction messages; after that the game data flows straight between the two browsers over WebRTC
 * data channels, so nothing has to be paid for or hosted. By default this uses the free public PeerJS
 * cloud server (0.peerjs.com), speaking its simple WebSocket protocol: register with an id, then send
 * OFFER / ANSWER / CANDIDATE messages to another id and the server relays them.
 *
 * Every link has two channels: "r" (reliable, in order: builds, hits, chat) and "u" (unreliable, for
 * the 20-per-second position updates, where a late packet is worse than a lost one).
 */
export type SignalServer = { host: string; port: number; path: string; key: string; secure: boolean };

export const PEERJS_CLOUD: SignalServer = { host: "0.peerjs.com", port: 443, path: "/", key: "peerjs", secure: true };

/** Tests can point the game at a local matchmaker with ?signal=ws://127.0.0.1:9000/ */
export function signalServerFromUrl(): SignalServer {
  try {
    const q = new URLSearchParams(location.search).get("signal");
    if (q) {
      const u = new URL(q);
      return { host: u.hostname, port: Number(u.port) || (u.protocol === "wss:" ? 443 : 80), path: u.pathname || "/", key: "peerjs", secure: u.protocol === "wss:" };
    }
  } catch {
    /* ignore */
  }
  return PEERJS_CLOUD;
}

const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }, { urls: "stun:stun.cloudflare.com:3478" }];

type SigMsg = { type: string; src?: string; dst?: string; payload?: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit; connectionId?: string; meta?: unknown } };

export type Link = {
  /** The other browser's id. */
  id: string;
  /** Whatever the other side attached when it connected (name etc). */
  meta: unknown;
  send: (data: unknown, unreliable?: boolean) => void;
  close: () => void;
  open: boolean;
};

export type PeerEvents = {
  /** Registered with the matchmaker under our id. */
  onReady?: (id: string) => void;
  /** A link to another player opened (both channels ready). */
  onLink?: (link: Link) => void;
  onData?: (link: Link, data: unknown) => void;
  onLinkClosed?: (link: Link) => void;
  /** Something went wrong: "taken" (the id is in use), "unreachable" (couldn't reach the player), "server" (no matchmaker). */
  onError?: (kind: "taken" | "unreachable" | "server", detail?: string) => void;
};

type Pending = { offered?: boolean; pc: RTCPeerConnection; r?: RTCDataChannel; u?: RTCDataChannel; link: Link; queued: RTCIceCandidateInit[]; remoteSet: boolean; timer: number };

export class Peer {
  readonly id: string;
  private ws: WebSocket | null = null;
  private beat = 0;
  private links = new Map<string, Pending>();
  private closed = false;
  private events: PeerEvents;
  private server: SignalServer;
  private outbox: SigMsg[] = [];
  ready = false;
  /** Registered at least once: after that a dropped socket is reopened. */
  private everReady = false;
  private retry = 0;
  private retryTimer = 0;

  constructor(id: string, events: PeerEvents, server: SignalServer = signalServerFromUrl()) {
    this.id = id;
    this.events = events;
    this.server = server;
    this.openSocket();
  }

  private openSocket() {
    const s = this.server;
    const token = Math.random().toString(36).slice(2);
    const url = `${s.secure ? "wss" : "ws"}://${s.host}:${s.port}${s.path.endsWith("/") ? s.path : s.path + "/"}peerjs?key=${s.key}&id=${encodeURIComponent(this.id)}&token=${token}&version=1.5.4`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.events.onError?.("server");
      return;
    }
    this.ws = ws;
    ws.onmessage = (ev) => {
      let m: SigMsg;
      try {
        m = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      this.onSignal(m);
    };
    ws.onclose = () => {
      window.clearInterval(this.beat);
      if (this.closed) return;
      if (!this.everReady) return this.events.onError?.("server");
      this.ready = false;
      this.retryTimer = window.setTimeout(() => this.openSocket(), Math.min(1000 * 2 ** this.retry++, 15000));
    };
    this.beat = window.setInterval(() => this.raw({ type: "HEARTBEAT" }), 5000);
  }

  private raw(m: SigMsg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
    else if (m.type !== "HEARTBEAT") this.outbox.push(m);
  }

  private onSignal(m: SigMsg) {
    if (m.type === "OPEN") {
      this.ready = true;
      this.retry = 0;
      for (const o of this.outbox.splice(0)) this.raw(o);
      if (!this.everReady) {
        this.everReady = true;
        this.events.onReady?.(this.id);
      }
      return;
    }
    if (m.type === "ID-TAKEN") {
      if (this.everReady) return; // our old socket is still registered: the close handler retries
      this.events.onError?.("taken");
      this.destroy();
      return;
    }
    if (m.type === "ERROR") {
      this.events.onError?.("server", JSON.stringify(m.payload ?? ""));
      return;
    }
    if (m.type === "EXPIRE" && m.src) {
      // the player we tried to reach isn't connected to the matchmaker
      const p = this.links.get(m.src);
      if (p && !p.link.open) {
        this.drop(m.src);
        this.events.onError?.("unreachable", m.src);
      }
      return;
    }
    if (m.type === "LEAVE" && m.src) {
      this.drop(m.src);
      return;
    }
    const from = m.src;
    if (!from || !m.payload) return;
    if (m.type === "OFFER" && m.payload.sdp) void this.answer(from, m.payload.sdp, m.payload.meta);
    else if (m.type === "ANSWER" && m.payload.sdp) {
      const p = this.links.get(from);
      if (!p) return;
      void p.pc.setRemoteDescription(m.payload.sdp).then(() => {
        p.remoteSet = true;
        for (const c of p.queued.splice(0)) void p.pc.addIceCandidate(c).catch(() => undefined);
      });
    } else if (m.type === "CANDIDATE" && m.payload.candidate) {
      const p = this.links.get(from);
      if (!p) return;
      if (p.remoteSet) void p.pc.addIceCandidate(m.payload.candidate).catch(() => undefined);
      else p.queued.push(m.payload.candidate);
    }
  }

  private makeSlot(remote: string, meta: unknown): Pending {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const link: Link = {
      id: remote,
      meta,
      open: false,
      send: (data, unreliable) => {
        const ch = unreliable ? slot.u : slot.r;
        const txt = JSON.stringify(data);
        if (ch && ch.readyState === "open") {
          try {
            ch.send(txt);
          } catch {
            /* buffer full: drop */
          }
        } else if (!unreliable && slot.r && slot.r.readyState === "open") slot.r.send(txt);
      },
      close: () => this.drop(remote),
    };
    const slot: Pending = { pc, link, queued: [], remoteSet: false, timer: 0 };
    pc.onicecandidate = (e) => {
      if (e.candidate) this.raw({ type: "CANDIDATE", dst: remote, payload: { candidate: e.candidate.toJSON(), connectionId: "dw" } });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        const wasOpen = link.open;
        this.drop(remote);
        if (!wasOpen) this.events.onError?.("unreachable", remote);
      }
    };
    // give up on a link that never opens (strict networks without a relay)
    slot.timer = window.setTimeout(() => {
      if (!link.open) {
        this.drop(remote);
        this.events.onError?.("unreachable", remote);
      }
    }, 20000);
    this.links.set(remote, slot);
    return slot;
  }

  private wire(slot: Pending, ch: RTCDataChannel) {
    if (ch.label === "u") slot.u = ch;
    else slot.r = ch;
    ch.onopen = () => this.checkOpen(slot);
    ch.onmessage = (e) => {
      let d: unknown;
      try {
        d = JSON.parse(String(e.data));
      } catch {
        return;
      }
      this.events.onData?.(slot.link, d);
    };
    ch.onclose = () => {
      if (slot.link.open) this.drop(slot.link.id);
    };
    this.checkOpen(slot);
  }

  private checkOpen(slot: Pending) {
    if (slot.link.open) return;
    if (slot.r?.readyState === "open" && slot.u?.readyState === "open") {
      slot.link.open = true;
      window.clearTimeout(slot.timer);
      this.events.onLink?.(slot.link);
    }
  }

  /** Open a link to another player's id; `meta` is shown to them (our name and outfit). */
  connect(remote: string, meta?: unknown) {
    if (this.links.has(remote)) return;
    const slot = this.makeSlot(remote, null);
    slot.offered = true;
    this.wire(slot, slot.pc.createDataChannel("r", { ordered: true }));
    this.wire(slot, slot.pc.createDataChannel("u", { ordered: false, maxRetransmits: 0 }));
    void slot.pc
      .createOffer()
      .then((o) => slot.pc.setLocalDescription(o))
      .then(() => this.raw({ type: "OFFER", dst: remote, payload: { sdp: slot.pc.localDescription!.toJSON(), connectionId: "dw", meta } }))
      .catch(() => this.events.onError?.("unreachable", remote));
  }

  private async answer(remote: string, sdp: RTCSessionDescriptionInit, meta: unknown) {
    // both sides dialled at once: the lower id keeps its own offer
    const cur = this.links.get(remote);
    if (cur?.offered && !cur.link.open && this.id < remote) return;
    this.drop(remote);
    const slot = this.makeSlot(remote, meta);
    slot.pc.ondatachannel = (e) => this.wire(slot, e.channel);
    try {
      await slot.pc.setRemoteDescription(sdp);
      slot.remoteSet = true;
      for (const c of slot.queued.splice(0)) void slot.pc.addIceCandidate(c).catch(() => undefined);
      const a = await slot.pc.createAnswer();
      await slot.pc.setLocalDescription(a);
      this.raw({ type: "ANSWER", dst: remote, payload: { sdp: slot.pc.localDescription!.toJSON(), connectionId: "dw" } });
    } catch {
      this.drop(remote);
    }
  }

  private drop(remote: string) {
    const s = this.links.get(remote);
    if (!s) return;
    this.links.delete(remote);
    window.clearTimeout(s.timer);
    const was = s.link.open;
    s.link.open = false;
    try {
      s.r?.close();
      s.u?.close();
      s.pc.close();
    } catch {
      /* already closed */
    }
    if (was) this.events.onLinkClosed?.(s.link);
  }

  get openLinks(): Link[] {
    return [...this.links.values()].filter((s) => s.link.open).map((s) => s.link);
  }

  destroy() {
    this.closed = true;
    window.clearInterval(this.beat);
    window.clearTimeout(this.retryTimer);
    for (const id of [...this.links.keys()]) this.drop(id);
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
    this.ws = null;
  }
}
