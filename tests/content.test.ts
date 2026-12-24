import { describe, expect, it } from "vitest";
import { chordHints, CHORDS } from "../src/content/chords.ts";
import { HINTS, runesOf, spellOf } from "../src/content/grammar.ts";
import { ARRIVALS, KEEPERS } from "../src/content/keepers/index.ts";
import { LEARNING, LINES } from "../src/content/lines.ts";
import { MESSAGES } from "../src/content/messages.ts";
import { RUNES, WORKING_RUNES } from "../src/content/runes.ts";
import { FIZZLE_FALLBACKS, FIZZLES, SPELLS } from "../src/content/spells.ts";
import { CRACK, SPRITES } from "../src/content/sprites.ts";

const rowsOf = (drawing: string) => drawing.trim().split(/\s+/);

describe("drawings", () => {
  it.each(Object.entries(RUNES))("%s is a 15×15 glyph", (_, { glyph }) => {
    const rows = rowsOf(glyph);
    expect(rows).toHaveLength(15);
    for (const row of rows) expect(row).toMatch(/^[.#]{15}$/);
  });

  it.each(Object.entries(SPRITES))("%s is a 16×18 sprite", (_, sprite) => {
    const rows = rowsOf(sprite);
    expect(rows).toHaveLength(18);
    for (const row of rows) expect(row).toMatch(/^[.ohbsc]{16}$/);
  });

  it("has a crack that fits over any sprite", () => {
    const rows = rowsOf(CRACK);
    expect(rows).toHaveLength(18);
    for (const row of rows) expect(row).toMatch(/^[.#]{16}$/);
  });

  it("gives every rune a glyph of its own", () => {
    const glyphs = Object.values(RUNES).map(({ glyph }) => rowsOf(glyph).join());
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});

describe("writing", () => {
  it("gives every phrase of one or two marks a result or a joke", () => {
    const singles = WORKING_RUNES.map((rune) => [rune]);
    const pairs = WORKING_RUNES.flatMap((a) => WORKING_RUNES.map((b) => [a, b]));
    for (const phrase of [...singles, ...pairs]) {
      const key = phrase.join(" ");
      expect(key in SPELLS || key in FIZZLES, key).toBe(true);
      expect(key in SPELLS && key in FIZZLES, key).toBe(false);
    }
  });

  it("only ever hints at spells that work", () => {
    for (const key of HINTS) expect(spellOf(runesOf(key)), key).toBeDefined();
    for (const key of Object.keys(FIZZLES)) expect(spellOf(runesOf(key)), key).toBeUndefined();
  });

  it("is always lowercase, with no characters the font can't draw", () => {
    const lines = [
      ...KEEPERS.flatMap(({ finds, story, questions, memories, verse, words, place }) => [
        ...finds.flatMap((find) => [find.line, ...(find.crystals ?? []).map((c) => c.cleanLine)]),
        ...story.flatMap(({ line, note }) => [line, note]),
        ...Object.values(questions ?? {}).flatMap(({ line, meaning, answers }) => [
          line,
          meaning,
          ...answers.flatMap((answer) => [answer.label, answer.line]),
        ]),
        ...[...verse.singing, ...verse.sky, ...verse.closing],
        ...Object.values(memories ?? {}).flatMap(({ lines, unanswered }) => [...lines, unanswered]),
        ...[words.traced, words.carved, words.echo, words.cracked, ...Object.values(words.notes)],
        ...[place.arrive, place.name, place.idle, place.verb, place.done],
        ...(place.reach ? [...place.reach.arriving, place.reach.grown, place.reach.nothing] : []),
      ]),
      ...ARRIVALS.flatMap(({ lines, says }) => [...lines, says.line]),
      ...Object.values(MESSAGES).map((message) => message.line),
      ...Object.values(SPELLS).map((spell) => spell.effect),
      ...Object.values(CHORDS).map((chord) => chord.effect),
      ...Object.values(FIZZLES),
      ...FIZZLE_FALLBACKS,
      ...Object.values(LEARNING),
      ...Object.values(LINES).filter((line) => typeof line === "string"),
      ...Object.values(CHORDS).flatMap(({ runes }) => chordHints(runes)),
    ].filter((line) => line !== undefined);
    expect(lines.length).toBeGreaterThan(200);
    for (const line of lines) expect(line).toMatch(/^[a-z .,':"?-]+$/);
  });

  it.each(KEEPERS)("has the star sing the same melody the stones have to play: $name", (keeper) => {
    const { melody, call } = keeper.verse;
    expect(MESSAGES[call].runes).toEqual([...melody, "theodora"]);
  });

  it.each(KEEPERS)(
    "asks only questions that exist, about runes that get taught: $name",
    (keeper) => {
      const { story, questions = {} } = keeper;
      const asked = story.flatMap(({ asks }) => asks ?? []);
      expect(asked.toSorted()).toEqual(Object.keys(questions).toSorted());
    },
  );

  it("remembers every answer an earlier Keeper could have given", () => {
    for (const [index, { story, memories = {} }] of KEEPERS.entries()) {
      const recalled = story.flatMap(({ recalls }) => recalls ?? []);
      expect(recalled.toSorted()).toEqual(Object.keys(memories).toSorted());
      const asked = Object.assign({}, ...KEEPERS.slice(0, index).map((k) => k.questions ?? {}));
      for (const [id, { lines }] of Object.entries(memories)) {
        expect(lines, id).toHaveLength(asked[id].answers.length);
      }
    }
  });

  it("only waits for things that happen", () => {
    for (const { story, finds, questions = {} } of KEEPERS) {
      const flags = new Set([
        ...story.map(({ id }) => id),
        ...finds.flatMap(({ flag }) => flag ?? []),
        ...Object.keys(questions).map((id) => `answered:${id}`),
        ...Object.keys(RUNES).map((rune) => `learned:${rune}`),
        ...["traced", "carved", "outside", "cracked", "mended", "call"],
      ]);
      for (const { id, after } of story) if (after) expect(flags, id).toContain(after[0]);
    }
  });

  it("has somebody waiting to pick the stone up after every verse", () => {
    expect(ARRIVALS).toHaveLength(KEEPERS.length);
  });
});
