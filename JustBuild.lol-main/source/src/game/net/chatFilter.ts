/**
 * Chat moderation (world chat, match chat, player names), run on every message on the way out, again on the
 * hub that passes it on, and again on the way in (so a changed client can't get round it).
 *
 * - Swear words, slurs and sexual words are masked (****), also when written with look-alike characters
 *   (sh1t, $hit), stretched (fuuuck), split up (f u c k) or hidden inside another word.
 * - Links, e-mail addresses, phone numbers and invites to other apps are removed: players never share
 *   ways to be contacted outside the game.
 * - Messages are trimmed to one line of at most MAX_CHAT characters.
 *
 * Rate limits, repeated messages and muting live in world.ts / the match chat.
 */
export const MAX_CHAT = 100;

/** Bad anywhere in a word (after the clean-up below), e.g. "fuck", "motherfucker". */
const ROOTS = [
  "fuck", "fuk", "fck", "fvck", "phuck", "shit", "sht", "cunt", "nigg", "niga", "nigr", "faggot", "fagot", "bitch", "biatch", "whore",
  "slut", "pussy", "penis", "vagina", "porn", "retard", "twat", "wank", "bastard", "asshole", "arsehole", "motherf", "dildo", "rapist",
  "pedophil", "paedophil", "molest", "hentai", "onlyfans", "blowjob", "handjob", "jerkoff", "cumshot", "boner", "testicle", "scrotum",
  "kysnow", "killyourself", "killurself", "hangyourself", "neckyourself", "heilhitler", "siegheil",
];

/** Bad as a whole word only (they are parts of ordinary words: "class", "cocktail", "scum", "grape"). */
const WORDS = new Set(
  [
    "ass", "asses", "arse", "dick", "dicks", "cock", "cocks", "cum", "cumming", "rape", "raped", "raping", "fag", "fags", "tits", "tit", "titty",
    "titties", "boob", "boobs", "nazi", "nazis", "hitler", "chink", "chinks", "spic", "spics", "kike", "kikes", "tranny", "trannies", "homo",
    "homos", "sex", "sexy", "sexting", "nude", "nudes", "naked", "horny", "xxx", "kys", "pedo", "pedos", "paedo", "dumbass", "jackass",
    "badass", "smartass", "porno", "coon", "coons", "gook", "wetback", "dyke", "dykes", "negro", "negroes", "skank",
    "thot", "milf", "anal", "anus", "orgasm", "nsfw", "stfu", "gtfo", "incel", "nonce", "prick", "pricks",
    "bollocks", "piss", "pissed", "beaner", "retarded", "spaz", "tard", "tards", "kkk",
  ],
);

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g", "@": "a", $: "s", "!": "i", "|": "i", "+": "t", "€": "e", "£": "l", "¡": "i" };

/** Lower case, accents off, look-alikes to letters, everything else out. */
function letters(s: string) {
  let out = "";
  for (const ch of s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")) {
    const c = LEET[ch] ?? ch;
    if (c >= "a" && c <= "z") out += c;
  }
  return out;
}
/** Runs of the same letter down to one ("fuuuuck" -> "fuck"). */
function squash(s: string) {
  return s.replace(/(.)\1+/g, "$1");
}
/** Runs of three or more down to two ("asssss" -> "ass", "niiiggg" -> "niigg"), keeping real double letters. */
function squash2(s: string) {
  return s.replace(/(.)\1{2,}/g, "$1$1");
}

function badWord(raw: string) {
  const l = letters(raw);
  if (!l) return false;
  const q2 = squash2(l);
  const q = squash(l);
  if (WORDS.has(l) || WORDS.has(q2) || WORDS.has(q2.replace(/s$/, ""))) return true;
  // (roots without double letters also match fully squashed text - "fuuuck"; roots with them only the
  // lightly squashed one, so "nigg" never matches "night")
  return ROOTS.some((r) => q2.includes(r) || (squash(r) === r && q.includes(r)));
}

const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|gg|io|me|co|ly|tv|xyz|ru|de|uk|us|app|link|site|online|info|biz|be|to|ws|cc|tk|ml|ga|cf|gq)\b(?:\/\S*)?/gi;
const EMAIL = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g;
const PHONE = /(?:\+?\d[\s().-]*){7,}/g;
const APPS = /\b(?:discord|snap(?:chat)?|insta(?:gram)?|tiktok|whatsapp|telegram|kik|skype|wechat|facebook|fb|twitter|venmo|cashapp|paypal|robux|vbucks?\s*gen\w*)\b/gi;

/**
 * Clean one chat message: personal info removed, bad words masked, one line, at most MAX_CHAT characters.
 * Returns "" when nothing is left to send.
 */
export function cleanChat(input: string): string {
  let s = String(input ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CHAT * 2);
  s = s.replace(EMAIL, "[removed]").replace(LINK, "[removed]").replace(PHONE, "[removed]").replace(APPS, "[removed]");
  s = maskWords(s);
  // no shouting walls: a long message in capitals is shown in lower case
  const caps = s.replace(/[^A-Za-z]/g, "");
  if (caps.length > 12 && caps === caps.toUpperCase()) s = s.toLowerCase();
  // no long runs of the same character ("!!!!!!!!!", "aaaaaaaaaa")
  s = s.replace(/(.)\1{5,}/g, "$1$1$1$1$1");
  return s.slice(0, MAX_CHAT).trim();
}

/** Mask the bad words in a line of text (also when spelled out a letter at a time, "f u c k"). */
function maskWords(s: string) {
  const parts = s.split(/(\s+)/);
  const words = parts.map((p, i) => ({ p, i, word: !/^\s+$/.test(p) && p.length > 0 }));
  const out = parts.slice();
  for (const w of words) if (w.word && badWord(w.p)) out[w.i] = mask(w.p);
  // letters written apart: join runs of one-letter words and check them together
  const toks = words.filter((w) => w.word);
  for (let a = 0; a < toks.length; a++) {
    if (letters(toks[a]!.p).length !== 1) continue;
    let b = a;
    while (b + 1 < toks.length && letters(toks[b + 1]!.p).length === 1) b++;
    // (only the letters that spell it: "a f u c k" masks "f u c k", not the "a")
    const bad = (i: number, j: number) => badWord(toks.slice(i, j + 1).map((t) => t.p).join(""));
    for (let i = a; i < b; i++)
      for (let j = i + 1; j <= b; j++) {
        if (!bad(i, j)) continue;
        // the shortest stretch that spells it (a later start that still spells it wins)
        if (!bad(i + 1, j)) for (let k = i; k <= j; k++) out[toks[k]!.i] = mask(toks[k]!.p);
        break;
      }
    a = b;
  }
  return out.join("");
}
function mask(w: string) {
  return w.replace(/[^\s]/g, "*");
}

/** True when the text has something the filter would mask or remove (used to warn the sender). */
export function chatFlagged(input: string) {
  const s = String(input ?? "");
  return cleanChat(s) !== s.replace(/\s+/g, " ").trim().slice(0, MAX_CHAT);
}

/** A player name made safe to show: bad words masked, no links, at most 16 characters. */
export function cleanName(input: string): string {
  const s = String(input ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, "")
    .trim()
    .slice(0, 16);
  if (!s) return "Player";
  const linky = s.replace(EMAIL, "").replace(LINK, "") !== s;
  if (linky) return "Player";
  return badWord(s) || s.split(/[\s_.-]+/).some(badWord) ? mask(s) : s;
}
