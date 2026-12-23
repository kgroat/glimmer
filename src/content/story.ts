import type { GameState } from "../engine/state.ts";
import type { MessageId } from "./messages.ts";
import type { RuneId } from "./runes.ts";
import { TUNING } from "./tuning.ts";

/**
 * Moments that happen by themselves, once per Keeper. Each one leaves a flag behind, and the
 * interface uses those flags to decide what the player has earned the right to see.
 */
export interface StoryBeat {
  readonly id: string;
  /** Wait this many beats after another flag was set. */
  readonly after?: readonly [flag: string, beats: number];
  readonly when?: (state: GameState) => boolean;
  readonly line?: string;
  readonly says?: MessageId;
  /** Something the Keeper writes in the notebook. */
  readonly note?: string;
}

const awake = (state: GameState) => state.row.filter((crystal) => crystal.awake).length;

export const STORY: readonly StoryBeat[] = [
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
    when: (s) => s.hum >= TUNING.humMax || s.beats >= (s.seen["riverbed"] ?? Infinity) + 40,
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

/** What the player understands when a rune's meaning comes clear. */
export const LEARNING: Partial<Record<RuneId, string>> = {
  kel: "you understand the mark now. it says: again.",
  ora: "that stone always gives a little extra. the first mark says: more.",
  vin: "the stones on either side are brighter than they should be. the new mark says: bind.",
};

export const LINES = {
  begin: "a dull stone.",
  traced: "you follow the groove with a fingertip. the stone wakes.",
  tracedAgain: "you follow the marks, and the stone wakes.",
  riverbed: "a riverbed. there are other stones.",
  carved: "you scratch the mark into the stone. it wakes, a little surprised.",
  echoFirst: "another stone has the same marks now. you don't remember carving it.",
  echoCarve: "another stone has copied your marks.",
  echoDeepen: "another stone goes over its own marks, just like you did.",
  ready: "the stones are in the right order. you can feel it in your teeth.",
  away: (glimmer: string) => `while you were gone, the stones gathered ${glimmer} glimmer.`,
  asleep: "then, with no one to keep them awake, they slept.",
} as const;

export const NOTES = {
  echo: "the stones copy me when i'm not looking. i don't mind.",
  "learned:ora": "a second word: more. it goes in front of the thing you want more of.",
  "learned:vin": "a third word: bind. i did not carve it. i would remember.",
  call: "it sang to me. nine notes. i've written them down.",
  ready: "nine notes, in order. i could sing it now. i could also wait, and sing it brighter.",
} as const;
