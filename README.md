# Build Battle: Driftwood Royale

A browser build-and-shoot game in the style of Fortnite. It has four modes:

- **Driftwood Royale**: a 16-player battle royale on Driftwood Isle, solo or duos. Pressing Play looks for real players for 40 seconds, then bots fill the empty places. You drop in from the drop ship, loot chests, drive cars (offline only), build and survive the storm. In duos a knocked teammate can be revived (hold X next to them for 5 s).
- **1v1 Build Fights**: the 1v1.LOL build-fight map (a 100 m checkered grass slab under open sky) against another real player (Play finds an opponent; there is no bot). You get full mats and a gold loadout, the first to 5 rounds wins, and builds reset every round. A win pays 20 gold. Turn **Ranked** on in the 1v1 card to play for trophies.
- **1v1 Box Fight**: against another real player in Frostbite Lodge, a small snowed-in winter hall (30 m square, solid log walls and a roof, icy floor, icicles, string lights, falling snow). Nothing is built at the start of a round; each round gives you 500 wood, 300 brick and 300 metal to build your own box, and the two players start on the hall's long sides with a frosted ice barrier down the middle between them for the first 10 seconds (nothing gets through it), then it drops. First to 5 rounds wins. Builds are instant (full strength the moment they go up). You can build right up to the sloping roof, and a reset button on each long wall clears every build in the hall when hit with the pickaxe (builds only; each button works once a minute).
- **Free Build**: just you on the build-fight island with unlimited mats, to practise building and editing.

> **Deploying (Vercel / any static host):** the root `vercel.json` serves the finished game from `web/` with no install or build step, so the live site always matches `web/` (the same build as `crazygames/`, minus the CrazyGames SDK). The `source/` folder is an older copy of the code and does not contain the latest changes.

## What's in this folder

| Folder | What it is |
| --- | --- |
| `web/` | **The finished game, ready to put on any website.** Plain static files (HTML, JS, CSS, models and fonts), with no server code and no outside services. All paths are relative, so it works from a sub-folder too. |
| `crazygames/` | The same game built for CrazyGames, with their SDK hooks for ads and gameplay events. Zip the *contents* of this folder and upload it as an HTML5 game. |
| `run-locally/` | Double-click launchers that play the `web/` build on your own computer. |
| `source/` | The full source code, for when you want to change and rebuild the game. |
| `screenshots/` | Screenshots of the game. |
| `CrazyGames-upload-christmas-bus-optimized.zip` | The `crazygames/` folder zipped and ready to upload to CrazyGames as-is (see `HOW TO UPLOAD TO CRAZYGAMES.txt`). |

Everything else from the old copy of the game that used to sit at the top of this folder (an older `src/`, `index.html`, `public/`, `assets/` and its config files) has been removed, so `source/` is the only source code and `web/` / `crazygames/` are the only builds.

## Sounds

Gunshots are real recordings from the Free Firearm Sound Library (CC0). Pickaxe hits are real wood, stone and metal impacts from Kenney's Impact Sounds (CC0), in `src/game/sfx/`.

## Christmas

