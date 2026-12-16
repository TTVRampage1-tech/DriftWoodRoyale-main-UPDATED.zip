/** Shown in the lobby footer so you can tell which build is running (bump it with every release). */
export const GAME_VERSION = "v13";

/** Build grid: pieces are CELL wide and CELL_H tall (1v1.LOL's 5 m pieces; walls a little taller than its 3.5 m). */
export const CELL = 5;
export const CELL_H = 4;

export type Quality = "low" | "medium" | "high";
export type RenderDistance = "low" | "medium" | "high";

export type Action =
  | "jump"
  | "crouch"
  | "sprint"
  | "slide"
  | "inventory"
  | "reload"
  | "edit"
  | "resetEdit"
  | "emote"
  | "interact"
  | "wall"
  | "floor"
  | "ramp"
  | "roof"
  | "material"
  | "slot1"
  | "slot2"
  | "slot3"
  | "slot4"
  | "slot5"
  | "slot6"
  | "rotate"
  | "menu"
  | "drop"
  | "chat";

export type Settings = {
  quality: Quality;
  renderDistance: RenderDistance;
  showCrosshair: boolean;
  shadows: boolean;
  /** Reduced render resolution and expensive effects for lower-end PCs. Applies when the next match starts. */
  potatoGraphics: boolean;
  fpsLimit: number;
  mouseSens: number;
  adsSens: number;
  invertY: boolean;
  aimAssist: boolean;
  /** Fortnite's "Confirm Edit on Release": letting go of fire applies the edit (off: press edit again). */
  editOnRelease: boolean;
  /** Quick Edit: one tap on an edit tile makes a whole common edit (door, window, half wall, quarter floor...). */
  quickEdit?: boolean;
  quickEditReset?: boolean;
  quickEditStay?: boolean;
  /** World chat in the lobby (off hides it). CrazyGames can also turn chat off. */
  worldChat?: boolean;
  /** Chat with the other players in a match. */
  matchChat?: boolean;
  quickEditMiddle?: "window" | "arch";
  /** Field of view in degrees (Fortnite-style camera width). */
  fov?: number;
  /** Screen brightness, percent. */
  brightness?: number;
  /** Shake the camera on explosions, landings and recoil. */
  cameraShake?: boolean;
  /** Right mouse button toggles aiming instead of holding it. */
  aimToggle?: boolean;
  /** Fortnite's Turbo Building: holding the trigger keeps placing pieces. */
  turboBuild?: boolean;
  /** Fortnite's Auto Material Change: out of one material, building switches to the next. */
  autoMaterial?: boolean;
  /** Fortnite's Reset Building Choice: build mode always starts on the wall. */
  resetBuildChoice?: boolean;
  /** Fortnite's "Sprint by Default": sprint whenever moving (tapping the sprint key starts a faster 10 s sprint). */
  sprintByDefault: boolean;
  /** Fortnite's "Auto Open Doors": walking into a closed door opens it. */
  autoOpenDoors: boolean;
  /** The mouse wheel steps through your weapons (off: the wheel only rotates builds and resets edits). */
  scrollWeapons: boolean;
  master: number;
  music: number;
  sfx: number;
  region: string;
  showNet: boolean;
  uiScale: number;
  gamepadSens: number;
  deadzone: number;
  binds: Record<Action, string>;
  /** Controller buttons (standard gamepad button numbers) for each controller action. */
  padBinds: Record<PadAction, number>;
};

/**
 * Controller actions. Out of build mode the triggers aim and fire and the bumpers change weapon; in build mode
 * (Fortnite's "Builder Pro") the triggers and bumpers each pick and place a piece.
 */
export type PadAction =
  | "jump"
  | "fire"
  | "aim"
  | "prevSlot"
  | "nextSlot"
  | "build"
  | "edit"
  | "resetEdit"
  | "reload"
  | "interact"
  | "crouch"
  | "slide"
  | "sprint"
  | "material"
  | "buildWall"
  | "buildFloor"
  | "buildStairs"
  | "buildCone"
  | "emote"
  | "inventory"
  | "pause";

/** Standard gamepad layout: 0 A/✕, 1 B/○, 2 X/□, 3 Y/△, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 L3, 11 R3, 12-15 D-pad up/down/left/right. */
export const DEFAULT_PAD_BINDS: Record<PadAction, number> = {
  jump: 0,
  fire: 7,
  aim: 6,
  prevSlot: 4,
  nextSlot: 5,
  build: 1,
  edit: 3,
  resetEdit: 14,
  reload: 2,
  interact: 2,
  crouch: 11,
  slide: 13,
  sprint: 10,
  material: 15,
  buildWall: 7,
  buildFloor: 5,
  buildStairs: 6,
  buildCone: 4,
  emote: 12,
  inventory: 8,
  pause: 9,
};

export const PAD_ACTION_LABELS: Record<PadAction, string> = {
  jump: "Jump",
  fire: "Fire / place",
  aim: "Aim",
  prevSlot: "Previous weapon",
  nextSlot: "Next weapon",
  build: "Build mode",
  edit: "Edit",
  resetEdit: "Reset edit",
  reload: "Reload",
  interact: "Use / open",
  crouch: "Crouch",
  slide: "Slide",
  sprint: "Tactical sprint (tap)",
  material: "Change material",
  buildWall: "Wall (build mode)",
  buildFloor: "Floor (build mode)",
  buildStairs: "Stairs (build mode)",
  buildCone: "Cone (build mode)",
  emote: "Emote",
  inventory: "Backpack",
  pause: "Pause",
};

export const DEFAULT_BINDS: Record<Action, string> = {
  jump: "Space",
  crouch: "KeyZ",
  sprint: "ShiftLeft",
  slide: "KeyG",
  inventory: "KeyI",
  reload: "Tab",
  edit: "KeyQ",
  resetEdit: "MouseWheel",
  emote: "KeyB",
  interact: "KeyX",
  wall: "KeyR",
  floor: "KeyF",
  ramp: "KeyE",
  roof: "KeyC",
  material: "KeyV",
  slot1: "Digit1",
  slot2: "Digit2",
  slot3: "Digit3",
  slot4: "Digit4",
  slot5: "Digit5",
  slot6: "Digit6",
  rotate: "KeyT",
  menu: "KeyP",
  drop: "KeyH",
  chat: "Enter",
};

export const DEFAULT_SETTINGS: Settings = {
  quality: "medium",
  renderDistance: "medium",
  showCrosshair: true,
  shadows: true,
  potatoGraphics: false,
  fpsLimit: 0,
  mouseSens: 42,
  adsSens: 62,
  invertY: false,
  aimAssist: true,
  editOnRelease: true,
  quickEdit: false,
  quickEditReset: true,
  quickEditStay: false,
  worldChat: true,
  matchChat: true,
  quickEditMiddle: "window",
  fov: 80,
  brightness: 100,
  cameraShake: true,
  aimToggle: false,
  turboBuild: true,
  autoMaterial: true,
  resetBuildChoice: false,
  sprintByDefault: true,
  autoOpenDoors: true,
  scrollWeapons: false,
  master: 80,
  music: 28,
  sfx: 80,
  region: "Local",
  showNet: false,
  uiScale: 100,
  gamepadSens: 46,
  deadzone: 16,
  binds: { ...DEFAULT_BINDS },
  padBinds: { ...DEFAULT_PAD_BINDS },
};

