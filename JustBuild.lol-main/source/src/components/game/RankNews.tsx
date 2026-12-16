import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { GAME_VERSION, RANKS, RANK_LOSS_RP, RANK_WIN_RP, levelFromXp, rankOf, rankReward } from "@/game/core/content";
import { claimAllRankRewards, claimRankReward, getSave, patchSave, rankState, unclaimedRanks, type RankMode } from "@/game/core/save";

/* ---------- rank emblem, trophies, the lobby rank card ---------- */


/** A shield in the rank's colour with one to three chevrons for its division (I, II, III), a crown for the top ranks. */
export function RankEmblem({ index, size = 44 }: { index: number; size?: number }) {
  const r = RANKS[Math.max(0, Math.min(RANKS.length - 1, index))]!;
  const div = r.group < 5 ? (index % 3) + 1 : 0;
  const id = `rk${index}`;
  const chev = (y: number) => <path key={y} d={`M14 ${y + 7} L24 ${y} L34 ${y + 7} L34 ${y + 11} L24 ${y + 4} L14 ${y + 11} Z`} fill="#0b1a33" opacity="0.82" />;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="0.42" stopColor={r.color} />
          <stop offset="1" stopColor={r.color} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <path d="M24 2.5 L42.5 8.5 V22 C42.5 33.5 34.5 41.5 24 45.5 C13.5 41.5 5.5 33.5 5.5 22 V8.5 Z" fill="#0b1a33" />
      <path d="M24 5.5 L39.5 10.5 V22 C39.5 31.5 33 38.5 24 42 C15 38.5 8.5 31.5 8.5 22 V10.5 Z" fill={`url(#${id})`} stroke="#0b1a33" strokeWidth="1.1" />
      <path d="M24 5.5 L39.5 10.5 V15 L24 10 L8.5 15 V10.5 Z" fill="#ffffff" opacity="0.28" />
      {div === 0 ? <path d="M14 31 L16 18 L21 24.5 L24 15 L27 24.5 L32 18 L34 31 Z" fill="#0b1a33" opacity="0.85" /> : div === 1 ? chev(20) : div === 2 ? [chev(15), chev(24)] : [chev(12), chev(20), chev(28)]}
    </svg>
  );
}

export function TrophyIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M7 3 H17 V9 C17 12 15 14 12 14 C9 14 7 12 7 9 Z" fill="#f6c431" stroke="#7a5200" strokeWidth="1.1" />
      <path d="M7 5 H3.5 C3.5 8.5 5 10 7.5 10.5 M17 5 H20.5 C20.5 8.5 19 10 16.5 10.5" fill="none" stroke="#f6c431" strokeWidth="1.8" />
      <rect x="10.5" y="14" width="3" height="3.5" fill="#d9a21b" />
      <rect x="7.5" y="17.5" width="9" height="3.2" rx="1" fill="#f6c431" stroke="#7a5200" strokeWidth="1.1" />
    </svg>
  );
}

function NewsIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden>
      <rect x="4" y="7" width="25" height="23" rx="2.5" fill="#e9f3ff" stroke="#1a3d73" strokeWidth="1.6" />
      <path d="M29 12 H32 V27 A3 3 0 0 1 29 30" fill="#cfe3ff" stroke="#1a3d73" strokeWidth="1.6" />
      <rect x="8" y="11" width="10" height="7" rx="1" fill="#5aa8ff" />
      <rect x="20" y="11" width="6" height="1.8" rx="0.9" fill="#1a3d73" />
      <rect x="20" y="15" width="6" height="1.8" rx="0.9" fill="#1a3d73" />
      <rect x="8" y="21" width="18" height="1.8" rx="0.9" fill="#1a3d73" />
      <rect x="8" y="25" width="14" height="1.8" rx="0.9" fill="#1a3d73" />
    </svg>
  );
}

