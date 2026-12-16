/**
 * Thin, defensive wrapper around the CrazyGames HTML5 SDK v3
 * (https://docs.crazygames.com/sdk/intro/). Every call is a no-op when the SDK
 * script is absent (normal web build, local dev), so the game never depends on it.
 *
 * Covers what a "full" CrazyGames launch needs here:
 * - loading start/stop
 * - gameplay start/stop (start when a match is running, stop on menus, pause, results)
 * - midgame ads between matches, with game audio muted while the ad plays
 * - the platform mute setting
 * - happytime on a win, and the player's CrazyGames username
 * - the Data module (progress save on the player's CrazyGames account), used for the friends list
 */

type AdCallbacks = { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void };
type CrazySdk = {
  init: () => Promise<void>;
  environment?: "local" | "crazygames" | "disabled";
  game: {
    gameplayStart: () => void;
    gameplayStop: () => void;
    loadingStart: () => void;
    loadingStop: () => void;
    happytime: () => void;
    settings?: { muteAudio?: boolean; disableChat?: boolean };
    addSettingsChangeListener?: (fn: (s: { muteAudio?: boolean; disableChat?: boolean }) => void) => void;
  };
  ad: { requestAd: (type: "midgame" | "rewarded", cb: AdCallbacks) => void };
  user?: { getUser: () => Promise<{ username?: string } | null>; isUserAccountAvailable?: boolean };
  /** Progress save, kept with the player's CrazyGames account (synced across devices when signed in). */
  data?: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void; clear: () => void };
};

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazySdk };
  }
}

let sdk: CrazySdk | null = null;
let initPromise: Promise<boolean> | null = null;
let playing = false;
let adPlaying = false;
let platformMuted = false;
const muteListeners = new Set<() => void>();
/** CrazyGames' "disable chat" game setting (also ?disableChat=true for testing, like the SDK's local mode). */
let chatOff = (() => {
  try {
    return new URLSearchParams(location.search).get("disableChat") === "true";
  } catch {
    return false;
  }
})();
const chatListeners = new Set<() => void>();

function emitMute() {
  for (const fn of muteListeners) fn();
}

/** Call once at startup. Resolves true when running with a working SDK. */
export function initCrazyGames(): Promise<boolean> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (typeof window === "undefined") return false;
    const candidate = window.CrazyGames?.SDK;
    if (!candidate) return false;
    try {
      // (index.html already started init() before the game code loaded; wait for that one)
      const early = (window as unknown as { __crazyInit?: Promise<void> }).__crazyInit;
      await (early ?? candidate.init());
      if (candidate.environment === "disabled") return false;
      sdk = candidate;
      platformMuted = !!sdk.game.settings?.muteAudio;
      chatOff = chatOff || !!sdk.game.settings?.disableChat;
      for (const fn of chatListeners) fn();
      sdk.game.addSettingsChangeListener?.((s) => {
        platformMuted = !!s.muteAudio;
        emitMute();
        if (s.disableChat !== undefined) {
          chatOff = !!s.disableChat;
          for (const fn of chatListeners) fn();
        }
      });
      emitMute();
      return true;
    } catch {
      sdk = null;
      return false;
    }
  })();
  return initPromise;
}

export const crazy = {
  get active() {
    return !!sdk;
  },
  loadingStart() {
    try {
      sdk?.game.loadingStart();
    } catch {
      /* ignore */
    }
  },
  loadingStop() {
    try {
      sdk?.game.loadingStop();
    } catch {
      /* ignore */
    }
  },
  gameplayStart() {
    if (playing) return;
    playing = true;
    try {
      sdk?.game.gameplayStart();
    } catch {
      /* ignore */
    }
  },
  gameplayStop() {
    if (!playing) return;
    playing = false;
    try {
      sdk?.game.gameplayStop();
    } catch {
      /* ignore */
    }
  },
  happytime() {
    try {
      sdk?.game.happytime();
    } catch {
      /* ignore */
    }
  },
  /** True while the game should be silent (ad playing or the platform asked for mute). */
  get muted() {
    return adPlaying || platformMuted;
  },
  /** Chat has to be off (CrazyGames' disableChat setting): no world chat, no match chat. */
  get chatDisabled() {
    return chatOff;
  },
  onChatSetting(fn: () => void) {
    chatListeners.add(fn);
    return () => chatListeners.delete(fn);
  },
  onMuteChange(fn: () => void) {
    muteListeners.add(fn);
    return () => muteListeners.delete(fn);
  },
  /**
   * Show a midgame ad (between matches). Always resolves — when ads are unavailable,
   * on cooldown, or blocked, it resolves immediately so the player is never stuck.
   */
  midgameAd(): Promise<void> {
    if (!sdk) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        adPlaying = false;
        emitMute();
        resolve();
      };
      try {
        sdk!.ad.requestAd("midgame", {
          adStarted: () => {
            adPlaying = true;
            emitMute();
          },
          adFinished: finish,
          adError: finish,
        });
      } catch {
        finish();
      }
      // safety net in case no callback ever fires
      window.setTimeout(() => {
        if (!adPlaying) finish();
      }, 4000);
    });
  },
  async username(): Promise<string | null> {
    try {
      if (!sdk?.user?.isUserAccountAvailable) return null;
      const u = await sdk.user.getUser();
      return u?.username ?? null;
    } catch {
      return null;
    }
  },
  /** True when the CrazyGames Data module is there to save into (on CrazyGames, with Progress Save on). */
  get hasData() {
    return !!sdk?.data;
  },
  /**
   * Read a saved value: from the CrazyGames Data module when running on CrazyGames (it follows the player's
   * account across devices), otherwise from this browser's localStorage.
   */
  dataGet(key: string): string | null {
    try {
      if (sdk?.data) {
        const v = sdk.data.getItem(key);
        if (v !== null && v !== undefined) return v;
      }
    } catch {
      /* fall back below */
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  /** Save a value (CrazyGames Data module when available, and always a local copy as a fallback). */
  dataSet(key: string, value: string) {
    try {
      sdk?.data?.setItem(key, value);
    } catch {
      /* e.g. dataModuleDisabled: the local copy still has it */
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode */
    }
  },
};