/**
 * Emotes: posed in code on the shared character rig, so they work with every skin. They are sold in the
 * Item Shop (save id `emote-<id>`); only owned emotes show on the emote wheel.
 */
export type Emote = { id: string; name: string; icon: string; price: number; currency: Currency; rarity: Rarity };
export const EMOTES: Emote[] = [
  { id: "wave", name: "Wave", icon: "👋", price: 200, currency: "gold", rarity: "common" },
  { id: "clap", name: "Applause", icon: "👏", price: 250, currency: "gold", rarity: "common" },
  { id: "salute", name: "Salute", icon: "🫡", price: 300, currency: "gold", rarity: "uncommon" },
  { id: "jacks", name: "Jumping Jacks", icon: "🤸", price: 400, currency: "gold", rarity: "uncommon" },
  { id: "robot", name: "Robot", icon: "🤖", price: 600, currency: "gold", rarity: "rare" },
  { id: "groove", name: "Groove", icon: "🎶", price: 700, currency: "gold", rarity: "rare" },
  { id: "disco", name: "Disco", icon: "🪩", price: 60, currency: "gems", rarity: "epic" },
  { id: "floss", name: "Floss", icon: "🕺", price: 90, currency: "gems", rarity: "legendary" },
  { id: "bow", name: "Take a Bow", icon: "🙇", price: 200, currency: "gold", rarity: "common" },
  { id: "dab", name: "Dab", icon: "💪", price: 350, currency: "gold", rarity: "uncommon" },
  { id: "hype", name: "Hype", icon: "✊", price: 450, currency: "gold", rarity: "uncommon" },
  { id: "chill", name: "Chill", icon: "😎", price: 500, currency: "gold", rarity: "rare" },
  { id: "boxing", name: "Shadow Boxing", icon: "🥊", price: 650, currency: "gold", rarity: "rare" },
  { id: "karate", name: "Karate Kicks", icon: "🥋", price: 70, currency: "gems", rarity: "epic" },
  { id: "shuffle", name: "Running Man", icon: "👟", price: 80, currency: "gems", rarity: "epic" },
  { id: "playdead", name: "Play Dead", icon: "😵", price: 90, currency: "gems", rarity: "legendary" },
  { id: "flex", name: "Flex", icon: "💪", price: 300, currency: "gold", rarity: "uncommon" },
  { id: "shrug", name: "Shrug", icon: "🤷", price: 200, currency: "gold", rarity: "common" },
  { id: "facepalm", name: "Facepalm", icon: "🤦", price: 250, currency: "gold", rarity: "common" },
  { id: "thinking", name: "Hmm...", icon: "🤔", price: 250, currency: "gold", rarity: "common" },
  { id: "cheer", name: "Cheer", icon: "🙌", price: 300, currency: "gold", rarity: "common" },
  { id: "tpose", name: "T-Pose", icon: "🧍", price: 350, currency: "gold", rarity: "uncommon" },
  { id: "march", name: "March", icon: "🎖️", price: 400, currency: "gold", rarity: "uncommon" },
  { id: "stretch", name: "Big Stretch", icon: "🙆", price: 400, currency: "gold", rarity: "uncommon" },
  { id: "sway", name: "Slow Sway", icon: "🎵", price: 450, currency: "gold", rarity: "uncommon" },
  { id: "gotcha", name: "Gotcha!", icon: "😂", price: 550, currency: "gold", rarity: "rare" },
  { id: "chicken", name: "Chicken Dance", icon: "🐔", price: 600, currency: "gold", rarity: "rare" },
  { id: "raiseroof", name: "Raise the Roof", icon: "🏠", price: 650, currency: "gold", rarity: "rare" },
  { id: "armwave", name: "Arm Wave", icon: "🌊", price: 700, currency: "gold", rarity: "rare" },
  { id: "swim", name: "Land Swim", icon: "🏊", price: 750, currency: "gold", rarity: "rare" },
  { id: "hula", name: "Hula", icon: "🌺", price: 55, currency: "gems", rarity: "epic" },
  { id: "headbang", name: "Headbanger", icon: "🤘", price: 60, currency: "gems", rarity: "epic" },
  { id: "airguitar", name: "Air Guitar", icon: "🎸", price: 65, currency: "gems", rarity: "epic" },
  { id: "drums", name: "Air Drums", icon: "🥁", price: 70, currency: "gems", rarity: "epic" },
  { id: "boogie", name: "Boogie", icon: "🕺", price: 85, currency: "gems", rarity: "legendary" },
  { id: "zombie", name: "Zombie Shuffle", icon: "🧟", price: 45, currency: "gems", rarity: "epic" },
];
export const emoteItemId = (id: string) => `emote-${id}`;
export const emoteByItem = (itemId: string) => EMOTES.find((e) => emoteItemId(e.id) === itemId);
/** How many emotes (and stickers) can be on the emote wheel at once. */
export const EMOTE_SLOTS = 5;
export const STICKER_SLOTS = 3;

/**
 * Stickers: thrown up into the air from the emote wheel, like 1v1.LOL's. `text` stickers are a word on a
 * badge, the rest a big icon. Sold in the Item Shop (save id `sticker-<id>`).
 */
export type Sticker = { id: string; name: string; icon: string; text?: string; color: string; price: number; currency: Currency; rarity: Rarity };
export const STICKERS: Sticker[] = [
  { id: "gg", name: "GG", icon: "GG", text: "GG", color: "#2f8cff", price: 150, currency: "gold", rarity: "common" },
  { id: "thumbs", name: "Nice One", icon: "👍", color: "#3fbf6a", price: 150, currency: "gold", rarity: "common" },
  { id: "lol", name: "LOL", icon: "😂", color: "#ffb02e", price: 250, currency: "gold", rarity: "uncommon" },
  { id: "heart", name: "Love It", icon: "❤️", color: "#ff4f7b", price: 250, currency: "gold", rarity: "uncommon" },
  { id: "fire", name: "On Fire", icon: "🔥", color: "#ff6a1a", price: 400, currency: "gold", rarity: "rare" },
  { id: "skull", name: "Dead", icon: "💀", color: "#6e7a8c", price: 400, currency: "gold", rarity: "rare" },
  { id: "clown", name: "Clown", icon: "🤡", color: "#c04bff", price: 40, currency: "gems", rarity: "epic" },
  { id: "crown", name: "King", icon: "👑", color: "#f6b400", price: 60, currency: "gems", rarity: "legendary" },
];
export const stickerItemId = (id: string) => `sticker-${id}`;
export const stickerByItem = (itemId: string) => STICKERS.find((s) => stickerItemId(s.id) === itemId);

