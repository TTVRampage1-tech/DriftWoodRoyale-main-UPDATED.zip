/*
 * Real gunshot recordings: the Free Firearm Sound Library (Ben Jaszczak, Kickstarter 2014), CC0 public
 * domain - see game/sfx/LICENSE-FreeFirearmSFXLibrary-CC0.txt. AK-47 (rifle), Carl Gustav M45 (SMG), Benelli
 * Nova and Winchester Model 12 pump shotguns, Tikka T3 .30-06 bolt-action (sniper). Each shot is cut short
 * before the range's echo comes back.
 */
import ar1 from "../sfx/ar1.wav?url";
import ar2 from "../sfx/ar2.wav?url";
import ar3 from "../sfx/ar3.wav?url";
import ar4 from "../sfx/ar4.wav?url";
import smg1 from "../sfx/smg1.wav?url";
import smg2 from "../sfx/smg2.wav?url";
import smg3 from "../sfx/smg3.wav?url";
import shotgun1 from "../sfx/shotgun1.wav?url";
import shotgun2 from "../sfx/shotgun2.wav?url";
import shotgun3 from "../sfx/shotgun3.wav?url";
import shotgun4 from "../sfx/shotgun4.wav?url";
import sniper1 from "../sfx/sniper1.wav?url";
import sniper2 from "../sfx/sniper2.wav?url";
/*
 * Real pickaxe hits: Kenney "Impact Sounds" (CC0, kenney.nl) - see game/sfx/LICENSE-KenneyImpactSounds-CC0.txt.
 * Wood (heavy wood knocks), brick (stone mining hits, cut before the rubble settles) and metal (heavy metal
 * clangs); each take is short and dry, faded out so nothing rings on or echoes.
 */
import pickWood1 from "../sfx/pick-wood1.wav?url";
import pickWood2 from "../sfx/pick-wood2.wav?url";
import pickWood3 from "../sfx/pick-wood3.wav?url";
import pickWood4 from "../sfx/pick-wood4.wav?url";
import pickBrick1 from "../sfx/pick-brick1.wav?url";
import pickBrick2 from "../sfx/pick-brick2.wav?url";
import pickBrick3 from "../sfx/pick-brick3.wav?url";
import pickBrick4 from "../sfx/pick-brick4.wav?url";
import pickMetal1 from "../sfx/pick-metal1.wav?url";
import pickMetal2 from "../sfx/pick-metal2.wav?url";
import pickMetal3 from "../sfx/pick-metal3.wav?url";
import pickMetal4 from "../sfx/pick-metal4.wav?url";

type GunKind = "ar" | "smg" | "shotgun" | "sniper" | "pickWood" | "pickBrick" | "pickMetal";
const SHOT_URLS: Record<GunKind, string[]> = {
  pickWood: [pickWood1, pickWood2, pickWood3, pickWood4],
  pickBrick: [pickBrick1, pickBrick2, pickBrick3, pickBrick4],
  pickMetal: [pickMetal1, pickMetal2, pickMetal3, pickMetal4],
  ar: [ar1, ar2, ar3, ar4],
  smg: [smg1, smg2, smg3],
  shotgun: [shotgun1, shotgun2, shotgun3, shotgun4],
  sniper: [sniper1, sniper2],
};
/** The recordings' bytes, fetched as soon as the game loads (decoded once the sound starts). */
const shotBytes: Partial<Record<GunKind, Promise<ArrayBuffer[]>>> = {};
function fetchShots() {
  if (typeof fetch !== "function") return;
  for (const k of Object.keys(SHOT_URLS) as GunKind[])
    shotBytes[k] ??= Promise.all(SHOT_URLS[k].map((u) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))))).catch(() => []);
}