/** Lobby: your rank (Noob I...), trophies and how many more the next rank needs; plus the News button. */
export function RankCard({ mode, onRanks, onNews }: { mode: RankMode; onRanks: (m: RankMode) => void; onNews: () => void }) {
  // the rank of the mode you have selected (1v1 and battle royale have separate ranks)
  const r = rankOf(rankState(mode).rp);
  const claim = unclaimedRanks(mode);
  return (
    <div className="flex items-stretch gap-2">
      <button
        onClick={() => onRanks(mode)}
        aria-label={`${mode === "br" ? "Battle royale" : "1v1"} rank ${r.name}, ${r.rp} trophies. Rank rewards`}
        className="relative flex items-center gap-2 rounded-xl border-2 border-white/25 bg-[#0e2350]/90 py-1.5 pr-3 pl-1.5 text-left shadow-[0_6px_18px_rgba(0,0,0,0.4)] hover:border-white/50"
      >
        <RankEmblem index={r.index} size={46} />
        <div className="min-w-[8.5rem]">
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-white/15 px-1 text-[9px] font-black tracking-wide text-white/80">{mode === "br" ? "BR" : "1V1"}</span>
            <span className="font-display text-sm leading-none uppercase italic" style={{ color: r.color }}>
              {r.name}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1">
            <TrophyIcon size={18} />
            <span className="hud-num text-xl leading-none text-white">{r.rp}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#2a4f8f]">
            <div className="h-full rounded-full" style={{ width: `${Math.round(r.progress * 100)}%`, background: r.color }} />
          </div>
          <div className="mt-0.5 text-[10px] font-extrabold tracking-wide text-white/60">{r.next ? `${r.next.min - r.rp} trophies to ${r.next.name}` : "Top rank"}</div>
        </div>
        {claim > 0 && <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-black text-white">{claim}</span>}
      </button>
      <button onClick={onNews} aria-label="Beta" title="Beta: what's new" className="grid w-16 place-items-center rounded-xl border-2 border-white/25 bg-[#0e2350]/90 px-1 shadow-[0_6px_18px_rgba(0,0,0,0.4)] hover:border-white/50">
        <span className="flex flex-col items-center gap-0.5">
          <NewsIcon />
          <span className="rounded bg-play px-1.5 font-display text-[11px] leading-tight text-[#2a1d00] uppercase italic">Beta</span>
        </span>
      </button>
    </div>
  );
}

/* ---------- Ranks screen (rank, best rank, the rewards track) ---------- */

export function RankRewards({ onBack, toast, currencies, initial = "duel" }: { onBack: () => void; toast: (s: string) => void; currencies: ReactNode; initial?: RankMode }) {
  const [mode, setMode] = useState<RankMode>(initial);
  const L = rankState(mode);
  const cur = rankOf(L.rp);
  const best = rankOf(L.best);
  const claimed = L.claimed;
  const open = unclaimedRanks(mode);
  return (
    <div className="flex h-full flex-col p-3 sm:p-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <button onClick={onBack} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-bg-deep/85 text-white shadow-lg hover:bg-panel">
            <ChevronLeft size={24} />
          </button>
          <div>
            <h1 className="font-display text-3xl leading-none uppercase italic sm:text-4xl">Ranks</h1>
            <div className="hud-label mt-1 text-[11px] text-white/70">
              {mode === "duel" ? `Ranked 1v1: win +${RANK_WIN_RP} trophies · loss −${RANK_LOSS_RP} · turn Ranked on in Select mode` : "Ranked battle royale: trophies for your placement (+70 for a win) and eliminations · turn Ranked on in Select mode"}
            </div>
            <div className="mt-2 flex gap-1.5">
              {(["duel", "br"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`relative rounded-full px-3 py-1 font-display text-xs uppercase italic ring-2 ${mode === m ? "bg-gold text-gold-ink ring-gold" : "bg-black/35 text-white ring-white/30 hover:ring-white/60"}`}
                >
                  {m === "duel" ? "1v1" : "Battle royale"}
                  {unclaimedRanks(m) > 0 && <span className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full bg-danger" />}
                </button>
              ))}
            </div>
          </div>
        </div>
        {currencies}
      </div>

      <div className="rank-hero relative overflow-hidden rounded-2xl border-2 border-[#ffcf5a]/80 bg-[#0e2350] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.45)] sm:p-5">
        <div className="relative flex flex-wrap items-center gap-4">
          <RankEmblem index={cur.index} size={92} />
          <div className="min-w-[12rem] flex-1">
            <div className="hud-label text-[11px] text-white/60">Your rank</div>
            <div className="font-display text-4xl leading-none uppercase italic" style={{ color: cur.color }}>
              {cur.name}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <TrophyIcon size={22} />
              <span className="hud-num text-2xl text-white">{cur.rp}</span>
              {cur.next && <span className="hud-label text-xs text-white/60">/ {cur.next.min}</span>}
            </div>
            <div className="mt-2 h-2.5 max-w-md overflow-hidden rounded-full bg-black/35">
              <div className="h-full rounded-full" style={{ width: `${Math.round(cur.progress * 100)}%`, background: cur.color }} />
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              {cur.next && <RankEmblem index={cur.index + 1} size={22} />}
              <span className="hud-label text-[11px] text-white/70">{cur.next ? `${cur.next.min - cur.rp} trophies to ${cur.next.name}` : "You're at the top rank"}</span>
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-56">
            <div className="rounded-xl bg-black/35 px-3 py-2 text-center ring-1 ring-white/15">
              <div className="hud-label text-[10px] text-white/60">Best rank</div>
              <div className="font-display text-xl uppercase italic" style={{ color: best.color }}>
                {best.name}
              </div>
            </div>
            <button
              disabled={!open}
              onClick={() => {
                const got = claimAllRankRewards(mode);
                toast(`Claimed: +${got.gold} gold, +${got.gems} gem${got.gems === 1 ? "" : "s"}`);
              }}
              className={`rounded-xl py-2.5 font-display text-lg uppercase italic ${open ? "play-btn text-[#2a1d00]" : "bg-white/10 text-white/45"}`}
            >
              {open ? `Claim all (${open})` : "Nothing to claim"}
            </button>
          </div>
        </div>
      </div>

      <div className="settings-scroll mt-4 flex min-h-0 flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden px-1 pt-4 pb-2">
        {RANKS.map((rk, i) => {
          const rw = rankReward(i);
          const reached = i <= best.index;
          const done = claimed.includes(i) || i === 0;
          const here = i === cur.index;
          const newGroup = i > 0 && RANKS[i - 1]!.group !== rk.group;
          return (
            <div key={rk.name} className="flex shrink-0 items-center gap-2">
              {newGroup && <div className="h-24 w-px bg-white/15" />}
              <div
                className={`relative flex w-36 flex-col items-center rounded-xl border-2 px-2 pt-4 pb-2 text-center ${here ? "border-[#ffcf5a] bg-[#163a7a] shadow-[0_0_18px_rgba(255,207,90,0.35)]" : reached ? "border-white/25 bg-[#0e2350]/95" : "border-white/10 bg-[#0a1630]/85"}`}
                style={!here && reached ? { borderColor: `${rk.color}88` } : undefined}
              >
                {here && <span className="absolute -top-3 rounded-full bg-[#ffcf5a] px-2 py-0.5 font-display text-[10px] text-[#2a1d00] uppercase italic">You are here</span>}
                <RankEmblem index={i} size={56} />
                <div className={`mt-1 font-display text-lg leading-none uppercase italic ${reached ? "" : "opacity-70"}`} style={{ color: rk.color }}>
                  {rk.name}
                </div>
                <div className="mt-1 flex items-center gap-1 text-sm font-extrabold text-white/85">
                  <TrophyIcon size={15} />
                  {rk.min}
                </div>
                <div className="mt-1.5 min-h-9 text-[11px] leading-tight font-bold text-white/80">
                  {i === 0 ? (
                    "Where everyone starts"
                  ) : (
                    <>
                      <span className="text-gold">+{rw.gold} gold</span>
                      <br />
                      <span className="text-sky-300">
                        +{rw.gems} gem{rw.gems > 1 ? "s" : ""}
                      </span>
                    </>
                  )}
                </div>
                {i > 0 && (
                  <button
                    disabled={!reached || done}
                    onClick={() => {
                      const err = claimRankReward(i, mode);
                      toast(err ?? `Claimed: +${rw.gold} gold, +${rw.gems} gem${rw.gems > 1 ? "s" : ""}`);
                    }}
                    className={`mt-2 w-full rounded-md py-1.5 font-display text-sm uppercase italic ${done ? "bg-white/10 text-white/50" : reached ? "play-btn text-[#2a1d00]" : "bg-white/10 text-white/40"}`}
                  >
                    {done ? "Claimed" : reached ? "Claim" : "🔒 Locked"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Career (opened from your profile, top left of the lobby) ---------- */

export function CareerScreen({ onBack, onRanks, currencies }: { onBack: () => void; onRanks: (m: RankMode) => void; currencies: ReactNode }) {
  const s = getSave();
  const [, bump] = useState(0);
  const [editing, setEditing] = useState(false);
  const [avatar, setAvatar] = useState("");
  useEffect(() => {
    let dead = false;
    void import("@/game/player/thumbs")
      .then((m) => m.skinHeadshot(s.skinId))
      .then((u) => {
        if (!dead) setAvatar(u);
      })
      .catch(() => undefined);
    return () => {
      dead = true;
    };
  }, [s.skinId]);
  const st = s.stats;
  const lvl = levelFromXp(s.xp);
  const lo = 40 * (lvl - 1) ** 2;
  const hi = 40 * lvl ** 2;
  const lvlP = Math.max(0, Math.min(1, (s.xp - lo) / Math.max(1, hi - lo)));
  const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  const winRate = st.matches ? Math.round((st.wins / st.matches) * 100) : 0;
  const tiles: [string, string | number][] = [
    ["Matches", st.matches],
    ["Wins", st.wins],
    ["Win rate", `${winRate}%`],
    ["Eliminations", st.elims],
    ["Elims / match", st.matches ? (st.elims / st.matches).toFixed(1) : "0.0"],
    ["Accuracy", `${acc}%`],
    ["Best streak", st.bestStreak],
    ["Gold earned", st.goldEarned],
  ];
  return (
    <div className="flex h-full flex-col p-3 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-bg-deep/85 text-white shadow-lg hover:bg-panel">
            <ChevronLeft size={24} />
          </button>
          <h1 className="font-display text-3xl uppercase italic sm:text-4xl">Career</h1>
        </div>
        {currencies}
      </div>
      <div className="settings-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-[#0e2350]/90 p-4 ring-1 ring-white/15">
          <div className="relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-panel ring-4 ring-white/20">
            {avatar ? <img src={avatar} alt="" draggable={false} className="h-full w-full scale-110 object-cover" /> : <span className="font-display text-3xl">{s.name.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="min-w-[12rem] flex-1">
            {editing ? (
              <input
                autoFocus
                maxLength={16}
                defaultValue={s.name}
                aria-label="Display name"
                className="w-56 rounded-md bg-panel px-2 py-1 font-display text-2xl uppercase italic outline-none"
                onBlur={(e) => {
                  patchSave({ name: e.target.value.trim().slice(0, 16) || "Builder" });
                  setEditing(false);
                  bump((n) => n + 1);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
              />
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-display text-3xl leading-none uppercase italic">{s.name}</span>
                <button onClick={() => setEditing(true)} className="rounded-md bg-white/10 px-2 py-1 text-xs font-extrabold hover:bg-white/20">
                  Change name
                </button>
              </div>
            )}
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-extrabold text-gold-ink">Level {lvl}</span>
              <div className="h-2 w-48 overflow-hidden rounded-full bg-black/35">
                <div className="xp-fill h-full rounded-full" style={{ width: `${Math.round(lvlP * 100)}%` }} />
              </div>
              <span className="hud-label text-[11px] text-white/60">
                {s.xp - lo} / {hi - lo} XP
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["duel", "br"] as const).map((m) => {
              const L = rankState(m);
              const r = rankOf(L.rp);
              const best = rankOf(L.best);
              return (
                <button key={m} onClick={() => onRanks(m)} className="flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2 text-left ring-1 ring-white/15 hover:ring-white/40">
                  <RankEmblem index={r.index} size={54} />
                  <div>
                    <div className="hud-label text-[10px] text-white/60">{m === "duel" ? "Ranked 1v1" : "Ranked battle royale"}</div>
                    <div className="font-display text-xl leading-none uppercase italic" style={{ color: r.color }}>
                      {r.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-sm font-extrabold">
                      <TrophyIcon size={15} /> {r.rp}
                    </div>
                    <div className="hud-label text-[10px] text-white/55">Best: {best.name}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tiles.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[#0e2350]/85 px-4 py-3 ring-1 ring-white/10">
              <div className="hud-label text-[11px] text-white/60">{k}</div>
              <div className="hud-num text-3xl text-white">{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- News, Terms of Service, Privacy Policy ---------- */

const NEWS: { title: string; when: string; items: string[] }[] = [
  {
    title: "World chat, player search & Christmas lobby",
    when: "November 2026",
    items: [
      "World chat in the lobby: talk to everyone who's online. Click a name to add them as a friend, mute them or report them.",
      "Match chat: press Enter in any match (or the chat button on touch screens) to talk to the other players in it. Press Enter again with nothing typed (or Esc) to close it. Change the key in Settings → Network → Open chat key (or Settings → Keys); Enter is the default.",
      "Find players: look anyone up by name in the Friends menu (or the magnifier on the world chat) and see their level, rank and whether they're in the lobby or playing.",
      "Chat is moderated: bad words are hidden (also when spelled with numbers, symbols or spaces), links, e-mails and phone numbers are removed, spamming is slowed down, and anyone reported by three players is muted for everyone for 15 minutes. You can turn world chat and match chat off in Settings → Network.",
      "Walls go where you look: when the spot the game picks is already built (on stairs turned sideways it aimed a level up at a wall that was already there), the wall goes in the open gap your crosshair is on instead.",
      "The lobby shows the map of the mode you pick, all in their Christmas look, and the mode cards have new pictures.",
      "The road down to Saltwind Docks runs on the beach now (it was a raised bridge over dry sand, with crooked concrete side walls), and wooden stairs come down from the pier to the end of the road. Road bends are smooth all over the island.",
      "Battle royale builds line up: everything you build next to or on top of a build now keeps to that build's storeys, on hills too (pieces used to sit at the ground's own height, so a floor could end a metre above the wall under it). On a slope a piece sinks into the hill or stands on a foundation instead of starting a new, crooked level.",
    ],
  },
  {
    title: "Instant builds & the Box Fight barrier",
    when: "November 2026",
    items: [
      "Building is instant: every piece is at full strength the moment it goes up (no more starting at 10% and filling up), with no pop-in.",
      "Floors always go under your own cone: standing in it or on it, or looking up at a cone over your head.",
      "Walls from stairs take the nearest free spot (the top of your own stairs first, then on up the ramp rush): they no longer aim two squares away at a wall that's already built, where you couldn't place anything unless you were right up close.",
      "The build preview always shows while you hold a piece; over a spot that's already built it shows as an outline.",
      "Feet stay on top of stairs, cones and slopes (they used to sink into the build), and the jump is a little higher.",
      "Box Fight: 500 wood a round (brick and metal stay at 300).",
      "Box Fight: you can build right up to the roof (it slopes up to the middle, so there's the most room there).",
      "Box Fight: one reset button on each long wall. Pickaxe it to clear every build in the hall (just the builds: the round, score and materials stay the same). Each button works once a minute.",
      "90s work: turn on your stairs past halfway up and walls, stairs and floors go at your level (they used to go down at the stairs' foot), and stairs and walls hold the next turn of the spiral, like Fortnite.",
      "Waterfalling: falling past your builds while holding floor, stairs or wall puts the piece on the level below you to catch you (never over your head).",
      "When the spot in front can't take a piece, the nearest one that can is used (a level up or down the way you look, or your own square), so builds go where you aim.",
      "Edit picks the cone on a floor when you aim at it (aiming at the floor's corner used to edit the floor under it). With an edited cone, aiming at the floor showing under it edits the floor.",
      "Stairs edit on a 3x3 grid like 1v1.LOL: four big corner squares with narrow ones between them. Drag over the corners for half, L and U stairs; drag along the narrow middle line to turn the stairs round to climb that way.",
      "Triple edits: a wall placed from anywhere on your stairs (even the bottom) goes at their top. You no longer have to be right at the top.",
      "Real pickaxe sounds: wood sounds like wood, brick like stone and metal like metal (short and dry, no echo). No more jump sound.",
      "Box Fight: the roof is lower, and floors, stairs and cones next to the hall walls go in your own square (facing a wall they used to aim outside the hall and couldn't be placed).",
      "Box Fight: you now start on the hall's long sides, and a frosted ice barrier runs down the middle between you for the first 10 seconds of every round. Build your box on your side, then it drops and the fight starts. Nothing gets through it: not players, shots or the pickaxe.",
    ],
  },
  {
    title: "Christmas comes to Driftwood Isle",
    when: "November 2026",
    items: [
      "Driftwood Isle is covered in snow: snow on the ground, the roofs and the trees, snowy pines along the beaches and snow falling all match long.",
      "New place: Jolly Junction, a Christmas square with a giant decorated tree, presents, snowmen, nutcrackers, candy canes and Santa's sled with his reindeer.",
      "Decorated trees in every town, snowmen and presents by the houses and out in the wilds (pickaxe them for materials).",
      "The 1v1 and Free Build maps are snowy too: a packed-snow deck with the same 5 m squares, giant Christmas trees round the edge and snow falling.",
      "Box Fight: you can't get out of the hall any more, whatever you try (through the walls, over the roof or off the floor).",
      "Fixed: on stairs under a floor (a triple edit), a wall no longer goes a square ahead and a level up, way in front of you.",
      "Christmas models from Kenney's Holiday Kit (CC0).",
    ],
  },
  {
    title: "New mode: 1v1 Box Fight",
    when: "November 2026",
    items: [
      "1v1 Box Fight in Frostbite Lodge, a small snowed-in winter hall (icy floor, log walls, icicles, string lights and snow falling inside). Nothing is built when a round starts: you get 300 materials to build your own box and fight it out. First to 5 rounds wins.",
      "New lobby pictures for Battle Royale, 1v1, Box Fight and Free Build.",
    ],
  },
  {
    title: "Inventory, loot & more",
    when: "November 2026",
    items: [
      "Heals and shields each take their own slot (like Fortnite: 5 slots plus the pickaxe). When all slots are full, picking something up swaps it for what's in your hands.",
      "Guns are picked up on purpose (X), whatever their rarity; picking up the same kind of gun swaps yours for it.",
      "Eliminated players drop everything: guns, ammo, materials, heals and shields.",
      "Closing the backpack puts the mouse straight back into the game.",
      "Sharper battle royale graphics: the resolution no longer stays low after a frame-rate dip.",
      "Leafy bushes everywhere, the same trees in 1v1 as on Driftwood Isle, and a lot more gliders in the shop.",
      "20 new emotes: Flex, Shrug, Facepalm, Hmm..., Cheer, T-Pose, March, Big Stretch, Slow Sway, Gotcha!, Chicken Dance, Raise the Roof, Arm Wave, Land Swim, Hula, Headbanger, Air Guitar, Air Drums, Boogie and Zombie Shuffle.",
      "The storm takes health only (shields don't stop it). Cars explode when they're destroyed. New car engine sound, and no more echo after gunshots.",
      "Wait 10 seconds before jumping off the drop ship, and thank the driver with your emote button (once a match).",
    ],
  },
  {
    title: `${GAME_VERSION} · Ranked 1v1 is here`,
    when: "October 2026",
    items: [
      "Ranked 1v1 Build Fights: turn Ranked on in 1v1 and win trophies to climb from Noob I to Untouchable. You're matched with players of your rank or just above.",
      "Rank Rewards: reach a new rank and claim gold and gems on the rank track (top left of the lobby).",
      "Ranked battle royale: turn Ranked on in the battle royale card. Trophies for your placement (+70 for a Victory Royale) and eliminations, its own ranks and rewards, and matchmaking with players of a similar rank.",
      "New settings: Field of view, Brightness, Camera shake, Aim hold/toggle, Turbo building, Auto material change and Reset building choice.",
      "Everyone now starts with 0 gold and 0 gems. Winning a 1v1 pays 20 gold.",
      "16 new outfits in the Item Shop, including the Halloween set (Hex, Bone Chiller, Shambler, Swamp Ghoul and Harvest Hank).",
      "Halloween on Driftwood Isle: the Spooky Hollow graveyard, pumpkin patches and jack-o'-lanterns.",
    ],
  },
  {
    title: "Building & combat",
    when: "October 2026",
    items: [
      "Builds go up the moment you click, and quick taps never get lost.",
      "Stairs show through the hole in an edited floor or cone while you look down at it, without jumping down first.",
      "Floors can be placed under a cone you're aiming at.",
      "Career is now in your profile: click your name and picture at the top left of the lobby.",
      "Quick Edit (Settings → Edit): press your edit key and the edit is made where your crosshair is: door, window, half wall or a corner off a floor. Press it again on a cut part to reset the piece.",
      "Builds always go where the crosshair is, even when the mouse isn't captured, and the click that captures the mouse no longer places a build.",
      "Builds on hills now line up with each other (one build grid).",
      "Walls built into a broken house wall are full build walls you can edit.",
      "Drop guns with H (or Drop in the backpack); a dropped gun stays on the floor until you pick it up with X.",
      "New gunshot, reload and glass-breaking sounds.",
    ],
  },
  {
    title: "Performance",
    when: "October 2026",
    items: ["Potato graphics (Settings → Graphic) for slower computers: lower resolution, shorter view distance, no anti-aliasing or shadows.", "Smoother battle royale: shorter draw distance, fewer shadows far away, each player drawn in one piece, and graphics prepared before the match.", "FPS limit now goes 30, 60, 120, 144, 165, 240, 300 or Unlimited."],
  },
];

export function NewsScreen({ onBack, onDoc }: { onBack: () => void; onDoc: (d: "terms" | "privacy") => void }) {
  return (
    <DocShell title="Beta" onBack={onBack}>
      <section className="mb-4 rounded-xl bg-play/15 p-4 ring-1 ring-play/50">
        <div className="font-display text-2xl uppercase italic text-play">Build Battle is in Beta</div>
        <p className="mt-1 text-sm font-bold text-white/85">The game is still being built: things can change, and you may run into bugs. Here's what's new in each update.</p>
      </section>
      {NEWS.map((n) => (
        <section key={n.title} className="mb-4 rounded-xl bg-black/35 p-4 ring-1 ring-white/15">
          <div className="hud-label text-xs text-gold">{n.when}</div>
          <h2 className="font-display text-2xl uppercase italic">{n.title}</h2>
          <ul className="mt-2 space-y-1.5 text-sm font-bold text-white/85">
            {n.items.map((i) => (
              <li key={i}>· {i}</li>
            ))}
          </ul>
        </section>
      ))}
      <div className="mt-2 flex gap-3 text-sm font-extrabold">
        <button className="text-sky-300 underline" onClick={() => onDoc("terms")}>
          Terms of Service
        </button>
        <button className="text-sky-300 underline" onClick={() => onDoc("privacy")}>
          Privacy Policy
        </button>
      </div>
    </DocShell>
  );
}

function DocShell({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col p-3 sm:p-6">
      <div className="mb-3 flex items-center gap-3">
        <button onClick={onBack} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-bg-deep/85 text-white shadow-lg hover:bg-panel">
          <ChevronLeft size={24} />
        </button>
        <h1 className="font-display text-3xl uppercase italic sm:text-4xl">{title}</h1>
      </div>
      <div className="settings-scroll min-h-0 max-w-3xl flex-1 overflow-y-auto pr-2">{children}</div>
    </div>
  );
}

const UPDATED = "October 27, 2026";

const TERMS: [string, string][] = [
  ["Agreement", "By playing Build Battle: Driftwood Royale (\"the Game\") you agree to these Terms. If you don't agree, please don't play. If you are under the age of digital consent where you live, a parent or guardian must agree for you."],
  ["The Game", "The Game is free to play in your web browser. Features, items, modes and balance can change at any time, and the Game or any part of it may be paused or ended without notice."],
  ["Gold, gems and items", "Gold, gems, outfits, emotes and other items have no real-world money value, can't be exchanged for money and can't be transferred or sold outside the Game. They are a license to use content inside the Game, not property. Rewards and prices can change."],
  ["Fair play", "Don't cheat, hack, use bots or scripts, exploit bugs, interfere with other players' connections, or try to get around matchmaking or ranks. Don't harass, threaten or impersonate other players. Player names must not be offensive. We may reset progress or block access for anyone who breaks these rules."],
  ["Playing online", "Online matches connect your browser directly to other players' browsers. Other players' behaviour is their own responsibility; we can't guarantee that every match is fair or free of problems."],
  ["Hosting platforms", "When you play on a platform such as CrazyGames, that platform's own terms, ads and account rules also apply."],
  ["No warranty", "The Game is provided \"as is\", without warranties of any kind. To the extent the law allows, we aren't liable for any loss of progress, items or data, or for any indirect damages from playing."],
  ["Changes", "We may update these Terms. Continuing to play after an update means you accept the new Terms."],
];

const PRIVACY: [string, string][] = [
  ["Overview", "This policy explains what information Build Battle: Driftwood Royale (\"the Game\") uses and why. The Game has no accounts of its own and doesn't ask for your name, email or payment details."],
  ["Saved on your device", "Your progress (display name, gold, gems, items, ranks, battle pass progress and settings) is saved in your browser's local storage. You can delete it at any time by clearing your browser's site data."],
  ["CrazyGames", "When you play on CrazyGames, your progress and friends list can also be saved with the CrazyGames Data module so they follow your CrazyGames account, and the Game may read your CrazyGames username to use as your display name. CrazyGames shows ads and processes data under its own privacy policy."],
  ["Online play", "To play together, your browser connects to the free PeerJS matchmaking service, which introduces browsers to each other, and then directly to other players' browsers (WebRTC). This shares your IP address with the matchmaking service and with the players you connect to, as with any peer-to-peer game. Other players see your display name, outfit, friend code and rank."],
  ["Friends", "Friend codes and your friends list (the codes and display names of your friends) are stored on your device and, on CrazyGames, in the CrazyGames Data module. Friend requests and party invites are sent directly between browsers."],
  ["Chat and player search", "While the game is open you appear in the player search (display name, friend code, level, rank, and whether you're in the lobby or a match) and can use world chat and match chat. Chat messages go between players' browsers through one player's browser that passes them on; they aren't stored on any server, and only the last few messages are kept in memory while the game is open. Messages are filtered (bad words hidden; links, e-mail addresses and phone numbers removed). Don't share personal information in chat. You can mute or report players, and turn chat off in Settings. On CrazyGames, chat is turned off whenever the platform asks for it."],
  ["What we don't do", "We don't sell personal information, don't build advertising profiles and don't run our own analytics or tracking."],
  ["Children", "The Game is meant for a general audience. It doesn't knowingly collect personal information from children; online play only shares what is described above."],
  ["Your choices", "You can play offline modes without online play, change your display name at any time and remove all saved data by clearing site data. On CrazyGames you can manage your data through your CrazyGames account."],
  ["Changes and contact", "We may update this policy; the date below shows the latest version. For questions about your data, contact us through the game's page on the platform where you play."],
];

export function LegalScreen({ doc, onBack }: { doc: "terms" | "privacy"; onBack: () => void }) {
  const list = doc === "terms" ? TERMS : PRIVACY;
  return (
    <DocShell title={doc === "terms" ? "Terms of Service" : "Privacy Policy"} onBack={onBack}>
      <p className="hud-label mb-3 text-xs text-white/60">Last updated {UPDATED}</p>
      {list.map(([h, t]) => (
        <section key={h} className="mb-3">
          <h2 className="font-display text-xl uppercase italic">{h}</h2>
          <p className="mt-1 text-sm leading-relaxed font-semibold text-white/85">{t}</p>
        </section>
      ))}
    </DocShell>
  );
}