/** Shop items added in the latest update: they wear a NEW badge in the Item Shop until you own them. */
export const NEW_ITEMS = new Set<string>([
  ...["bow", "dab", "hype", "chill", "boxing", "karate", "shuffle", "playdead"].map(emoteItemId),
  ...["flex", "shrug", "facepalm", "thinking", "cheer", "tpose", "march", "stretch", "sway", "gotcha", "chicken", "raiseroof", "armwave", "swim", "hula", "headbang", "airguitar", "drums", "boogie", "zombie"].map(emoteItemId),
  ...STICKERS.map((s) => stickerItemId(s.id)),
  ...["weekend", "ed", "sunny", "clover", "harvest", "closer", "riot", "spike", "mohawk", "ghoul", "nova", "shambler", "bones", "hex"],
  ...["sky-pilot", "lemon-drop", "grape-soda", "peachy", "seafoam", "cocoa", "brick-road", "cloud-nine", "traffic-cone", "racer-x", "desert-camo", "urban-camo", "night-camo", "blueberry", "watermelon", "honeycomb", "coral-reef", "hot-rod", "ice-cream", "tiger-stripe", "zebra", "candy-corn", "spider-silk", "graveyard", "static-shock", "banana-split", "ocean-blue", "emerald", "ruby-rush", "toxic-waste", "inferno", "aurora", "cyber-grid", "midnight-bat", "blizzard", "thunder-god", "pixel-party", "shadow-ops", "supernova", "dragon-scale", "phoenix", "cosmic-ray", "golden-hour", "diamond-dust", "haunted-kite"],
  ...["dandelion", "mint-drift", "bubblegum", "tangerine", "checkpoint", "canopy-camo", "arctic-camo", "thunderhead", "lime-zap", "rainbow-roll", "cherry-pop", "dune-runner", "cobweb", "pumpkin-sail", "phantom", "magma-wing", "neon-nights", "frostbite", "jungle-jet", "storm-chaser", "galaxy", "solar-flare", "royal-crest", "void-reaper"],
]);

export type Hat = "cap" | "cowboy" | "beanie" | "bunny" | "helmet" | "hood" | "none";

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
/** Card colours per rarity (Fortnite-style: grey, green, blue, purple, orange). */
export const RARITY: Record<Rarity, { label: string; from: string; to: string; edge: string }> = {
  common: { label: "Common", from: "#8a97a8", to: "#4f5b6b", edge: "#c3ccd8" },
  uncommon: { label: "Uncommon", from: "#5fc23a", to: "#1f7a26", edge: "#a6ee7a" },
  rare: { label: "Rare", from: "#3ab4ff", to: "#1450b8", edge: "#8fd8ff" },
  epic: { label: "Epic", from: "#c45cff", to: "#5a1fa8", edge: "#e2a8ff" },
  legendary: { label: "Legendary", from: "#ffa93a", to: "#b8461a", edge: "#ffd88f" },
};

/** "pass" items are battle pass rewards and can't be bought. */
export type Currency = "gold" | "gems" | "free" | "pass";

export type Skin = {
  id: string;
  name: string;
  blurb: string;
  price: number;
  currency: Currency;
  rarity?: Rarity;
  cap: string;
  shirt: string;
  stripe: string;
  pants: string;
  skinTone: string;
  hair: string;
  hat: Hat;
  accent: string;
  ownedDefault?: boolean;
  /** An outfit with its own 3D model (player/models.ts); the colours above are only used while it loads. */
  model?: string;
  /** Shown in the shop's Halloween section. */
  spooky?: boolean;
};

/** Quick fallback colours for model outfits (worn by the worker rig for the moment the model is loading). */
function modelSkin(id: string, name: string, blurb: string, rarity: Rarity, price: number, currency: Currency, shirt: string, pants: string, accent: string, spooky = false): Skin {
  return { id, name, blurb, price, currency, rarity, cap: accent, shirt, stripe: accent, pants, skinTone: "#e0aa84", hair: "#2a1c14", hat: "none", accent, model: id, spooky };
}