export type AudioBus = {
  unlock: () => void;
  setVolumes: (master: number, music: number, sfx: number) => void;
  play: (name: Sfx, volume?: number) => void;
  /** Car engine hum: level 0 = off, else 0..1 throttle/speed (sets pitch). */
  engine: (level: number) => void;
  /** A car exploding (volume falls off with distance). */
  explode: (volume?: number) => void;
  dispose: () => void;
};

export type Sfx =
  | "shot"
  | "smg"
  | "shotgun"
  | "sniper"
  | "hit"
  | "pickWood"
  | "pickBrick"
  | "pickMetal"
  | "head"
  | "build"
  | "built"
  | "material"
  | "chest"
  | "glass"
  | "edit"
  | "tile"
  | "editDone"
  | "weak"
  | "break"
  | "jump"
  | "slide"
  | "hurt"
  | "elim"
  | "reload"
  | "reloadSmg"
  | "reloadShotgun"
  | "reloadSniper"
  | "empty"
  | "pickup"
  | "storm"
  | "win"
  | "swing"
  | "ui";

export function createAudio(): AudioBus {
  let ctx: AudioContext | null = null;
  let master = 0.8;
  let music = 0;
  let sfx = 0.8;
  let disposed = false;
  const masterGainHolder: { g: GainNode | null; m: GainNode | null; s: GainNode | null } = { g: null, m: null, s: null };

  const realShots: Partial<Record<GunKind, AudioBuffer[]>> = {};
  let decoding = false;
  function decodeShots(c: AudioContext) {
    if (decoding) return;
    decoding = true;
    fetchShots();
    for (const k of Object.keys(SHOT_URLS) as GunKind[])
      void shotBytes[k]?.then(async (list) => {
        const bufs: AudioBuffer[] = [];
        for (const ab of list) {
          try {
            bufs.push(await c.decodeAudioData(ab.slice(0)));
          } catch {
            /* that one didn't decode: the others (or the built-in sound) play instead */
          }
        }
        if (bufs.length) realShots[k] = bufs;
      });
  }
  fetchShots();
  function ensure() {
    if (disposed) return null;
    if (!ctx) {
      const AC = window.AudioContext;
      ctx = new AC({ latencyHint: "interactive" });
      const g = ctx.createGain();
      const m = ctx.createGain();
      const s = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -8;
      comp.knee.value = 8;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.002;
      comp.release.value = 0.12;
      g.gain.value = master;
      m.gain.value = music;
      s.gain.value = sfx;
      m.connect(g);
      s.connect(comp);
      comp.connect(g);
      g.connect(ctx.destination);
      masterGainHolder.g = g;
      masterGainHolder.m = m;
      masterGainHolder.s = s;
      decodeShots(ctx);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  function tone(freq: number, dur: number, type: OscillatorType, gain: number, bus: "s" | "m", slide = 0) {
    const c = ensure();
    if (!c || !masterGainHolder[bus]) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur);
    o.connect(g);
    g.connect(masterGainHolder[bus]!);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur: number, gain: number, hp = 800) {
    const c = ensure();
    if (!c || !masterGainHolder.s) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGainHolder.s);
    src.start();
  }

  function envGain(t0: number, peak: number, dur: number) {
    const c = ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    return g;
  }

  function noiseBurst(dur: number, peak: number, filter: BiquadFilterType, freq: number, q: number, when = 0) {
    const c = ensure();
    if (!c || !masterGainHolder.s) return;
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const biq = c.createBiquadFilter();
    biq.type = filter;
    biq.frequency.value = freq;
    biq.Q.value = q;
    const g = envGain(t0, peak, dur);
    src.connect(biq);
    biq.connect(g);
    g.connect(masterGainHolder.s);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    src.onended = () => {
      src.disconnect();
      biq.disconnect();
      g.disconnect();
    };
  }

  function bodyThump(freq: number, dur: number, peak: number, slide: number, when = 0) {
    const c = ensure();
    if (!c || !masterGainHolder.s) return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    o.type = "sine";
    const rate = 0.96 + Math.random() * 0.08;
    o.frequency.setValueAtTime(freq * rate, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(28, (freq + slide) * rate), t0 + dur);
    const g = envGain(t0, peak, dur);
    o.connect(g);
    g.connect(masterGainHolder.s);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  /* ---------- recorded-style sounds, made once as sample buffers ----------
   * Gunshots, reloads and breaking glass are built sample by sample (a supersonic crack, the muzzle blast, the
   * low boom, the echo off the island; springs, clicks and slides for the actions; dozens of glass shards),
   * a few takes of each so repeats don't sound identical. They play like recordings: no oscillators per shot. */
  const bank = new Map<string, AudioBuffer[]>();
  const lpA = (fc: number, sr: number) => 1 - Math.exp((-2 * Math.PI * fc) / sr);
  function makeBuf(c: AudioContext, dur: number, gen: (out: Float32Array, sr: number, rnd: () => number) => void) {
    const sr = c.sampleRate;
    const buf = c.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
    const out = buf.getChannelData(0);
    let seed = (Math.random() * 2 ** 31) | 0;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    gen(out, sr, rnd);
    let peak = 0;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]!));
    if (peak > 0) for (let i = 0; i < out.length; i++) out[i] = out[i]! * (0.92 / peak);
    return buf;
  }
  /** A metal click / knock: a burst of noise ringing a resonance (spring, bolt, magazine catch). */
  function click(out: Float32Array, sr: number, rnd: () => number, at: number, freq: number, decay: number, gain: number) {
    const i0 = Math.floor(at * sr);
    const n = Math.min(out.length - i0, Math.floor(decay * 6 * sr));
    if (n <= 0) return;
    const w = (2 * Math.PI * freq) / sr;
    const r = Math.exp(-1 / (decay * sr));
    const k1 = 2 * r * Math.cos(w);
    const k2 = -r * r;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < n; i++) {
      const x = i < sr * 0.0015 ? (rnd() * 2 - 1) * (1 - i / (sr * 0.0015)) : 0;
      const y = x + k1 * y1 + k2 * y2;
      y2 = y1;
      y1 = y;
      out[i0 + i] = out[i0 + i]! + y * gain * 0.08;
    }
  }
  /*
   * Gunshots, built the way a real one sounds on a recording:
   *  - the supersonic crack of the bullet (rifles, the sniper): an N-wave, a fraction of a millisecond, the
   *    sharp "snap" at the very front;
   *  - the muzzle blast: a huge pressure spike (a Friedlander pulse: instant rise, fast fall, a negative dip)
   *    that clips the microphone, and the burst of hot gas behind it - loud, wide-band noise that darkens
   *    as it dies away in a few tens of milliseconds;
   *  - the body: the low "boom" of the blast in the air and the ground, 60-150 Hz;
   *  - the ground bounce and the nearest surfaces throwing it straight back (a few, very close reflections:
   *    punch, not an echo);
   *  - the action cycling (bolt carrier / slide) right after;
   *  - all of it driven hard into saturation, the way gunshots are always recorded and mixed.
   */
  type ShotSpec = {
    crack: number;
    blast: number;
    blastT: number;
    gas: number;
    gasT: number;
    bright: number;
    dark: number;
    boom: number;
    boomHz: number;
    boomT: number;
    drive: number;
    refl: number;
    action: number;
    actionHz: number;
    dur: number;
  };
  const SHOTS: Record<"ar" | "smg" | "shotgun" | "sniper", ShotSpec> = {
    // assault rifle: a hard supersonic crack, a sharp mid-range blast, solid body
    ar: { crack: 0.9, blast: 1.25, blastT: 0.0014, gas: 0.9, gasT: 0.014, bright: 6500, dark: 900, boom: 0.7, boomHz: 110, boomT: 0.04, drive: 1.6, refl: 0.4, action: 0.35, actionHz: 2700, dur: 0.3 },
    // SMG: small calibre, subsonic-ish: no crack, a tight higher-pitched pop, quick to die
    smg: { crack: 0.15, blast: 1.0, blastT: 0.0009, gas: 0.75, gasT: 0.01, bright: 7500, dark: 1400, boom: 0.45, boomHz: 150, boomT: 0.028, drive: 1.5, refl: 0.3, action: 0.4, actionHz: 3300, dur: 0.22 },
    // pump shotgun: no crack, an enormous blast and a deep, wide boom
    shotgun: { crack: 0, blast: 1.6, blastT: 0.0026, gas: 1.0, gasT: 0.022, bright: 4200, dark: 450, boom: 0.42, boomHz: 68, boomT: 0.07, drive: 1.6, refl: 0.5, action: 0, actionHz: 0, dur: 0.45 },
    // bolt-action sniper: a whip-crack, a huge blast, heavy boom
    sniper: { crack: 1.3, blast: 1.55, blastT: 0.002, gas: 0.95, gasT: 0.018, bright: 8000, dark: 650, boom: 0.4, boomHz: 78, boomT: 0.065, drive: 1.6, refl: 0.5, action: 0, actionHz: 0, dur: 0.5 },
  };
  function shotBuf(c: AudioContext, kind: "ar" | "smg" | "shotgun" | "sniper") {
    const sp = SHOTS[kind];
    return makeBuf(c, sp.dur, (out, sr, rnd) => {
      const dry = new Float32Array(out.length);
      const v = 0.9 + rnd() * 0.2;
      // the bullet's crack arrives first (a little ahead of the blast)
      const crackAt = 0.0004;
      const crackLen = 0.00035 + rnd() * 0.0001;
      const blastAt = sp.crack > 0 ? 0.0011 : 0;
      let lp = 0;
      let lpD = 0;
      let ph = 0;
      const boomHz = sp.boomHz * (0.93 + rnd() * 0.14);
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        const n = rnd() * 2 - 1;
        // N-wave crack
        let x = 0;
        if (sp.crack > 0 && t >= crackAt && t < crackAt + crackLen) x += sp.crack * (1 - (2 * (t - crackAt)) / crackLen) * 1.6;
        const tb = t - blastAt;
        if (tb >= 0) {
          // Friedlander pressure pulse (the "pop" that clips)
          const T = sp.blastT;
          x += sp.blast * (1 - tb / T) * Math.exp(-(tb / T) * 1.6) * 1.9;
          // the gas: bright at first, darker as it dies
          const fc = sp.dark + (sp.bright - sp.dark) * Math.exp(-tb / 0.012);
          lp += lpA(fc, sr) * (n - lp);
          lpD += lpA(220, sr) * (n - lpD);
          x += lp * sp.gas * 2.6 * Math.exp(-tb / sp.gasT) * Math.min(1, tb / 0.0004);
          // the low body, dropping in pitch as the blast spreads
          ph += (2 * Math.PI * boomHz * (1 + 0.9 * Math.exp(-tb / 0.008))) / sr;
          x += (Math.sin(ph) * 0.8 + lpD * 3) * sp.boom * Math.exp(-tb / sp.boomT) * Math.min(1, tb / 0.001);
        }
        dry[i] = x * v;
      }
      // the ground bounce and the nearest surfaces: three close, darker copies (punch, not echo)
      const taps: [number, number][] = [
        [0.0045 + rnd() * 0.002, 0.55],
        [0.011 + rnd() * 0.004, 0.32],
        [0.024 + rnd() * 0.008, 0.18],
      ];
      for (let i = 0; i < out.length; i++) out[i] = dry[i]!;
      for (const [d, g] of taps) {
        const off = Math.floor(d * sr);
        let f = 0;
        const a = lpA(2200, sr);
        for (let i = off; i < out.length; i++) {
          f += a * (dry[i - off]! - f);
          out[i] = out[i]! + f * g * sp.refl;
        }
      }
      // the action cycling right after the shot (rifle bolt carrier / SMG slide)
      if (sp.action > 0) {
        click(out, sr, rnd, 0.018 + rnd() * 0.004, sp.actionHz, 0.005, sp.action);
        click(out, sr, rnd, 0.034 + rnd() * 0.004, sp.actionHz * 0.7, 0.006, sp.action * 0.7);
      }
      // recorded hot: saturate, then a gentle fade so the end never clicks
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        const fade = Math.min(1, (sp.dur - t) / 0.05);
        out[i] = Math.tanh(out[i]! * sp.drive) * fade;
      }
    });
  }
  function glassBuf(c: AudioContext) {
    return makeBuf(c, 1.1, (out, sr, rnd) => {
      // the pane cracking: a hard bright burst
      let lp = 0;
      const a = lpA(1800, sr);
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        const n = rnd() * 2 - 1;
        lp += a * (n - lp);
        const hp = n - lp;
        out[i] = hp * (Math.exp(-t / 0.012) * 1.2 + Math.exp(-t / 0.22) * 0.12);
      }
      // dozens of shards: short glassy rings, thick at first, then pieces landing and tinkling
      for (let k = 0; k < 70; k++) {
        const u = rnd();
        const at = k < 25 ? u * 0.08 : 0.05 + u * u * 0.85;
        const f = 2600 + rnd() * 6800;
        const d = 0.012 + rnd() * 0.06;
        const g = (k < 25 ? 0.9 : 0.55) * (1 - at) * (0.4 + rnd() * 0.6);
        const i0 = Math.floor(at * sr);
        const n = Math.min(out.length - i0, Math.floor(d * 6 * sr));
        const f2 = f * (1.5 + rnd() * 0.9);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const e = Math.exp(-t / d);
          out[i0 + i] = out[i0 + i]! + (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f2 * t + 1)) * e * g * 0.35;
        }
      }
    });
  }
  function fromBank(key: string, make: (c: AudioContext) => AudioBuffer, takes = 3) {
    const c = ensure();
    if (!c) return null;
    let list = bank.get(key);
    if (!list) {
      list = [];
      for (let i = 0; i < takes; i++) list.push(make(c));
      bank.set(key, list);
    }
    return list[Math.floor(Math.random() * list.length)]!;
  }
  function playBuf(buf: AudioBuffer | null, gain: number, rate = 1, lowpass = 0) {
    const c = ctx;
    if (!c || !buf || !masterGainHolder.s) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = gain;
    let f: BiquadFilterNode | null = null;
    if (lowpass > 0) {
      f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = lowpass;
      src.connect(f);
      f.connect(g);
    } else src.connect(g);
    g.connect(masterGainHolder.s);
    src.start();
    src.onended = () => {
      src.disconnect();
      f?.disconnect();
      g.disconnect();
    };
  }
  function gunSample(kind: "ar" | "smg" | "shotgun" | "sniper", mul: number) {
    const v = Math.max(0.06, mul) * (0.92 + Math.random() * 0.12);
    // shots far away lose their crack and sound muffled, like real distant gunfire (the air soaks up the highs)
    const far = mul < 0.95 ? Math.max(0, Math.min(1, (0.95 - mul) / 0.85)) : 0;
    const lp = far > 0 ? 9000 - far * 7800 : 0;
    // the real recordings (a random take each shot, a touch of pitch variation); the built-in sound until
    // they've loaded
    const real = realShots[kind];
    if (real?.length) {
      playBuf(real[Math.floor(Math.random() * real.length)]!, (kind === "smg" ? 0.62 : kind === "ar" ? 0.7 : 0.8) * v, 0.96 + Math.random() * 0.08, lp);
      return;
    }
    playBuf(fromBank("shot-" + kind, (c) => shotBuf(c, kind), 5), (kind === "smg" ? 0.5 : kind === "ar" ? 0.58 : 0.7) * v, 0.97 + Math.random() * 0.06, lp);
  }

  // looping car engine: two detuned saws through a low-pass, pitch follows speed
  /*
   * Car engine, built like a real one sounds: a looped run of exhaust pulses (each cylinder firing: a thump
   * with a little rasp, never two quite the same) whose rate follows the RPM, through some saturation and a
   * filter that opens up as it revs, with a low rumble under it and road / tyre noise growing with speed.
   * The RPM climbs through the gears and drops on each shift, so speeding up sounds like a car going up
   * through its gears instead of one tone sliding up.
   */
  const ENG_F0 = 40;
  let eng: { src: AudioBufferSourceNode; sub: OscillatorNode; road: AudioBufferSourceNode; roadF: BiquadFilterNode; roadG: GainNode; f: BiquadFilterNode; g: GainNode; subG: GainNode } | null = null;
  function engineBuf(c: AudioContext) {
    const N = 8;
    return makeBuf(c, N / ENG_F0, (out, sr, rnd) => {
      const per = sr / ENG_F0;
      for (let k = 0; k < N; k++) {
        const i0 = Math.floor(k * per + (rnd() - 0.5) * per * 0.06);
        const amp = 0.75 + rnd() * 0.35;
        const tone = 70 + rnd() * 30;
        let lp = 0;
        for (let i = 0; i < per * 1.1 && i0 + i < out.length; i++) {
          const t = i / sr;
          const n = rnd() * 2 - 1;
          lp += 0.25 * (n - lp);
          const thump = Math.sin(2 * Math.PI * tone * t) * Math.exp(-t / 0.009);
          const rasp = lp * Math.exp(-t / 0.004) * 0.7;
          out[Math.max(0, i0 + i)] = out[Math.max(0, i0 + i)]! + (thump + rasp) * amp;
        }
      }
    });
  }
  function roadBuf(c: AudioContext) {
    return makeBuf(c, 2, (out, _sr, rnd) => {
      let b = 0;
      for (let i = 0; i < out.length; i++) {
        b = b * 0.985 + (rnd() * 2 - 1) * 0.15;
        out[i] = b;
      }
    });
  }
  function engine(level: number) {
    if (level <= 0) {
      if (eng && ctx) {
        eng.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
        eng.subG.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
        eng.roadG.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      }
      return;
    }
    const c = ensure();
    if (!c || !masterGainHolder.s) return;
    if (!eng) {
      const src = c.createBufferSource();
      src.buffer = engineBuf(c);
      src.loop = true;
      const shaper = c.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * 2 - 1;
        curve[i] = Math.tanh(x * 2.2);
      }
      shaper.curve = curve;
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.Q.value = 1.4;
      const g = c.createGain();
      g.gain.value = 0;
      src.connect(shaper);
      shaper.connect(f);
      f.connect(g);
      g.connect(masterGainHolder.s);
      const sub = c.createOscillator();
      sub.type = "sine";
      const subG = c.createGain();
      subG.gain.value = 0;
      sub.connect(subG);
      subG.connect(masterGainHolder.s);
      const road = c.createBufferSource();
      road.buffer = roadBuf(c);
      road.loop = true;
      const roadF = c.createBiquadFilter();
      roadF.type = "bandpass";
      roadF.frequency.value = 400;
      roadF.Q.value = 0.7;
      const roadG = c.createGain();
      roadG.gain.value = 0;
      road.connect(roadF);
      roadF.connect(roadG);
      roadG.connect(masterGainHolder.s);
      src.start();
      sub.start();
      road.start();
      eng = { src, sub, road, roadF, roadG, f, g, subG };
    }
    const t = c.currentTime;
    // RPM through four gears: each gear revs from ~2,200 to ~5,600 and the next one drops back
    const L = Math.min(1, level);
    const gears = 4;
    const gear = Math.min(gears - 1, Math.floor(L * gears));
    const within = L * gears - gear;
    const rpm = L < 0.17 ? 900 + L * 6000 : 2200 + within * 3400 - gear * 150;
    const fire = (rpm / 60) * 2; // a four-cylinder fires twice per turn
    eng.src.playbackRate.setTargetAtTime(fire / ENG_F0, t, 0.05);
    eng.sub.frequency.setTargetAtTime(fire / 2, t, 0.05);
    eng.f.frequency.setTargetAtTime(350 + (rpm / 6000) * 2600, t, 0.06);
    eng.g.gain.setTargetAtTime(0.05 + L * 0.06, t, 0.08);
    eng.subG.gain.setTargetAtTime(0.03 + L * 0.02, t, 0.08);
    eng.roadF.frequency.setTargetAtTime(300 + L * 900, t, 0.1);
    eng.roadG.gain.setTargetAtTime(L * 0.05, t, 0.15);
  }
  /** A car blowing up: a heavy boom with a crackling fireball and debris. */
  function explosionBuf(c: AudioContext) {
    return makeBuf(c, 2.2, (out, sr, rnd) => {
      let lp = 0;
      let lp2 = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        const n = rnd() * 2 - 1;
        lp += 0.04 * (n - lp);
        lp2 += 0.2 * (n - lp2);
        const boom = Math.sin(2 * Math.PI * (45 + 40 * Math.exp(-t / 0.08)) * t) * Math.exp(-t / 0.35) * 1.2;
        const body = lp * 6 * Math.exp(-t / 0.5);
        const crack = lp2 * Math.exp(-t / 0.05) * 1.5;
        const fire = (rnd() < 0.002 ? (rnd() * 2 - 1) * 2 : 0) * Math.exp(-t / 0.9);
        out[i] = Math.tanh((boom + body + crack + fire) * 1.3);
      }
    });
  }

  return {
    engine,
    explode(volume = 1) {
      playBuf(fromBank("explosion", explosionBuf, 2), 0.9 * Math.max(0.05, Math.min(1.2, volume)));
    },
    unlock() {
      // no background music anywhere (lobby, battle royale, 1v1, free build): sound effects only
      ensure();
    },
    setVolumes(m, mu, s) {
      master = m / 100;
      void mu;
      music = 0;
      sfx = s / 100;
      if (masterGainHolder.g) masterGainHolder.g.gain.value = master;
      if (masterGainHolder.m) masterGainHolder.m.gain.value = music;
      if (masterGainHolder.s) masterGainHolder.s.gain.value = sfx;
    },
    play(name, volume = 1) {
      if (sfx <= 0.01 || master <= 0.01) {
        ensure();
        return;
      }
      const vol = Math.max(0, Math.min(1.4, volume));
      switch (name) {
        case "shot":
          gunSample("ar", vol);
          break;
        case "smg":
          gunSample("smg", vol);
          break;
        case "shotgun":
          gunSample("shotgun", vol);
          break;
        case "sniper":
          gunSample("sniper", vol);
          break;
        case "swing":
          tone(240, 0.08, "triangle", 0.08, "s", 180);
          break;
        case "hit":
          tone(880, 0.05, "square", 0.07, "s");
          break;
        case "pickWood":
        case "pickBrick":
        case "pickMetal": {
          // a real recording of the pickaxe hitting that material (a random take, a touch of pitch variety);
          // the old click until they've loaded
          const real = realShots[name];
          if (real?.length) playBuf(real[Math.floor(Math.random() * real.length)]!, (name === "pickMetal" ? 0.55 : 0.7) * vol, 0.95 + Math.random() * 0.1);
          else tone(880, 0.05, "square", 0.07, "s");
          break;
        }
        case "head":
          tone(1320, 0.07, "square", 0.08, "s");
          tone(1760, 0.09, "square", 0.04, "s");
          break;
        case "build":
          // placing a piece: a soft, solid knock. vol picks the material: 1 wood (warm thock), 0.9 brick (duller
          // and lower), 0.8 metal (a light clink on top); bots' pieces play quieter
          if (vol >= 0.95) {
            bodyThump(150, 0.09, 0.16, -50);
            noiseBurst(0.035, 0.07, "lowpass", 1400, 0.7);
          } else if (vol >= 0.85) {
            bodyThump(115, 0.1, 0.17, -40);
            noiseBurst(0.04, 0.06, "lowpass", 900, 0.7);
          } else if (vol >= 0.75) {
            bodyThump(170, 0.07, 0.12, -60);
            noiseBurst(0.05, 0.035, "bandpass", 3400, 6);
          } else {
            bodyThump(140, 0.08, 0.1 * vol, -40);
            noiseBurst(0.03, 0.04 * vol, "lowpass", 1200, 0.7);
          }
          break;
        case "built":
          // the piece finished building: silent (it was a chime on every piece)
          break;
        case "glass":
          playBuf(fromBank("glass", glassBuf, 3), 0.42 * vol, 0.94 + Math.random() * 0.12);
          break;
        case "chest":
          tone(660, 0.08, "triangle", 0.05, "s", 220);
          tone(990, 0.12, "sine", 0.045, "s", 330);
          noiseBurst(0.18, 0.12 * vol, "highpass", 4000, 0.7);
          break;
        case "material":
          tone(460, 0.05, "triangle", 0.06, "s", 220);
          break;
        case "edit":
          // opening / closing edit: a quiet click
          noiseBurst(0.018, 0.05, "bandpass", 2600, 2.5);
          break;
        case "tile":
          // each tile picked while dragging: a tiny soft tick
          noiseBurst(0.012, 0.03, "bandpass", 3600, 3);
          break;
        case "editDone":
          // edit confirmed: a soft knock as the piece takes its new shape
          bodyThump(170, 0.06, 0.1, -50);
          noiseBurst(0.03, 0.045, "lowpass", 1600, 0.7);
          break;
        case "weak":
          // weak-point hit while harvesting: bright ping
          tone(1180, 0.06, "sine", 0.07, "s", 300);
          tone(1770, 0.08, "sine", 0.045, "s", 200);
          break;
        case "break":
          noise(0.12, 0.22, 300);
          tone(140, 0.1, "triangle", 0.08, "s", -60);
          break;
        case "jump":
          tone(320, 0.08, "sine", 0.05, "s", 80);
          break;
        case "slide":
          // a scuffing whoosh along the ground
          noiseBurst(0.42, 0.22 * vol, "lowpass", 900, 0.9);
          noiseBurst(0.18, 0.1 * vol, "bandpass", 2600, 1.1);
          break;
        case "hurt":
          tone(110, 0.16, "sawtooth", 0.1, "s", -40);
          break;
        case "elim":
          tone(440, 0.1, "square", 0.07, "s");
          tone(660, 0.14, "square", 0.05, "s");
          break;
        case "reload":
          // reloading is silent (the clicks sounded like a shield going on)
          break;
        case "reloadSmg":
          // reloading is silent (the clicks sounded like a shield going on)
          break;
        case "reloadShotgun":
          // reloading is silent (the clicks sounded like a shield going on)
          break;
        case "reloadSniper":
          // reloading is silent (the clicks sounded like a shield going on)
          break;
        case "empty":
          tone(140, 0.04, "square", 0.05, "s");
          break;
        case "pickup":
          tone(620, 0.06, "sine", 0.06, "s", 200);
          break;
        case "storm":
          tone(80, 0.2, "sine", 0.05, "s");
          break;
        case "win":
          tone(523, 0.12, "triangle", 0.08, "s");
          tone(659, 0.14, "triangle", 0.08, "s");
          tone(784, 0.2, "triangle", 0.08, "s");
          break;
        case "ui":
          tone(480, 0.04, "sine", 0.04, "s");
          break;
      }
    },
    dispose() {
      disposed = true;
      void ctx?.close();
      ctx = null;
    },
  };
}
