import type { GameState } from "../../engine/state.ts";
import { TUNING } from "../tuning.ts";
import type { Find, Keeper, StoryBeat } from "./types.ts";

const awake = (state: GameState) => state.row.filter((crystal) => crystal.awake).length;

const finds: readonly Find[] = [
  {
    cost: 60,
    line: "a stone, caked in mud. it's lighter than it looks.",
    crystals: [{ shape: "spire", grime: 12, cleanLine: "clean. it has no marks on it at all." }],
  },
  {
    cost: 140,
    line: "a scrap of wool, caught on a branch. much softer than your sleeve.",
    polish: 2,
  },
  {
    cost: 240,
    line: "an empty snail shell. hold it to your ear, and you can hear the pulse coming.",
    hum: 9,
  },
  {
    cost: 500,
    line: "another stone. your thumb finds a groove in the mud.",
    crystals: [
      {
        shape: "shard",
        grime: 18,
        phrase: ["ora", "kel"],
        trace: 200,
        cleanLine: "two marks. you don't know the first one. you know the second.",
      },
    ],
  },
  {
    cost: 3_000,
    line: "a piece of flint with a good edge. marks go deeper for less trouble.",
    deepenCost: 0.7,
  },
  {
    cost: 8_000,
    line: "two stones, stuck together. they come apart with a click.",
    crystals: [
      { shape: "twin-left", grime: 15, cleanLine: "clean, and blank." },
      { shape: "twin-right", grime: 15, cleanLine: "clean, and blank, like its twin." },
    ],
  },
  {
    cost: 14_000,
    line: "a frog. you put it back. it follows you home.",
    flag: "frog",
  },
  {
    cost: 32_000,
    line: "a hollow reed. you tap it against the stones, and the pulse hurries to keep up.",
    beatMs: 820,
  },
  {
    cost: 70_000,
    line: "a stone at the very bottom of the river. it's warm.",
    crystals: [
      {
        shape: "spire",
        grime: 25,
        phrase: ["vin", "kel"],
        cleanLine: "clean, and blank. you blink. there are two marks on it. you didn't carve them.",
      },
    ],
  },
  {
    cost: 150_000,
    line: "a handful of river sand, fine as flour. it finds every scratch.",
    polish: 10,
    polishShare: 0.1,
  },
  {
    cost: 300_000,
    line: "a mirror with no glass. light goes in one side and comes out more of itself.",
    light: 1.5,
  },
  {
    cost: 600_000,
    line: "a stone sitting on top of a rock, in plain sight. it wasn't there yesterday.",
    crystals: [{ shape: "shard", grime: 30, cleanLine: "clean. it was barely dirty." }],
  },
  {
    cost: 1_200_000,
    line: "a drum, or most of one. the pulse likes it.",
    beatMs: 680,
  },
];

const story: readonly StoryBeat[] = [
  { id: "counter", when: (s) => s.polishes >= 15, line: "it catches the light." },
  { id: "tickles", when: (s) => s.polishes >= 34, says: "tickles" },
  {
    id: "mark",
    when: (s) => s.polishes >= 60,
    line: "there is something carved beneath the grime.",
  },
  {
    id: "pulse",
    after: ["traced", 6],
    line: "it keeps time by itself, slow and steady, like something asleep.",
  },
  {
    id: "hum",
    when: (s) => s.hum >= 3,
    line: "the stone hums under your hand, a little louder every time.",
  },
  {
    id: "keep-time",
    after: ["pulse", 6],
    when: (s) => !("hum" in s.seen),
    line: "you could polish in time with the pulse, one stroke for each.",
  },
  {
    id: "same-note",
    after: ["traced", 28],
    when: (s) => !s.known.includes("kel"),
    line: "every time, the same note.",
  },
  {
    id: "notebook",
    after: ["learned:kel", 3],
    line: "you start a notebook, so you won't forget.",
    note: "the stone says one word, over and over. the word is again.",
  },
  { id: "look", after: ["notebook", 4], line: "you've been staring at this stone for a while." },
  {
    // It asks for more as soon as the player keeps time with it. Otherwise, it gets there alone.
    id: "again",
    when: (s) => s.hum >= TUNING.humMax || s.beats >= (s.seen["outside"] ?? Infinity) + 40,
    says: "again",
  },
  {
    id: "deepen",
    after: ["carved", 8],
    line: "the marks could go deeper, if you went over them again.",
  },
  { id: "frog-sits", after: ["frog", 45], says: "frog", note: "frog." },
  {
    id: "order",
    after: ["learned:ora", 10],
    when: (s) => awake(s) >= 3,
    line: "the light runs along the stones in the order you set them down.",
  },
  {
    id: "through",
    when: (s) => s.row.some((crystal) => crystal.depth >= 10),
    line: "the light goes all the way through it now.",
    note: "ten times over the same marks and the light doubles. worth the sore hand.",
  },
];

/** Verse one. Learns everything for the first time. */
export const FINDER: Keeper = {
  name: "the finder",
  quirk: {
    echoCarve: 0.25,
    echoDeepen: 0.08,
    tryEveryMs: 5 * 60_000,
    humFloor: 0,
    polish: 1,
    study: 1,
    trial: 1,
  },
  firstTrace: 50,
  place: {
    arrive: "a riverbed. there are other stones.",
    name: "the riverbed.",
    idle: "cold water, and a great many stones.",
    verb: "search",
    done: "only ordinary stones now. you check a few, to be sure.",
  },
  words: {
    traced: "you follow the groove with a fingertip. the stone wakes.",
    carved: "you scratch the mark into the stone. it wakes, a little surprised.",
    echo: "another stone has the same marks now. you don't remember carving it.",
    notes: {
      echo: "the stones copy me when i'm not looking. i don't mind.",
      "learned:ora": "a second word: more. it goes in front of the thing you want more of.",
      "learned:vin": "a third word: bind. i did not carve it. i would remember.",
      call: "it sang to me. nine notes. i've written them down.",
      ready: "nine notes, in order. i could sing it now. i could also wait, and sing it brighter.",
    },
  },
  finds,
  story,
  verse: {
    melody: ["kel", "ora", "kel", "vin", "kel", "vin", "ora", "kel", "kel"],
    call: "call",
    brightnessBase: 3_500_000,
    gift: "kel",
    singing: ["you sing.", "you never learned the words. you know all the words."],
    sky: ["you look up. you never used to look up.", "there is something there now."],
    closing: [
      "the verse took forty years to sing.",
      "you were humming the last note when you fell asleep.",
    ],
  },
};