export const SKINS: Skin[] = [
  {
    id: "chainline",
    name: "Chainline",
    blurb: "Street cap, red band, no excuses.",
    price: 0,
    currency: "free",
    cap: "#f0c84a",
    shirt: "#f4f6f8",
    stripe: "#d24b4b",
    pants: "#2c3138",
    skinTone: "#f0c2a0",
    hair: "#6a3b2a",
    hat: "cap",
    accent: "#f0c84a",
    ownedDefault: true,
  },
  {
    id: "mesa",
    name: "Mesa Fox",
    blurb: "Dust trail hat and sunset vest.",
    price: 1800,
    currency: "gold",
    cap: "#c47a3a",
    shirt: "#f2d2a2",
    stripe: "#8a3e22",
    pants: "#5a3a28",
    skinTone: "#e0aa84",
    hair: "#3a2418",
    hat: "cowboy",
    accent: "#e07a32",
    rarity: "uncommon",
  },
  {
    id: "static",
    name: "Violet Static",
    blurb: "Night circuit hoodie.",
    price: 2200,
    currency: "gold",
    cap: "#2a2148",
    shirt: "#221c38",
    stripe: "#b06cff",
    pants: "#141222",
    skinTone: "#d9b39a",
    hair: "#1a1028",
    hat: "hood",
    accent: "#b06cff",
    rarity: "rare",
  },
  {
    id: "hare",
    name: "Neon Hare",
    blurb: "Ears up. Edits faster.",
    price: 90,
    currency: "gems",
    cap: "#ff4f93",
    shirt: "#fff4f8",
    stripe: "#ff4f93",
    pants: "#3a3550",
    skinTone: "#f3c7b0",
    hair: "#ff7ab3",
    hat: "bunny",
    accent: "#ff4f93",
    rarity: "epic",
  },
  {
    id: "warden",
    name: "Marsh Warden",
    blurb: "Green kit for late circles.",
    price: 1600,
    currency: "gold",
    cap: "#2f6b45",
    shirt: "#3e8f5a",
    stripe: "#d6e38a",
    pants: "#243628",
    skinTone: "#c98862",
    hair: "#2a1c14",
    hat: "helmet",
    accent: "#7dce6a",
    rarity: "uncommon",
  },
  {
    id: "honey",
    name: "Honey Scout",
    blurb: "Amber jacket, bright boots.",
    price: 1400,
    currency: "gold",
    cap: "#f2b423",
    shirt: "#f6e27a",
    stripe: "#ef8b2a",
    pants: "#3d3428",
    skinTone: "#efc09a",
    hair: "#5c3318",
    hat: "cap",
    accent: "#f2b423",
    rarity: "rare",
  },
  {
    id: "glacier",
    name: "Glacier Line",
    blurb: "Cold metal, clean aim.",
    price: 70,
    currency: "gems",
    cap: "#d7e7f5",
    shirt: "#eef6ff",
    stripe: "#3aa0d8",
    pants: "#223044",
    skinTone: "#f4d2bc",
    hair: "#8aa4b8",
    hat: "beanie",
    accent: "#7ec8f0",
    rarity: "epic",
  },
  {
    id: "goldstandard",
    name: "High Ground",
    blurb: "Champion gold. Earned, or bought.",
    price: 160,
    currency: "gems",
    cap: "#f0b429",
    shirt: "#1c2430",
    stripe: "#f0b429",
    pants: "#14181f",
    skinTone: "#e8b894",
    hair: "#1a120c",
    hat: "helmet",
    accent: "#f0b429",
    rarity: "legendary",
  },
  {
    id: "tidecaller",
    name: "Tidecaller",
    blurb: "Rides the first wave off the drop ship.",
    price: 0,
    currency: "pass",
    cap: "#1d8fb0",
    shirt: "#e8fbff",
    stripe: "#22b8c8",
    pants: "#173a4a",
    skinTone: "#c98862",
    hair: "#0f2630",
    hat: "beanie",
    accent: "#22b8c8",
    rarity: "epic",
  },
  {
    id: "ranger",
    name: "Driftwood Ranger",
    blurb: "Season 1's last reward. Wears the island.",
    price: 0,
    currency: "pass",
    cap: "#7a4a24",
    shirt: "#2f3a24",
    stripe: "#f0b429",
    pants: "#3a2a1a",
    skinTone: "#e0aa84",
    hair: "#24160c",
    hat: "cowboy",
    accent: "#f0b429",
    rarity: "legendary",
  },
  // ----- full 3D outfits -----
  modelSkin("weekend", "Weekender", "Day off. Still dropping in.", "common", 700, "gold", "#f4f6f8", "#3a5a8a", "#c0392b"),
  modelSkin("ed", "Everyday Ed", "Grey tee, cargo shorts, zero fear.", "common", 600, "gold", "#5c6b73", "#222222", "#8a6a4a"),
  modelSkin("sunny", "Sunny", "Bright top, bright mood.", "uncommon", 1100, "gold", "#f2f2f2", "#b8641e", "#e8a33a"),
  modelSkin("clover", "Clover", "Green dress, lucky shots.", "uncommon", 1200, "gold", "#3fa34d", "#e0aa84", "#3fa34d"),
  modelSkin("harvest", "Harvest Hank", "Overalls and a pumpkin patch to defend.", "uncommon", 1300, "gold", "#c8a46a", "#3e5a88", "#e07a32", true),
  modelSkin("closer", "Deal Closer", "Suit, tie, final circle.", "rare", 1700, "gold", "#1c2028", "#1c2028", "#c0392b"),
  modelSkin("riot", "Riot Rae", "Ripped jeans and high tops.", "rare", 1800, "gold", "#3a3f4a", "#141826", "#e04848"),
  modelSkin("spike", "Spike", "The mohawk is load-bearing.", "rare", 1900, "gold", "#111111", "#25384a", "#d63031"),
  modelSkin("mohawk", "Pink Static", "Pink hair, black boots, loud plays.", "rare", 2000, "gold", "#2b2b2b", "#2b2b2b", "#ff5ea8"),
  modelSkin("ghoul", "Swamp Ghoul", "Crawled out of the marsh for the circle.", "rare", 1600, "gold", "#3f8f2a", "#8a5a2a", "#7dce6a", true),
  modelSkin("nova", "Nova Ranger", "Deep-space patrol armour.", "epic", 80, "gems", "#2a3e5a", "#1e2a3a", "#3ab4ff"),
  modelSkin("shambler", "Shambler", "Still on the clock. Still hungry.", "epic", 75, "gems", "#d8d4cc", "#5a3a28", "#c0392b", true),
  modelSkin("bones", "Bone Chiller", "Rattles when it edits.", "epic", 90, "gems", "#111111", "#111111", "#f4f4f4", true),
  modelSkin("hex", "Hex", "Pointy hat, sharper aim.", "legendary", 150, "gems", "#5a2a8a", "#3a1a5a", "#b06cff", true),
  // battle pass outfits
  modelSkin("cadet", "Star Cadet", "Landed from orbit. Free pass reward.", "epic", 0, "pass", "#e8eef5", "#9aa5b4", "#3ab4ff"),
  modelSkin("crown", "Crown Royale", "Season 1's ruler. Premium pass reward.", "legendary", 0, "pass", "#2a4fa8", "#3a2a1a", "#f0b429"),
];
/** Outfits the bots wear (the Halloween ones show off the event). */
export const BOT_SKINS = ["mesa", "shambler", "static", "bones", "hare", "ghoul", "warden", "hex", "honey", "glacier", "harvest", "goldstandard", "chainline"];

export type GliderStyle = "delta" | "parafoil" | "umbrella" | "wing";
export type GliderPattern = "stripe" | "chevron" | "dots" | "split" | "stars" | "flame" | "waves" | "check" | "zigzag" | "camo" | "web" | "bolt";

export type Gear = {
  id: string;
  name: string;
  kind: "pickaxe" | "backpack" | "glider";
  price: number;
  currency: Currency;
  primary: string;
  secondary: string;
  ownedDefault?: boolean;
  rarity?: Rarity;
  /** Model to build: pickaxes reuse a head design (stock, ember, bloom, icepick); gliders pick a frame. */
  style?: string;
  accent?: string;
  pattern?: GliderPattern;
};

