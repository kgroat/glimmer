import type { RuneId, Word } from "./runes.ts";

/**
 * Everything the star says. Messages are saved to the log by their runes, so a line the player
 * couldn't read will translate itself later.
 *
 * Voice: lowercase, short, fond and curious. Never menacing.
 */
export interface Message {
  readonly runes: readonly Word[];
  /** A glimpse is grey, silent and gone in a moment. The player isn't sure they saw it. */
  readonly glimpse?: boolean;
  /** The line of narration that goes with it. */
  readonly line: string;
}

export const MESSAGES = {
  /** The very first thing it ever says, signed. Readable many hours from now. */
  tickles: {
    runes: ["that", "tickle", "theodora"],
    glimpse: true,
    line: "for a moment, you thought you saw something.",
  },
  again: {
    runes: ["kel", "kel", "kel", "kel"],
    line: "the stone flickers, quick and bright.",
  },
  /** The same two marks as the very first message, for anyone who was watching closely. */
  frog: {
    runes: ["that", "tickle"],
    line: "the frog has found the warmest stone, and sits on it.",
  },
  /** The star sings verse one to the player. Its runes must match the verse, plus the signature. */
  call: {
    runes: ["kel", "ora", "kel", "vin", "kel", "vin", "ora", "kel", "kel", "theodora"],
    line: "every stone goes quiet at once. then, very softly, one of them sings.",
  },
  /** The first time it notices that somebody is there. */
  you: {
    runes: ["you"],
    line: "every stone lights up with the same mark. wherever you stand, it's facing you.",
  },
  small: {
    runes: ["small"],
    line: "it thinks about that. then it makes one mark, as little as it can.",
  },
  /** Played for comedy. The last mark can't be read yet. */
  greedy: {
    runes: ["ora", "ora", "ora", "ora", "na"],
    line: "the stone gets carried away.",
  },
  /** The very first message again, this time for somebody who's about to understand it. */
  wriggle: {
    runes: ["that", "tickle"],
    line: "you polish the first stone the way you always do. it wriggles.",
  },
  /** Said to the Scholar, who has never met it. Mostly it isn't talking to the Scholar. */
  youAgain: {
    runes: ["you", "kel", "?"],
    line: "it looks at you for a long moment. it seems to be looking slightly past you.",
  },
  /** What it thinks of the Scholar's humming. It takes them most of the verse to read it. */
  critic: {
    runes: ["small", "one", "hum", "better"],
    line: "the stones listen, all the way to the end. then they write something down, together.",
  },
  one: {
    runes: ["one", "kel", "one"],
    line: "it lights a single stone, and makes a mark. then it lights another.",
  },
  /** After the first crack. */
  ow: {
    runes: ["that", "na", "tickle"],
    line: "the stone beside it writes something, a little stiffly.",
  },
  better: {
    runes: ["better"],
    line: "all the way across the map, the stones stretch.",
  },
  library: {
    runes: ["mo", "mo"],
    line: "you've been reading aloud. the stones would like to remind you where you are.",
  },
  book: {
    runes: ["book", "one"],
    line: "it has noticed the shelves. it has noticed you, in front of them.",
  },
  /** The Finder, remembered. Again is what being polished sounds like. */
  first: {
    runes: ["first", "one", "kel", "kel", "kel", "ael"],
    line: "it turns itself down low, the way people do before a story.",
  },
  /** What it remembers about the sky. */
  others: {
    runes: ["lir", "one", "kel", "one", "kel", "one", "ael"],
    line: "your lamp goes out. every stone on the map writes at once, and none of it is about here.",
  },
  /** Verse two. */
  lullaby: {
    runes: [
      "sul",
      "kel",
      "ora",
      "kel",
      "lir",
      "kel",
      "na",
      "vin",
      "vin",
      "ora",
      "sul",
      "kel",
      "theodora",
    ],
    line: "the quilt goes dark. then it sings, the way you'd sing to something asleep.",
  },
  /** Verse three. The end of verse one and the start of verse two are both in it. */
  lesson: {
    runes: [
      "mo",
      "kel",
      "ith",
      "vin",
      "ora",
      "kel",
      "sul",
      "kel",
      "ora",
      "kel",
      "ith",
      "na",
      "vin",
      "lir",
      "kel",
      "theodora",
    ],
    line: "the map goes dark. it sings, and leaves gaps, as if other people were meant to come in.",
  },
} as const satisfies Record<string, Message>;

export type MessageId = keyof typeof MESSAGES;

/** Narration for the star's own attempts at spells. */
export const TRY_LINES = [
  "the stone is trying something.",
  "marks come and go on the stone, like a child practicing letters.",
  "the stone flickers, and seems pleased with itself.",
  "something is being worked out, slowly, in light.",
];

/** Attempts that mean nothing. Each needs its runes to be known before the star will try it. */
export const MISTAKES: readonly (readonly RuneId[])[] = [
  ["ora", "ora", "ora"],
  ["kel", "ora"],
  ["vin", "vin"],
  ["ora", "ora", "ora", "ora", "vin"],
  ["kel", "vin", "kel", "vin"],
  ["sul", "sul", "sul"],
  ["lir", "ora", "lir"],
  ["na", "kel", "na"],
  ["na", "na", "na", "ora"],
  ["kel", "kel", "na", "kel"],
  ["sul", "ora", "ora"],
  ["lir", "lir", "lir", "sul"],
  ["vin", "na", "vin"],
  ["ith", "ith"],
  ["mo", "ith", "mo"],
  ["ith", "na", "ith"],
  ["mo", "mo", "na", "mo"],
  ["ora", "ora", "mo", "mo"],
];
