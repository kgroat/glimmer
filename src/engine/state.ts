import type { Shape } from "../content/finds.ts";
import type { RuneId } from "../content/runes.ts";

export interface Crystal {
  readonly id: number;
  readonly shape: Shape;
  /** Polishes left before it's clean. */
  grime: number;
  /** Runes carved into it. Empty means blank. */
  phrase: RuneId[];
  /** Carved crystals still sleep until their marks are traced. */
  awake: boolean;
  /** Glimmer it costs to trace the marks it was found with. */
  trace: number;
  /** How many times its marks have been gone over. */
  depth: number;
  /** Light gathered since the pulse last came by. */
  charge: number;
  /** Told once, when the last of the mud comes off. */
  cleanLine: string;
}

export interface LogEntry {
  /** Which Keeper it was said to, counting from 1. */
  readonly keeper: number;
  readonly runes: readonly RuneId[];
}

export interface Constellation {
  readonly verse: number;
  /** 1 to 5. */
  readonly brightness: number;
  /** One star for each crystal that rose, placed where it sat in the row. */
  readonly stars: readonly { readonly slot: number; readonly phrase: readonly RuneId[] }[];
  readonly slots: number;
}

/** Everything one Keeper loses when the verse is sung. */
export interface Run {
  glimmer: number;
  /** All the glimmer this Keeper has ever gathered. Decides how bright the stars are. */
  gathered: number;
  polishes: number;
  beats: number;
  /** Milliseconds into the current beat. */
  beatPhase: number;
  playedMs: number;
  /** How loudly the stones hum along: polishes in time, one after another. */
  hum: number;
  /** The last beat the player polished in time with. */
  keptBeat: number;
  row: Crystal[];
  /** Position in the row the pulse last touched. */
  pulse: number;
  selected: number;
  nextId: number;
  /** How many finds have come out of the riverbed. */
  finds: number;
  /** Story flags, and the beat each one was set on. */
  seen: Record<string, number>;
  /** Beats each unknown rune has been at work. */
  study: Partial<Record<RuneId, number>>;
  /** Marks the star is about to copy onto the next blank crystal. */
  echo: { phrase: RuneId[]; at: number } | null;
  tries: number;
  nextTryMs: number | null;
  /** Recent narration, newest last. The star's words are kept as runes, so they can translate. */
  lines: (string | readonly RuneId[])[];
}

/** Everything that survives. Knowledge is never lost. */
export interface Legacy {
  known: RuneId[];
  /** Phrases that have worked, by key. */
  spells: string[];
  /** Phrases that haven't, by key. */
  fizzles: string[];
  log: LogEntry[];
  notes: { keeper: number; text: string }[];
  /** Notes the player typed, one block per Keeper. */
  margins: Record<number, string>;
  sky: Constellation[];
}

export interface GameState extends Run, Legacy {
  /** Whose life this is, counting from 1. */
  keeper: number;
  /** `waiting` means the next verse isn't written yet. */
  chapter: "playing" | "waiting";
}

export const STONE_ID = 0;

export function newRun(): Run {
  return {
    glimmer: 0,
    gathered: 0,
    polishes: 0,
    beats: 0,
    beatPhase: 0,
    playedMs: 0,
    hum: 0,
    keptBeat: 0,
    row: [
      {
        id: STONE_ID,
        shape: "stone",
        grime: 0,
        phrase: ["kel"],
        awake: false,
        trace: 0,
        depth: 1,
        charge: 0,
        cleanLine: "",
      },
    ],
    pulse: 0,
    selected: STONE_ID,
    nextId: 1,
    finds: 0,
    seen: {},
    study: {},
    echo: null,
    tries: 0,
    nextTryMs: null,
    lines: [],
  };
}

export function newGame(): GameState {
  return {
    ...newRun(),
    keeper: 1,
    chapter: "playing",
    known: [],
    spells: [],
    fizzles: [],
    log: [],
    notes: [],
    margins: {},
    sky: [],
  };
}