export const GEAR: Gear[] = [
  { id: "stock", name: "Stock Pick", kind: "pickaxe", price: 0, currency: "free", primary: "#8d97a5", secondary: "#5c6570", ownedDefault: true },
  { id: "ember", name: "Ember Bit", kind: "pickaxe", price: 900, currency: "gold", primary: "#ff7a32", secondary: "#6a2a16", rarity: "rare" },
  { id: "bloom", name: "Twin Bloom", kind: "pickaxe", price: 50, currency: "gems", primary: "#ff5ea8", secondary: "#ffe27a", rarity: "epic" },
  { id: "icepick", name: "Clearcut", kind: "pickaxe", price: 1200, currency: "gold", primary: "#b9e7ff", secondary: "#3a6d88", rarity: "rare" },
  { id: "none-pack", name: "No Pack", kind: "backpack", price: 0, currency: "free", primary: "#000000", secondary: "#000000", ownedDefault: true },
  // gliders
  { id: "glider", name: "Glider", kind: "glider", price: 0, currency: "free", primary: "#f28c38", secondary: "#ffffff", accent: "#2a3340", style: "delta", pattern: "stripe", ownedDefault: true },
  { id: "skyline", name: "Skyline", kind: "glider", price: 800, currency: "gold", primary: "#2f7fe0", secondary: "#f4f7fb", accent: "#1b2a44", style: "delta", pattern: "chevron", rarity: "uncommon" },
  { id: "sunset-sail", name: "Sunset Sail", kind: "glider", price: 1100, currency: "gold", primary: "#ff6a3d", secondary: "#ffd23f", accent: "#7a2a5a", style: "parafoil", pattern: "waves", rarity: "rare" },
  { id: "polka", name: "Polka Pop", kind: "glider", price: 45, currency: "gems", primary: "#ff4f93", secondary: "#fff4f8", accent: "#3a3550", style: "umbrella", pattern: "dots", rarity: "rare" },
  { id: "nightwing", name: "Nightwing", kind: "glider", price: 90, currency: "gems", primary: "#1c1a33", secondary: "#9a6cff", accent: "#e7dcff", style: "delta", pattern: "stars", rarity: "epic" },
  // more gliders
  { id: "sky-pilot", name: "Sky Pilot", kind: "glider", price: 400, currency: "gold", primary: "#4aa8ff", secondary: "#ffffff", accent: "#16324f", style: "delta", pattern: "chevron", rarity: "common" },
  { id: "lemon-drop", name: "Lemon Drop", kind: "glider", price: 400, currency: "gold", primary: "#fff04a", secondary: "#ffffff", accent: "#8a7a10", style: "umbrella", pattern: "stripe", rarity: "common" },
  { id: "grape-soda", name: "Grape Soda", kind: "glider", price: 500, currency: "gold", primary: "#7a3ad8", secondary: "#e9dcff", accent: "#2a1050", style: "parafoil", pattern: "waves", rarity: "common" },
  { id: "peachy", name: "Peachy", kind: "glider", price: 450, currency: "gold", primary: "#ffb38a", secondary: "#fff3ea", accent: "#7a3a22", style: "umbrella", pattern: "dots", rarity: "common" },
  { id: "seafoam", name: "Seafoam", kind: "glider", price: 450, currency: "gold", primary: "#5fe0c8", secondary: "#e8fffb", accent: "#1a5a50", style: "parafoil", pattern: "stripe", rarity: "common" },
  { id: "cocoa", name: "Cocoa", kind: "glider", price: 450, currency: "gold", primary: "#7a4a2a", secondary: "#e8c8a0", accent: "#2a160a", style: "delta", pattern: "check", rarity: "common" },
  { id: "brick-road", name: "Brick Road", kind: "glider", price: 400, currency: "gold", primary: "#c8452a", secondary: "#f5d0a8", accent: "#5a1a0a", style: "delta", pattern: "split", rarity: "common" },
  { id: "cloud-nine", name: "Cloud Nine", kind: "glider", price: 600, currency: "gold", primary: "#e8f4ff", secondary: "#ffffff", accent: "#7aa8d8", style: "umbrella", pattern: "stars", rarity: "common" },
  { id: "traffic-cone", name: "Traffic Cone", kind: "glider", price: 650, currency: "gold", primary: "#ff6a1a", secondary: "#ffffff", accent: "#1c1c1c", style: "delta", pattern: "stripe", rarity: "uncommon" },
  { id: "racer-x", name: "Racer X", kind: "glider", price: 850, currency: "gold", primary: "#e01f2a", secondary: "#ffffff", accent: "#101010", style: "wing", pattern: "check", rarity: "uncommon" },
  { id: "desert-camo", name: "Desert Camo", kind: "glider", price: 800, currency: "gold", primary: "#c8a870", secondary: "#a08050", accent: "#6b5030", style: "parafoil", pattern: "camo", rarity: "uncommon" },
  { id: "urban-camo", name: "Urban Camo", kind: "glider", price: 650, currency: "gold", primary: "#8a8f98", secondary: "#c8ccd2", accent: "#3a3f48", style: "delta", pattern: "camo", rarity: "uncommon" },
  { id: "night-camo", name: "Night Camo", kind: "glider", price: 650, currency: "gold", primary: "#1f2a3a", secondary: "#3a4a5f", accent: "#0a0f18", style: "wing", pattern: "camo", rarity: "uncommon" },
  { id: "blueberry", name: "Blueberry", kind: "glider", price: 650, currency: "gold", primary: "#2a4ad8", secondary: "#a8c0ff", accent: "#0a1450", style: "umbrella", pattern: "dots", rarity: "uncommon" },
  { id: "watermelon", name: "Watermelon", kind: "glider", price: 700, currency: "gold", primary: "#ff4a6a", secondary: "#4ac85a", accent: "#1a5a22", style: "parafoil", pattern: "split", rarity: "uncommon" },
  { id: "honeycomb", name: "Honeycomb", kind: "glider", price: 700, currency: "gold", primary: "#ffb81f", secondary: "#ffe48a", accent: "#6b4a08", style: "delta", pattern: "zigzag", rarity: "uncommon" },
  { id: "coral-reef", name: "Coral Reef", kind: "glider", price: 850, currency: "gold", primary: "#ff7f6a", secondary: "#ffd8c8", accent: "#1d6f86", style: "parafoil", pattern: "waves", rarity: "uncommon" },
  { id: "hot-rod", name: "Hot Rod", kind: "glider", price: 40, currency: "gems", primary: "#ff3d1f", secondary: "#ffd23f", accent: "#1c1c1c", style: "delta", pattern: "flame", rarity: "rare" },
  { id: "ice-cream", name: "Ice Cream", kind: "glider", price: 50, currency: "gems", primary: "#ffd6ec", secondary: "#c8f0ff", accent: "#ff8fc8", style: "umbrella", pattern: "waves", rarity: "rare" },
  { id: "tiger-stripe", name: "Tiger Stripe", kind: "glider", price: 1300, currency: "gold", primary: "#ff8a1e", secondary: "#1c1c1c", accent: "#fff1d6", style: "wing", pattern: "zigzag", rarity: "rare" },
  { id: "zebra", name: "Zebra", kind: "glider", price: 900, currency: "gold", primary: "#f5f5f5", secondary: "#1c1c1c", accent: "#7a7a7a", style: "delta", pattern: "zigzag", rarity: "rare" },
  { id: "candy-corn", name: "Candy Corn", kind: "glider", price: 40, currency: "gems", primary: "#ffd23f", secondary: "#ff7a1a", accent: "#ffffff", style: "parafoil", pattern: "stripe", rarity: "rare" },
  { id: "spider-silk", name: "Spider Silk", kind: "glider", price: 45, currency: "gems", primary: "#3a1a4a", secondary: "#d8c8e8", accent: "#9a4aff", style: "delta", pattern: "web", rarity: "rare" },
  { id: "graveyard", name: "Graveyard", kind: "glider", price: 1000, currency: "gold", primary: "#2a3a2a", secondary: "#c8d8c8", accent: "#6b7a6b", style: "umbrella", pattern: "web", rarity: "rare" },
  { id: "static-shock", name: "Static Shock", kind: "glider", price: 45, currency: "gems", primary: "#1c2430", secondary: "#3cf2ff", accent: "#ffffff", style: "wing", pattern: "bolt", rarity: "rare" },
  { id: "banana-split", name: "Banana Split", kind: "glider", price: 1200, currency: "gold", primary: "#ffe14a", secondary: "#7a4a2a", accent: "#ff8fc8", style: "umbrella", pattern: "split", rarity: "rare" },
  { id: "ocean-blue", name: "Ocean Blue", kind: "glider", price: 1100, currency: "gold", primary: "#0f5fa8", secondary: "#bfe9ff", accent: "#0b1f3a", style: "parafoil", pattern: "waves", rarity: "rare" },
  { id: "emerald", name: "Emerald", kind: "glider", price: 35, currency: "gems", primary: "#1fa85a", secondary: "#a8ffc8", accent: "#0a3a1c", style: "wing", pattern: "chevron", rarity: "rare" },
  { id: "ruby-rush", name: "Ruby Rush", kind: "glider", price: 35, currency: "gems", primary: "#c81f3c", secondary: "#ffb8c8", accent: "#3a0a14", style: "delta", pattern: "chevron", rarity: "rare" },
  { id: "toxic-waste", name: "Toxic Waste", kind: "glider", price: 70, currency: "gems", primary: "#3a3f22", secondary: "#a8ff3e", accent: "#1a1d0a", style: "parafoil", pattern: "bolt", rarity: "epic" },
  { id: "inferno", name: "Inferno", kind: "glider", price: 55, currency: "gems", primary: "#1c0a05", secondary: "#ff3d1f", accent: "#ffb21f", style: "delta", pattern: "flame", rarity: "epic" },
  { id: "aurora", name: "Aurora", kind: "glider", price: 75, currency: "gems", primary: "#0a2a3a", secondary: "#3cffb8", accent: "#b88aff", style: "wing", pattern: "waves", rarity: "epic" },
  { id: "cyber-grid", name: "Cyber Grid", kind: "glider", price: 65, currency: "gems", primary: "#0a0a1c", secondary: "#3cf2ff", accent: "#ff3cf2", style: "delta", pattern: "check", rarity: "epic" },
  { id: "midnight-bat", name: "Midnight Bat", kind: "glider", price: 85, currency: "gems", primary: "#0f0a1a", secondary: "#5a3a8a", accent: "#ff7a1a", style: "wing", pattern: "web", rarity: "epic" },
  { id: "blizzard", name: "Blizzard", kind: "glider", price: 80, currency: "gems", primary: "#e8f6ff", secondary: "#7ac8ff", accent: "#ffffff", style: "parafoil", pattern: "stars", rarity: "epic" },
  { id: "thunder-god", name: "Thunder God", kind: "glider", price: 75, currency: "gems", primary: "#1a1a3a", secondary: "#ffe14a", accent: "#8aa8ff", style: "wing", pattern: "bolt", rarity: "epic" },
  { id: "pixel-party", name: "Pixel Party", kind: "glider", price: 85, currency: "gems", primary: "#ff4f93", secondary: "#3ab4ff", accent: "#ffd23f", style: "umbrella", pattern: "check", rarity: "epic" },
  { id: "shadow-ops", name: "Shadow Ops", kind: "glider", price: 65, currency: "gems", primary: "#1c1c1c", secondary: "#3a3a3a", accent: "#5fc23a", style: "wing", pattern: "camo", rarity: "epic" },
  { id: "supernova", name: "Supernova", kind: "glider", price: 140, currency: "gems", primary: "#1a0a2a", secondary: "#ff8a1e", accent: "#fff3b0", style: "delta", pattern: "stars", rarity: "legendary" },
  { id: "dragon-scale", name: "Dragon Scale", kind: "glider", price: 110, currency: "gems", primary: "#0a3a1a", secondary: "#3ab84a", accent: "#ffd23f", style: "wing", pattern: "zigzag", rarity: "legendary" },
  { id: "phoenix", name: "Phoenix", kind: "glider", price: 150, currency: "gems", primary: "#ff4a1f", secondary: "#ffd23f", accent: "#7a0a0a", style: "wing", pattern: "flame", rarity: "legendary" },
  { id: "cosmic-ray", name: "Cosmic Ray", kind: "glider", price: 100, currency: "gems", primary: "#05051a", secondary: "#7a3aff", accent: "#3cf2ff", style: "wing", pattern: "bolt", rarity: "legendary" },
  { id: "golden-hour", name: "Golden Hour", kind: "glider", price: 100, currency: "gems", primary: "#f0b429", secondary: "#fff3c8", accent: "#7a4a08", style: "parafoil", pattern: "stars", rarity: "legendary" },
  { id: "diamond-dust", name: "Diamond Dust", kind: "glider", price: 150, currency: "gems", primary: "#c8f4ff", secondary: "#ffffff", accent: "#3a8ad8", style: "delta", pattern: "stars", rarity: "legendary" },
  { id: "haunted-kite", name: "Haunted Kite", kind: "glider", price: 110, currency: "gems", primary: "#1a1a2a", secondary: "#7affb8", accent: "#3a2a4a", style: "umbrella", pattern: "web", rarity: "legendary" },
  { id: "dandelion", name: "Dandelion", kind: "glider", price: 500, currency: "gold", primary: "#ffd84a", secondary: "#ffffff", accent: "#6b4a12", style: "umbrella", pattern: "dots", rarity: "common" },
  { id: "mint-drift", name: "Mint Drift", kind: "glider", price: 550, currency: "gold", primary: "#7fe0b8", secondary: "#f3fff9", accent: "#1f6650", style: "delta", pattern: "stripe", rarity: "common" },
  { id: "bubblegum", name: "Bubblegum", kind: "glider", price: 600, currency: "gold", primary: "#ff8fc8", secondary: "#ffe3f2", accent: "#7a2a5a", style: "parafoil", pattern: "dots", rarity: "common" },
  { id: "tangerine", name: "Tangerine Twist", kind: "glider", price: 650, currency: "gold", primary: "#ff8a1e", secondary: "#fff1d6", accent: "#5a2a08", style: "delta", pattern: "zigzag", rarity: "uncommon" },
  { id: "checkpoint", name: "Checkpoint", kind: "glider", price: 700, currency: "gold", primary: "#1c1c1c", secondary: "#f5f5f5", accent: "#e63b3b", style: "delta", pattern: "check", rarity: "uncommon" },
  { id: "canopy-camo", name: "Canopy Camo", kind: "glider", price: 750, currency: "gold", primary: "#5a6b3a", secondary: "#8b8f55", accent: "#2f3a22", style: "parafoil", pattern: "camo", rarity: "uncommon" },
  { id: "arctic-camo", name: "Arctic Camo", kind: "glider", price: 850, currency: "gold", primary: "#e8eef3", secondary: "#b8c6d1", accent: "#6f8290", style: "wing", pattern: "camo", rarity: "uncommon" },
  { id: "thunderhead", name: "Thunderhead", kind: "glider", price: 950, currency: "gold", primary: "#2c3e66", secondary: "#ffe14a", accent: "#11192c", style: "delta", pattern: "bolt", rarity: "rare" },
  { id: "lime-zap", name: "Lime Zap", kind: "glider", price: 1000, currency: "gold", primary: "#3a3f48", secondary: "#a8ff3e", accent: "#1a1d22", style: "umbrella", pattern: "bolt", rarity: "rare" },
  { id: "rainbow-roll", name: "Rainbow Roll", kind: "glider", price: 1200, currency: "gold", primary: "#ff4f4f", secondary: "#ffd23f", accent: "#3ab4ff", style: "parafoil", pattern: "split", rarity: "rare" },
  { id: "cherry-pop", name: "Cherry Pop", kind: "glider", price: 1250, currency: "gold", primary: "#d81f3c", secondary: "#ffd6de", accent: "#3a0d16", style: "umbrella", pattern: "check", rarity: "rare" },
  { id: "dune-runner", name: "Dune Runner", kind: "glider", price: 1300, currency: "gold", primary: "#d8a35c", secondary: "#f5e3c0", accent: "#6b4320", style: "wing", pattern: "waves", rarity: "rare" },
  { id: "cobweb", name: "Cobweb", kind: "glider", price: 40, currency: "gems", primary: "#2a2433", secondary: "#e8e2f0", accent: "#ff7a1a", style: "umbrella", pattern: "web", rarity: "rare" },
  { id: "pumpkin-sail", name: "Pumpkin Sail", kind: "glider", price: 45, currency: "gems", primary: "#ff7a1a", secondary: "#2a1a0a", accent: "#ffd23f", style: "parafoil", pattern: "zigzag", rarity: "rare" },
  { id: "phantom", name: "Phantom", kind: "glider", price: 60, currency: "gems", primary: "#f2f4ff", secondary: "#9aa6c8", accent: "#2b2f45", style: "delta", pattern: "web", rarity: "epic" },
  { id: "magma-wing", name: "Magma Wing", kind: "glider", price: 70, currency: "gems", primary: "#2a0d08", secondary: "#ff5a1f", accent: "#ffc23a", style: "wing", pattern: "flame", rarity: "epic" },
  { id: "neon-nights", name: "Neon Nights", kind: "glider", price: 70, currency: "gems", primary: "#120a2a", secondary: "#ff3cf2", accent: "#3cf2ff", style: "delta", pattern: "zigzag", rarity: "epic" },
  { id: "frostbite", name: "Frostbite", kind: "glider", price: 75, currency: "gems", primary: "#bfe9ff", secondary: "#ffffff", accent: "#2a6d9a", style: "wing", pattern: "stars", rarity: "epic" },
  { id: "jungle-jet", name: "Jungle Jet", kind: "glider", price: 65, currency: "gems", primary: "#1f5a2a", secondary: "#5fc23a", accent: "#0f2a14", style: "wing", pattern: "camo", rarity: "epic" },
  { id: "storm-chaser", name: "Storm Chaser", kind: "glider", price: 80, currency: "gems", primary: "#3b2a66", secondary: "#ffe14a", accent: "#bfa8ff", style: "parafoil", pattern: "bolt", rarity: "epic" },
  { id: "galaxy", name: "Galaxy Drift", kind: "glider", price: 110, currency: "gems", primary: "#0b0820", secondary: "#5a2aa8", accent: "#ffffff", style: "wing", pattern: "stars", rarity: "legendary" },
  { id: "solar-flare", name: "Solar Flare", kind: "glider", price: 120, currency: "gems", primary: "#ffb21f", secondary: "#ff3d1f", accent: "#fff3b0", style: "delta", pattern: "flame", rarity: "legendary" },
  { id: "royal-crest", name: "Royal Crest", kind: "glider", price: 120, currency: "gems", primary: "#4a1a7a", secondary: "#ffd23f", accent: "#fff6d6", style: "wing", pattern: "chevron", rarity: "legendary" },
  { id: "void-reaper", name: "Void Reaper", kind: "glider", price: 130, currency: "gems", primary: "#0a0a0f", secondary: "#7a1aff", accent: "#d8c2ff", style: "wing", pattern: "web", rarity: "legendary" },
  // battle pass rewards
  { id: "brolly", name: "Summit Brolly", kind: "glider", price: 0, currency: "pass", primary: "#e63b3b", secondary: "#ffffff", accent: "#2b2b2b", style: "umbrella", pattern: "split", rarity: "rare" },
  { id: "coral", name: "Coral Cutter", kind: "pickaxe", price: 0, currency: "pass", primary: "#ff7f6a", secondary: "#1d6f86", style: "bloom", rarity: "rare" },
  { id: "seabreeze", name: "Seabreeze", kind: "glider", price: 0, currency: "pass", primary: "#22b8c8", secondary: "#f6fbff", accent: "#0f4f6a", style: "parafoil", pattern: "stripe", rarity: "rare" },
  { id: "wavebreaker", name: "Wavebreaker", kind: "glider", price: 0, currency: "pass", primary: "#0f5fa8", secondary: "#7fe3ff", accent: "#0b1f3a", style: "delta", pattern: "waves", rarity: "epic" },
  { id: "sunsplitter", name: "Sunsplitter", kind: "pickaxe", price: 0, currency: "pass", primary: "#ffc93a", secondary: "#7a2a12", style: "ember", rarity: "epic" },
  { id: "goldwing", name: "Goldwing", kind: "glider", price: 0, currency: "pass", primary: "#f0b429", secondary: "#1c2430", accent: "#ffe9a8", style: "wing", pattern: "flame", rarity: "legendary" },
];

