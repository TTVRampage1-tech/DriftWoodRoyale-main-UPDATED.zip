// New Year's Eve 2027 fireworks for battle royale. Starts at midnight on the player's own clock.
import { G as Points, F as PointsMaterial, x as Geometry, v as Attr, H as CanvasTexture, y as SpriteMaterial, z as Sprite, q as Group } from "./three-9e551ad5.js";

const START = new Date(2027, 0, 1, 0, 0, 0).getTime(); // local time
const LENGTH = 20 * 60 * 1000; // show and no-damage time: 20 minutes
const test = new URLSearchParams(location.search).has("fireworks"); // add ?fireworks to preview
const COLORS = [[1, .12, .08], [1, .62, .15], [.15, 1, .3], [.2, .45, 1], [.7, .2, 1], [1, .2, .55], [.9, .95, 1]];
const GOLD = [1, .55, .16];
const TRAIL = 9; // points drawn behind every star

let state = null, dot = null, audio = null, noise = null, volume = 1;

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"));
  return new CanvasTexture(c);
}

function words(text, color, size) {
  const map = canvasTexture(1024, 192, (g) => {
    g.font = `italic 900 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.lineWidth = 16; g.strokeStyle = "#06163d"; g.strokeText(text, 512, 100, 960);
    g.fillStyle = color; g.fillText(text, 512, 100, 960);
  });
  const s = new Sprite(new SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set(130, 130 * 192 / 1024, 1);
  s.renderOrder = 10;
  return s;
}

// a cloud of glowing stars, each with a tail that fades behind it
function stars(n, size, trail) {
  const geo = new Geometry();
  const pos = new Attr(new Float32Array(n * trail * 3), 3);
  const col = new Attr(new Float32Array(n * trail * 3), 3);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", col);
  const mat = new PointsMaterial({ size: size * Math.min(2, devicePixelRatio || 1), sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: 2, fog: false, toneMapped: false });
  const p = new Points(geo, mat);
  p.frustumCulled = false;
  return p;
}

// turn the lights and the sky down to night (k = 1 is normal daylight)
function night(k, scene, sky) {
  const keep = state.keep;
  const dim = (obj, key, amount) => {
    if (!obj || obj[key] === undefined) return;
    let e = keep.find((x) => x.obj === obj && x.key === key);
    if (!e) keep.push((e = { obj, key, value: obj[key]?.isColor ? obj[key].clone() : obj[key] }));
    if (e.value?.isColor) obj[key].copy(e.value).multiplyScalar(amount);
    else obj[key] = e.value * amount;
  };
  scene.traverse((o) => { if (o.isLight) dim(o, "intensity", .3 + .7 * k); });
  dim(sky?.sky?.material, "color", .1 + .9 * k);
  dim(sky?.clouds?.material, "color", .15 + .85 * k);
  dim(sky?.clouds?.material, "emissiveIntensity", k);
  dim(sky?.sunDisc?.material, "opacity", k);
  dim(scene.fog, "color", .15 + .85 * k);
  dim(scene, "background", .1 + .9 * k);
}

// a deep boom (plus crackles), arriving a moment after the flash like the real thing
function boom(distance, crackle) {
  if (volume <= 0) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") { audio.resume(); return; }
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const at = audio.currentTime + distance / 343;
    const play = (t, freq, type, peak, length) => {
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      src.buffer = noise;
      filter.type = type; filter.frequency.value = freq;
      gain.gain.setValueAtTime(peak * volume, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + length);
      src.connect(filter).connect(gain).connect(audio.destination);
      src.start(t, Math.random()); src.stop(t + length);
    };
    play(at, 260, "lowpass", .48, .9);
    if (crackle) for (let i = 0; i < 22; i++) play(at + .9 + Math.random() * .9, 3500, "highpass", .07, .03);
  } catch {}
}

function begin(scene, camera) {
  dot ??= canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff"); r.addColorStop(.65, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const root = new Group(); // follows the player, like the sky does
  const m = camera.matrixWorld.elements;
  const yaw = Math.atan2(-m[8], -m[10]); // the way you're facing as the show starts
  const title = words("HAPPY NEW YEAR", "#ffd21f", 140);
  const year = words("2027", "#ffffff", 180);
    root.add(title); root.add(year);
  scene.add(root);
  return { scene, root, title, year, yaw, t: 0, next: 0, shells: [], keep: [], words: [{ sprite: title, delay: .5, height: 72 }, { sprite: year, delay: 2.2, height: 48 }] };
}

function remove(obj) {
  obj.removeFromParent();
  obj.geometry.dispose();
  obj.material.dispose();
}

function end() {
  if (!state) return;
  night(1, state.scene, state.sky);
  for (const s of state.shells) remove(s.obj);
  for (const s of [state.title, state.year]) { s.material.map.dispose(); s.material.dispose(); }
  state.root.removeFromParent();
  state = null;
}

// HAPPY NEW YEAR, then 2027: each one shoots up, bursts and opens out. Repeats every 25 seconds.
function showWords(camera) {
  const cycle = state.t % 25;
  const m = camera.matrixWorld.elements;
  for (const w of state.words) {
    const age = cycle - w.delay;
    if (age < 0) { w.sprite.material.opacity = 0; w.fired = false; continue; }
    if (!w.fired) {
      w.fired = true;
      const yaw = Math.atan2(-m[8], -m[10]); // wherever you're looking now
      w.x = Math.sin(yaw) * 150; w.z = Math.cos(yaw) * 150;
      const obj = stars(1, 10, TRAIL);
      state.root.add(obj);
      state.shells.push({ obj, color: GOLD, x: w.x, z: w.z, top: w.height, age: 0, list: null });
    }
    const open = Math.max(0, Math.min(1, (age - 1.3) / .6));
    const size = 130 * (.15 + .85 * (1 - (1 - open) ** 3));
    w.sprite.position.set(w.x, w.height, w.z);
    w.sprite.scale.set(size, size * 192 / 1024, 1);
    w.sprite.material.opacity = age < 1.3 ? 0 : Math.max(0, Math.min(1, open * 2, (21 - cycle) / 2));
  }
}

function launch() {
  // most go up where you're looking first, the rest all around the sky
  const a = state.yaw + (Math.random() < .65 ? (Math.random() - .5) * 1.6 : Math.random() * Math.PI * 2);
  const d = 130 + Math.random() * 60;
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const obj = stars(1, 7, TRAIL);
  state.root.add(obj);
  state.shells.push({ obj, color, x: Math.sin(a) * d, z: Math.cos(a) * d, top: 38 + Math.random() * 40, age: 0, list: null });
}

function burst(s) {
  remove(s.obj);
  const type = ["peony", "peony", "willow", "ring", "crackle", "double"][Math.floor(Math.random() * 6)];
  const n = type === "ring" ? 70 : 170;
  const speed = 26 + Math.random() * 14;
  const second = COLORS[Math.floor(Math.random() * COLORS.length)];
  const tilt = Math.random() * 1.2, turn = Math.random() * Math.PI;
  s.type = type;
  s.life = type === "willow" ? 3.8 : 2.4;
  s.list = [];
  for (let i = 0; i < n; i++) {
    let x, y, z, v = speed * (.85 + Math.random() * .15), color = type === "willow" ? GOLD : s.color;
    if (type === "ring") {
      const a = (i / n) * Math.PI * 2;
      x = Math.cos(a); y = Math.sin(a) * Math.cos(tilt); z = Math.sin(a) * Math.sin(tilt);
      [x, z] = [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)];
      v = speed;
    } else {
      y = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - y * y);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (type === "double" && i % 3 === 0) { v *= .5; color = second; }
      if (type === "willow") v *= .7;
    }
    const p = [s.x, s.top, s.z];
    s.list.push({ p, v: [x * v, y * v, z * v], color, past: [p.slice()] });
  }
  s.obj = stars(n, 5, TRAIL);
  s.age = 0;
  state.root.add(s.obj);
  boom(Math.hypot(s.x, s.top, s.z), type === "crackle");
}

// write one star and its tail into the buffers
function draw(obj, index, past, color, bright) {
  const pos = obj.geometry.attributes.position.array, col = obj.geometry.attributes.color.array;
  for (let j = 0; j < TRAIL; j++) {
    const q = past[Math.min(j, past.length - 1)], o = (index * TRAIL + j) * 3;
    const f = bright * (1 - j / TRAIL) ** 1.7;
    pos[o] = q[0]; pos[o + 1] = q[1]; pos[o + 2] = q[2];
    // the head burns almost white, the tail keeps the colour
    const white = j === 0 ? .55 : 0;
    col[o] = (color[0] + (1 - color[0]) * white) * f;
    col[o + 1] = (color[1] + (1 - color[1]) * white) * f;
    col[o + 2] = (color[2] + (1 - color[2]) * white) * f;
  }
  obj.geometry.attributes.position.needsUpdate = true;
  obj.geometry.attributes.color.needsUpdate = true;
}

globalThis.__dwFireworks = (scene, camera, dt, sky, settings, island, offSpawn, everyoneDown) => {
  const now = Date.now();
  const on = island && offSpawn && (test || (now >= START && now < START + LENGTH));
  // nobody can be hurt (and the storm waits) from leaving spawn island until the show is over
  globalThis.__dwPeace = !!on;
  if (!on) return end();
  if (state && state.scene !== scene) end(); // new match
  // the show itself waits until everyone is down on the map
  if (!state && !everyoneDown) return;
  state ??= begin(scene, camera);
  state.sky = sky;
  volume = (settings?.master ?? 1) * (settings?.sfx ?? 1);
  dt = Math.min(.05, dt || .016);
  state.t += dt;
  state.dark = Math.min(1, state.t / 3);
  night(1 - state.dark, scene, sky);
  state.root.position.copy(camera.position);
  showWords(camera);
  state.next -= dt;
  if (state.next <= 0 && state.shells.length < 9) { launch(); state.next = .25 + Math.random() * .7; }
  state.shells = state.shells.filter((s) => {
    s.age += dt;
    if (!s.list) { // rising: a sparking gold tail
      const at = (age) => {
        const k = Math.max(0, Math.min(1, age / 1.3));
        return [s.x + Math.sin(age * 14) * .3, -5 + (s.top + 5) * (1 - (1 - k) ** 2), s.z];
      };
      draw(s.obj, 0, Array.from({ length: TRAIL }, (_, j) => at(s.age - j * .045)), GOLD, .9);
      if (s.age >= 1.3) burst(s);
      return true;
    }
    const willow = s.type === "willow";
    const drag = Math.exp(-(willow ? 1.1 : 1.7) * dt), fall = (willow ? 9 : 6) * dt;
    const left = Math.max(0, 1 - s.age / s.life);
    s.list.forEach((star, i) => {
      star.v[0] *= drag; star.v[1] = star.v[1] * drag - fall; star.v[2] *= drag;
      for (let k = 0; k < 3; k++) star.p[k] += star.v[k] * dt;
      star.wait = (star.wait ?? 0) + dt;
      // the tail remembers where the star has been (longer for willows)
      if (star.wait >= (willow ? .09 : .035)) {
        star.wait = 0;
        star.past.unshift(star.p.slice());
        star.past.length = Math.min(star.past.length, TRAIL);
      }
      star.past[0] = star.p.slice();
      let bright = Math.min(1, left * 1.8);
      if (left < .45 && (s.type === "crackle" || willow)) bright *= Math.random() < .5 ? .15 : 1.6; // twinkle
      // white flash at the moment of the burst
      draw(s.obj, i, star.past, s.age < .12 ? [1, 1, 1] : star.color, bright);
    });
    if (left > 0) return true;
    remove(s.obj);
    return false;
  });
};
