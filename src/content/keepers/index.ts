import type { Message } from "../messages.ts";
import { CHILD } from "./child.ts";
import { FINDER } from "./finder.ts";
import { SCHOLAR } from "./scholar.ts";
import type { Keeper } from "./types.ts";

export type * from "./types.ts";

/** One verse each, in order. The game rests after the last one that's written. */
export const KEEPERS: readonly Keeper[] = [FINDER, CHILD, SCHOLAR];

/** Whose handwriting is in the notebook, including the ones who haven't come yet. */
export const KEEPER_NAMES = ["the finder", "the child", "the scholar", "the cat", "you"] as const;

/** The next Keeper finds the stone, and the star says something. Starts with the second Keeper. */
export const ARRIVALS: readonly {
  readonly lines: readonly string[];
  readonly says: Message;
}[] = [
  {
    lines: ["a dull stone.", "a small hand picks it up. someone is humming."],
    says: {
      runes: ["kel", "theodora"],
      line: "the stone flickers, just once, as if it were asking.",
    },
  },
  {
    lines: ["a dull stone.", "someone blows the dust off it, and writes that down."],
    says: {
      runes: ["small", "?"],
      line: "it flickers, and waits for someone to hum.",
    },
  },
  {
    lines: ["a dull stone.", "something small and heavy sits down on it, and stays."],
    says: {
      runes: ["warm", "?"],
      line: "it flickers. nobody has ever sat on it before.",
    },
  },
];

/** How bright a verse's stars are, from least to most. */
export const BRIGHTNESS = ["faint", "clear", "bright", "brilliant", "blinding"] as const;