/* ---------- battle pass ---------- */
export const PASS_SEASON = "Season 1 · Driftwood";
export const PASS_XP_PER_TIER = 200;
export type PassReward = { gold?: number; gems?: number; item?: string; premium?: boolean };
/** What the Premium Pass costs (gold); buying it unlocks the premium tiers, which pay that 1,000 gold back in all. */
export const PASS_PREMIUM_GOLD = 1000;
/**
 * One reward per tier, free and premium tiers taking turns. Tiers unlock from total XP; rewards are claimed in
 * the Battle Pass screen (premium ones once the Premium Pass is unlocked). Currency is kept small on purpose.
 */
export const PASS_TIERS: PassReward[] = [
  { gold: 25 },
  { item: "brolly" },
  { item: "seabreeze", premium: true },
  { gold: 30 },
  { gold: 250, premium: true },
  { gems: 5 },
  { item: "tidecaller", premium: true },
  { gold: 40 },
  { item: "wavebreaker", premium: true },
  { item: "coral" },
  { gold: 250, premium: true },
  { gold: 50 },
  { item: "sunsplitter", premium: true },
  { gems: 5 },
  { gold: 500, premium: true },
  { item: "cadet" },
  { item: "goldwing", premium: true },
  { gold: 75 },
  { item: "crown", premium: true },
  { item: "ranger", premium: true },
];
export function passTier(xp: number) {
  return Math.min(PASS_TIERS.length, Math.floor(Math.max(0, xp) / PASS_XP_PER_TIER) + 1);
}
/** Progress (0..1) toward the next tier. */
export function passProgress(xp: number) {
  if (passTier(xp) >= PASS_TIERS.length) return 1;
  return (Math.max(0, xp) % PASS_XP_PER_TIER) / PASS_XP_PER_TIER;
}

