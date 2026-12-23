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
];