All maps are in their Christmas look: snow on the ground, roofs and trees (a small shader settles snow on anything facing up), snow falling round the camera, snowy pines on the beaches, the Jolly Junction square (giant decorated tree, presents, snowmen, nutcrackers, candy canes, Santa's sled and reindeer), decorated trees in each town and snowmen and presents round the houses and the wilds. The 1v1 and Free Build deck is packed snow in the same 5 m checks. The Christmas models are Kenney's "Holiday Kit" (CC0), merged into `src/game/models/xmas.glb`. Everything is in `src/game/world/winter.ts`: set `CHRISTMAS = false` there to bring back the summer maps (and the Halloween props).

## Outfits and the Halloween event

- **16 new 3D outfits** in the Item Shop (rarities from Common to Legendary), with a **Halloween** section up front: Hex (witch), Bone Chiller (skeleton), Shambler and Swamp Ghoul (zombies) and Harvest Hank. Star Cadet (astronaut, free tier 16) and Crown Royale (king, premium tier 19) are battle pass rewards. Every outfit runs, builds, emotes and holds guns like the default character. A model is only downloaded when it's needed (the outfit you wear, the shop thumbnails, and the Halloween outfits the bots wear).
- **Halloween on Driftwood Isle:** a new graveyard, **Spooky Hollow** (headstones, an iron fence, bare trees, jack-o'-lanterns and some loot), pumpkin patches with scarecrows at Old Mill Farm and Mesa Ranch, glowing jack-o'-lanterns by the houses and stray pumpkins out in the wilds. All of it can be pickaxed.

## Ranked 1v1, rank rewards and news (v13)

- **Ranked:** in Select mode, the 1v1 card has a Ranked on/off switch. A ranked win gives +35 trophies (and 5 gold + 1 gem), a loss −20. Ranks (the game's own names): Noob I–III (0 / 120 / 265), Grinder I–III (430 / 615 / 830), Sweat I–III (1,065 / 1,340 / 1,675), Cracked I–III (2,050 / 2,485 / 2,950), Demon I–III (3,475 / 4,040 / 4,665), Menace (5,350), Edit God (6,215) and Untouchable (7,540).
- **Ranked Battle Royale:** on by default (switch on the Battle Royale card). It has its own ladder, separate from 1v1 (same rank names; a Noob II in 1v1 can be Noob I in BR). The lobby rank card shows the rank of the mode you have selected. Trophies per match: Victory +70, top 3 +40, top 5 +25, top 8 +10, 9th–12th −10, lower −20, plus +6 per elimination (up to 10). The Ranks screen has 1V1 / BATTLE ROYALE tabs, and Career shows both ranks.
- **Matchmaking by rank:** ranked players look for an opponent in their own rank group first, then the group just above (and just below), so far-apart ranks never meet.
- **Rank card (top left of the lobby, right next to your player card):** shows your rank (Noob I…), trophies and how many more the next rank needs. Clicking it opens **Rank Rewards**, where each rank reached can be claimed once for a little gold and gems.
- **Beta / news:** the Beta button next to the rank card lists what's new. **Terms of Service** and **Privacy Policy** are linked from News and from the lobby footer (they're a starting point: review them before you publish).
- New players start with **0 gold and 0 gems**.
- **Quick Edit** (Settings → Edit tab): pressing the edit key makes the edit right where the crosshair is (no tile picking). Options: tap an edited part to reset, stay in edit after a tap, middle = window or arch. one tap in edit mode makes a whole edit — bottom tile = door, middle = window, top = half wall, a floor/cone loses the tapped quarter, stairs turn half-width; tapping a cut tile resets the piece.
- **Potato graphics** (Settings → Graphic, third row): lower resolution, shorter view distance, no anti-aliasing or shadows, for slower computers.
- **More settings:** Field of view, Brightness and Camera shake (Graphic); Aim Hold/Toggle, Turbo building, Auto material change and Reset building choice (Control). FPS limit goes up to 240, 300 and Unlimited.
- **Item shop rotation:** the shop shows a daily pick (2 featured, then a few outfits, 5 of the 78 gliders, emotes, stickers and tools), changing at midnight. Gliders come in 4 frames (delta, parafoil, umbrella, wing) and 12 prints.
- **Sliding:** tap the slide key while sprinting (no holding; tap again to stand up). Downhill the slide keeps going and speeds up; you can aim and shoot while sliding, and jumping out keeps the speed.
- **Inventory (battle royale), like Fortnite:** 5 slots plus the pickaxe, every item in its own slot (heals and shields never share one). With all slots full, picking something up swaps it for what's in your hands. Guns are picked up on purpose (X), whatever their rarity. Eliminated players drop everything: guns, ammo, materials, heals and shields.
- **Beta:** the lobby button next to your rank opens the Beta page (what's new in each update, Terms, Privacy).
- **Gun sounds:** real recordings from the Free Firearm Sound Library (Ben Jaszczak, CC0 public domain): AK-47, Carl Gustav M45, Benelli Nova / Winchester Model 12 and Tikka T3. Files in `src/game/sfx/`.
- **Career:** click your player card (top left) to open Career: level, both ranks, stats and Change name.

## Play it on your computer

The game needs to be opened through a local web server. Opening `web/index.html` directly with a double-click won't work, because browsers block game modules on `file://`.

- **Windows:** double-click `run-locally/Play on Windows.bat`. It starts a tiny server (PowerShell, nothing to install) and opens http://localhost:8080. Close the black window to stop it.
- **Mac / Linux:** run `sh run-locally/play-mac-linux.sh` (it uses the Python 3 that comes with the system), then open http://localhost:8080.

## Put it on the web later

Upload **everything inside `web/`** (not the folder itself) to any static host:

- **Netlify Drop:** go to app.netlify.com/drop and drag the `web` folder onto the page. You get a live link straight away.
- **GitHub Pages:** put the contents of `web/` in a repository (or its `docs/` folder), then turn on Pages in Settings → Pages.
- **itch.io:** zip the contents of `web/` (with `index.html` at the top level of the zip). Create a new project, set *Kind of project* to **HTML**, upload the zip and tick *This file will be played in the browser*. A good embed size is 1280 × 720 with fullscreen enabled.
- **Your own site:** copy `web/` into any folder on the server, for example `yoursite.com/driftwood/`.
- **CrazyGames:** zip the contents of `crazygames/` and upload it in the CrazyGames developer portal.

Saves (skins, gold, battle pass progress and settings) are kept in each player's browser (localStorage). No account or backend is needed.

## Playing together online (free)

Multiplayer is peer to peer: one player's browser hosts the match and the others connect straight to it. The only outside piece is the free public PeerJS matchmaker (0.peerjs.com), which just introduces the browsers to each other. Nothing to pay for or run.

- **Party codes:** Lobby → Party → Create party gives a 5-letter code. Friends open Party, type the code and press Join (up to 16 in a party). Only the leader can change the mode (and Solo / Duos); the leader presses Play for everyone. The blue **+** next to your character in the lobby opens Friends so you can invite someone straight away.
- **Matchmaking:** in Battle Royale, Play looks for other players searching at the same time for 40 seconds; whoever is found plays together, then the lobby counts the bots in one by one until all 16 places are full. In 1v1, Play waits until another player is found.
- **Friends:** the Friends button (top bar, between gold and settings) opens the full-screen friends menu with your 6-character friend code. Type a friend's code (or press "+ Add friend" next to someone in your party) and they get a "<your name> added you!" popup, in the lobby or in the middle of a match. Accepting makes you friends on both sides; online friends can be invited to your party, and they get an Accept / Decline popup (you see it if they decline). The friends list is saved with the CrazyGames Data module, so on CrazyGames it follows the player's account to any device (turn on "Progress Save" when submitting the game, or the Data module is disabled and the list only stays in that browser).
- **World chat and player search:** everyone with the game open joins the "world room" on the same free matchmaker: one player's browser holds the room and passes chat and the player list on (if that player leaves, someone else takes over automatically; a full room of 40 opens room 2, which links up to room 1). World chat shows in the lobby only (bottom left); "Find players" in the Friends menu looks anyone online up by name. Press **Enter** in any match to open the chat box (players can pick another key in Settings → Network → "Open chat key" or Settings → Keys; the same key jumps to world chat in the lobby).
- **Chat moderation** (CrazyGames requires it): every message is filtered when it's sent, by the room's host and when it arrives (`src/game/net/chatFilter.ts`: bad words masked, including l33t / spaced-out spellings; links, e-mails, phone numbers and "add me on <app>" removed), rate-limited (one message every 2 s, repeats blocked, short timeouts for spammers), players can Mute or Report from a name, and three reports mute a player for everyone for 15 minutes. Chat turns off whenever CrazyGames' `disableChat` game setting is on (test with `?disableChat=true`), and players can turn world chat / match chat off in Settings → Network.
- The leader's (host's) browser runs the bots, the storm and the drop ship, so the host's connection and computer matter most. If the host leaves, everyone else finishes the match on their own.
- 1v1 Build Fights needs exactly 2 players (a party of 2, or matchmaking finds one).
- It uses free STUN servers only (no paid relay), so a few strict networks (some school, office or mobile networks) can't connect. Those players can still play with bots.
- Cars are switched off in online matches.

## Change and rebuild the game

You need Node.js 20 or newer.

```bash
cd source
npm install
npm run build:web          # builds to source/dist-web  → copy it over web/
npm run build:crazygames   # builds the CrazyGames version
npm run dev:web            # live dev server at http://localhost:8080
```

### Where things are in the source

```
source/src/
  game/
    core/       engine.ts (match loop, combat, building, storm, bots), content.ts (modes, weapons, cosmetics), save.ts, audio.ts
    world/      island.ts (Driftwood Isle), arena.ts (1v1 arena), scenery.ts, ferry.ts (drop ship), assets.ts
    player/     character.ts (rig, two-handed holds, pickaxe swings), models.ts (3D outfits), glider.ts, preview.ts, thumbs.ts
    building/   edits.ts (wall / floor / stair / cone edits), lolBuilds.ts + lolData.ts (the 1v1.LOL build pieces)
    vehicles/   vehicles.ts
    models/     guns.glb, trees.glb, cars.glb, worker.glb, lol-builds.png, skins/ (the 3D outfits)
  components/game/   GameApp.tsx (lobby, mode select, HUD, settings), Cosmetics.tsx (shop, locker, battle pass)
  web/main.tsx       entry for the plain web build
  crazygames/        entry for the CrazyGames build
  fonts.css          self-hosted fonts (Barlow Condensed, Lilita One, Nunito; SIL Open Font License)
web/                 index.html, manifest and icon for the web build
crazygames/          index.html for the CrazyGames build
```

Credits for the 3D models are in `source/CREDITS.md`.

## Controls (default)

| Action | Key |
| --- | --- |
| Move / jump / sprint / crouch | WASD / Space / Shift / Z |
| Backpack (rearrange weapon slots) | I |
| Shoot / aim down sights (scoped guns zoom in) | Left mouse / Right mouse |
| Weapons, heals, shields | 1 to 6 (6 = heals & shields: press 6 again to switch between mini shields, shield potions, bandages and med kits) |
| Wall / floor / stairs / cone | R / F / E / C |
| Change material | V (or right mouse while building) |
| Edit a build | Q, then click tiles, then release to confirm |
| Reset an edited build | Look at it and scroll down (change it under Settings → Controls → Reset edit, or in Keys) |
| Rotate the held build | T |
| Emote wheel | B (moving, jumping or shooting stops an emote). Emotes are bought in the Item Shop; the lobby Emotes button and the Locker preview them on your skin |
| Use / open chests and ammo boxes / pick up heals and shields / revive / enter car | X |
| In-game menu (the match keeps running) | P |
| Reload | Tab |
| Map (battle royale) | M |
| Spectate the next player (after you're out) | Space |

On phones and tablets the game shows a joystick and touch buttons, and you tap the hotbar to switch weapons. You can rebind every key in Settings.