export type ModeId = "royale" | "duel" | "boxfight" | "freebuild";

export type MapKind = "island" | "duel";

export type ModeDef = {
  id: ModeId;
  name: string;
  kicker: string;
  detail: string;
  players: number;
  map: MapKind;
  storm: boolean;
  stormDelay: number;
  stormRadius: number;
  mats: number;
  /** Wood at the start (and each round) when it differs from `mats` (Box Fight: 500 wood, 300 brick and metal). */
  woodMats?: number;
  infiniteMats: boolean;
  shield: number;
  teams: boolean;
  respawn: boolean;
  scoreLimit: number;
  passive: boolean;
  aim: boolean;
  accent: string;
};

export const MODES: ModeDef[] = [
  {
    id: "royale",
    name: "Driftwood Royale",
    kicker: "Battle Royale",
    detail: "16 players · solo or duos · real players + bots",
    players: 16,
    map: "island",
    storm: true,
    stormDelay: 50,
    stormRadius: 240,
    mats: 0,
    infiniteMats: false,
    shield: 0,
    teams: false,
    respawn: false,
    scoreLimit: 0,
    passive: false,
    aim: false,
    accent: "#2fb8a0",
  },
  {
    id: "duel",
    name: "1v1 Build Fights",
    kicker: "1v1",
    detail: "Real players · first to 5 · full mats · builds reset",
    players: 2,
    map: "duel",
    storm: false,
    stormDelay: 0,
    stormRadius: 0,
    mats: 999,
    infiniteMats: false,
    shield: 100,
    teams: false,
    respawn: false,
    scoreLimit: 5,
    passive: false,
    aim: false,
    accent: "#7c5cff",
  },
  {
    // 1v1 Box Fight: a small arena with solid walls round it, empty, limited mats
    id: "boxfight",
    name: "1v1 Box Fight",
    kicker: "Box Fight",
    detail: "First to 5 · Frostbite Lodge winter arena · 500 wood, 300 brick and 300 metal a round",
    players: 2,
    map: "duel",
    storm: false,
    stormDelay: 0,
    stormRadius: 0,
    mats: 300,
    woodMats: 500,
    infiniteMats: false,
    shield: 100,
    teams: false,
    respawn: false,
    scoreLimit: 5,
    passive: false,
    aim: false,
    accent: "#e2553f",
  },
  {
    // practice: the build arena to yourself, endless mats, no enemies, no rounds
    id: "freebuild",
    name: "Free Build",
    kicker: "Practice",
    detail: "Build and edit freely · infinite mats · no enemies",
    players: 1,
    map: "duel",
    storm: false,
    stormDelay: 0,
    stormRadius: 0,
    mats: 999,
    infiniteMats: true,
    shield: 100,
    teams: false,
    respawn: true,
    scoreLimit: 0,
    passive: true,
    aim: false,
    accent: "#18a957",
  },
];

