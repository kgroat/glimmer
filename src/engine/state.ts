import type { ChordId } from "../content/chords.ts";
import type { Shape } from "../content/keepers/types.ts";
import type { RuneId, Word } from "../content/runes.ts";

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
  /** For crystals that burst: the beat they've rested until. */
  restUntil: number;
  /** For crystals that feed themselves: how many times over they've grown. */
  swell: number;
  /** How close it is to cracking, from 0 to 1. */
  strain: number;
  /** A cracked crystal is dark and silent until it's mended. It keeps its marks and its depth. */
  cracked: boolean;
  /** Told once, when the last of the mud comes off. */
  cleanLine: string;
}

/** A line of the story: narration, or something the star wrote. */
export type Line = string | readonly Word[];

export interface LogEntry {
  /** Which Keeper it was said to, counting from 1. */
  readonly keeper: number;
  readonly runes: readonly Word[];
}

export interface Constellation {
  readonly verse: number;
  /** 1 to 5. */
  readonly brightness: number;
  /** One star for each crystal that rose, placed where it sat. */
  readonly stars: readonly { readonly slot: number; readonly phrase: readonly RuneId[] }[];
  readonly slots: number;
  /** How many rows the slots were in. Verse one only ever had one. */
  readonly rows?: number;
}

/** Squares for stones to sit on, a row at a time. Each holds the id of a crystal, or nothing. */
export interface Lattice {
  readonly columns: number;
  readonly rows: number;
  readonly cells: (number | null)[];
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
  /** Every stone, in the order the player keeps them. */
  row: Crystal[];
  /** Where the stones sit, once there's something to set them out on. */
  lattice: Lattice | null;
  /** The column the pulse last touched. In a row, every stone is a column. */
  pulse: number;
  selected: number;
  nextId: number;
  /** How many finds this Keeper has made. */
  finds: number;
  /** Light being kept, waiting to be let go. */
  kept: number;
  /** Progress toward the next thing the lattice reaches, and how many it has reached so far. */
  reach: number;
  reached: number;
  /** How many stones have cracked. */
  cracks: number;
  /** The last thing the player carved that worked. */
  carving: RuneId[];
  /** The beat the star got carried away on, if it still is. */
  surgeFrom: number | null;
  /** What the star has asked and is waiting to hear about. */
  question: string | null;
  /** Story flags, and the beat each one was set on. */
  seen: Record<string, number>;
  /** Beats each unknown rune has been at work. */
  study: Partial<Record<RuneId, number>>;
  /** Marks the star is about to copy onto the next blank crystal. */
  echo: { phrase: RuneId[]; at: number } | null;
  tries: number;
  nextTryMs: number | null;
  /** Recent narration, newest last. The star's words are kept as runes, so they can translate. */
  lines: Line[];
}

/** Everything that survives. Knowledge is never lost. */
export interface Legacy {
  known: RuneId[];
  /** Phrases that have worked, by key. */
  spells: string[];
  /** Phrases that haven't, by key. */
  fizzles: string[];
  /** Harmonies heard so far. */
  chords: ChordId[];
  /** Which answer each question got. The star remembers. */
  answers: Record<string, number>;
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
        restUntil: 0,
        swell: 1,
        strain: 0,
        cracked: false,
        cleanLine: "",
      },
    ],
    lattice: null,
    pulse: 0,
    selected: STONE_ID,
    nextId: 1,
    finds: 0,
    kept: 0,
    reach: 0,
    reached: 0,
    cracks: 0,
    carving: [],
    surgeFrom: null,
    question: null,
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
    chords: [],
    answers: {},
    log: [],
    notes: [],
    margins: {},
    sky: [],
  };
}
