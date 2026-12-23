import type { RuneId } from "./runes.ts";

/** What turns up in the riverbed, in order. The player never sees what's next, only what it costs. */
export interface Find {
  readonly cost: number;
  readonly line: string;
  readonly crystals?: readonly FoundCrystal[];
  /** Adds to the glimmer in every polish. */
  readonly polish?: number;
  /** Adds this share of a beat's light to every polish. */
  readonly polishShare?: number;
  /** New limit on how loud the hum gets when the player polishes in time. */
  readonly hum?: number;
  /** New length of a beat, in milliseconds. */
  readonly beatMs?: number;
  /** Multiplies all the light the stones give. */
  readonly light?: number;
  /** Multiplies what it costs to go over a stone's marks. */
  readonly deepenCost?: number;
  /** A story flag, for finds that start something. */
  readonly flag?: string;
}

export interface FoundCrystal {
  readonly shape: Shape;
  /** Polishes it takes to clean. */
  readonly grime: number;
  /** Marks waiting under the mud. */
  readonly phrase?: readonly RuneId[];
  /** Glimmer it costs to trace those marks. Without it, they're already awake. */
  readonly trace?: number;
  readonly cleanLine: string;
}

export type Shape = "stone" | "spire" | "shard" | "twin-left" | "twin-right";

export const FINDS: readonly Find[] = [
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

/** Shown once there's nothing left to find. */
export const FINDS_DONE = "only ordinary stones now. you check a few, to be sure.";