export const BOT_NAMES = [
  "Bricklayer",
  "Rampage",
  "Cone King",
  "Edit Wiz",
  "High Ground",
  "Box Bandit",
  "Dusty",
  "Nash",
  "Pine",
  "Quarry",
  "Ledge",
  "Sable",
];

export const CODES: Record<string, { gold?: number; gems?: number; item?: string }> = {
  BUILT: { gold: 500 },
  RAMPAGE: { gems: 25 },
  ZONEWARS: { gold: 800 },
  FIRSTBLOOD: { item: "honey" },
};

export function modeById(id: string): ModeDef {
  return MODES.find((m) => m.id === id) ?? MODES[0]!;
}

export function skinById(id: string): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0]!;
}

export function gearById(id: string): Gear {
  return GEAR.find((g) => g.id === id) ?? GEAR[0]!;
}

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 40)) + 1;
}

export function keyLabel(code: string): string {
  const map: Record<string, string> = {
    Space: "Space",
    ShiftLeft: "Shift",
    ShiftRight: "R-Shift",
    ControlLeft: "Ctrl",
    ControlRight: "R-Ctrl",
    Tab: "Tab",
    AltLeft: "Alt",
    AltRight: "R-Alt",
    Backquote: "`",
    Escape: "Esc",
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    MouseWheel: "Scroll wheel",
    Enter: "Enter",
    NumpadEnter: "Num Enter",
    Mouse3: "Middle mouse",
    Mouse4: "Mouse 4",
    Mouse5: "Mouse 5",
  };
  if (map[code]) return map[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return code;
}

/* ---------- ranked 1v1 ----------
 * Ranked Build Fights: every ranked win earns trophies, a loss costs some. Each rank needs a number of trophies:
 * Noob, Grinder, Sweat, Cracked and Demon (three divisions each), then Menace, Edit God and Untouchable.
 * Matchmaking pairs you with players of your rank group or the one just above. Reaching a rank unlocks its
 * reward on the Rank Rewards track (claimed once, even if you drop back down). */
export type RankInfo = { name: string; group: number; min: number; color: string; icon: string };
// the game's own ranks, in build-fight slang (not any other game's ranks)
const RANK_GROUPS: [string, string, string][] = [
  ["Noob", "#b9c3cf", "🐣"],
  ["Grinder", "#5fc23a", "⚒️"],
  ["Sweat", "#3ab4ff", "💦"],
  ["Cracked", "#c45cff", "⚡"],
  ["Demon", "#ff4b4b", "😈"],
];
/** Trophies needed for each division (Noob I .. Demon III): uneven steps that grow; Sweat and up is 1,000+. */
const RANK_MINS = [0, 120, 265, 430, 615, 830, 1065, 1340, 1675, 2050, 2485, 2950, 3475, 4040, 4665];
export const RANKS: RankInfo[] = [
  ...RANK_GROUPS.flatMap(([n, color, icon], g) => ["I", "II", "III"].map((d, i) => ({ name: `${n} ${d}`, group: g, min: RANK_MINS[g * 3 + i]!, color, icon }))),
  { name: "Menace", group: 5, min: 5350, color: "#ff8a3d", icon: "🔥" },
  { name: "Edit God", group: 6, min: 6215, color: "#ffd23f", icon: "✏️" },
  { name: "Untouchable", group: 7, min: 7540, color: "#ff4fd8", icon: "👑" },
];
export const RANK_WIN_RP = 35;
export const RANK_LOSS_RP = 20;
/** Ranked rewards: a little gold and a gem or two per win, more for reaching a new rank. */
export const RANK_WIN_GOLD = 5;
export const RANK_WIN_GEMS = 1;
/** Rank Rewards track: what reaching each rank pays (claimed on the track; Noob I is where everyone starts). */
export function rankReward(index: number): { gold: number; gems: number } {
  if (index <= 0) return { gold: 0, gems: 0 };
  return { gold: 10 + index * 5, gems: 1 + Math.floor(index / 3) };
}
/** Ranked battle royale: trophies for where you place, plus eliminations (a loss early costs some). */
export function brTrophies(placement: number, elims: number) {
  const place = placement <= 1 ? 70 : placement <= 3 ? 40 : placement <= 5 ? 25 : placement <= 8 ? 10 : placement <= 12 ? -10 : -20;
  return place + Math.min(10, elims) * 6;
}
/** Gold for winning an unranked (or ranked) 1v1. */
export const DUEL_WIN_GOLD = 20;
export function rankOf(rp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && rp >= RANKS[i + 1]!.min) i++;
  const r = RANKS[i]!;
  const next = RANKS[i + 1];
  return { ...r, index: i, rp, next: next ?? null, progress: next ? (rp - r.min) / (next.min - r.min) : 1 };
}
