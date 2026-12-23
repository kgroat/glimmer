/**
 * The star's language. Each rune is a word, a note and (if it works) a mechanic.
 *
 * Glyphs are drawn on a 15×15 grid: `#` is lit, anything else is empty.
 */
export interface Rune {
  /** What the player calls it once learned. */
  readonly means: string;
  /**
   * - `working`: can be carved, and does something.
   * - `story`: only ever appears in the star's messages.
   * - `name`: the star's own name. It never translates before the farewell.
   */
  readonly kind: "working" | "story" | "name";
  /** MIDI notes, played in order. Every working rune has exactly one. */
  readonly notes: readonly number[];
  /** Glimmer it costs to carve. */
  readonly cost: number;
  readonly glyph: string;
}

const C4 = 60;
const D4 = 62;
const E4 = 64;
const G4 = 67;
const A4 = 69;
const C5 = 72;
const D5 = 74;

export const RUNES = {
  kel: {
    means: "again",
    kind: "working",
    notes: [C4],
    cost: 30,
    glyph: `
      ...............
      .############..
      .############..
      .##........##..
      .##........##..
      .##..####..##..
      .##..####..##..
      .##..##....##..
      .##..##....##..
      .##..########..
      .##..########..
      .##............
      .##............
      .############..
      .############..`,
  },
  ora: {
    means: "more",
    kind: "working",
    notes: [E4],
    cost: 150,
    glyph: `
      ......##.......
      ......##.......
      .##...##...##..
      .##...##...##..
      ..##..##..##...
      ...##.##.##....
      ....######.....
      .....####......
      ..##..##..##...
      ...##.##.##....
      ....######.....
      .....####......
      ......##.......
      ......##.......
      ......##.......`,
  },
  vin: {
    means: "bind",
    kind: "working",
    notes: [G4],
    cost: 800,
    glyph: `
      .##........##..
      .##........##..
      .###......###..
      .####....####..
      .##.##..##.##..
      .##..####..##..
      .##...##...##..
      .##...##...##..
      .##..####..##..
      .##.##..##.##..
      .####....####..
      .###......###..
      .##........##..
      .##........##..
      ...............`,
  },
  that: {
    means: "that",
    kind: "story",
    notes: [D4],
    cost: 0,
    glyph: `
      ...............
      .##............
      .##............
      .##.......##...
      .##......###...
      .##.....###....
      .##....###.....
      .########......
      .#######.......
      ...............
      .....##........
      .....##........
      ...............
      ...............
      ...............`,
  },
  tickle: {
    means: "tickles",
    kind: "story",
    notes: [A4],
    cost: 0,
    glyph: `
      ...............
      ...##....##....
      ...##....##....
      ...............
      .##....##....##
      .###..####..###
      ..##.##..##.##.
      ..####....####.
      ...##......##..
      ...............
      ......##.......
      ......##.......
      ...............
      ...............
      ...............`,
  },
  theodora: {
    means: "theodora",
    kind: "name",
    notes: [G4, A4, D5, C5],
    cost: 0,
    glyph: `
      .......#.......
      ......###......
      ......###......
      ..#...###...#..
      .....#####.....
      ....##...##....
      .#####...#####.
      ######...######
      .#####...#####.
      ....##...##....
      .....#####.....
      ..#...###...#..
      ......###......
      ......###......
      .......#.......`,
  },
} as const satisfies Record<string, Rune>;

export type RuneId = keyof typeof RUNES;

/** Runes the player can carve, in the order they're learned. */
export const WORKING_RUNES = (Object.keys(RUNES) as RuneId[]).filter(
  (id) => RUNES[id].kind === "working",
);

/** Phrases are stored and compared as `"ora kel"`. */
export const phraseKey = (phrase: readonly RuneId[]): string => phrase.join(" ");

export const readAloud = (phrase: readonly RuneId[]): string =>
  phrase.map((rune) => RUNES[rune].means).join(" ");
