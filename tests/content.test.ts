import { describe, expect, it } from "vitest";
import { CHORD_HINTS, CHORDS } from "../src/content/chords.ts";
import { ARRIVALS, KEEPERS } from "../src/content/keepers/index.ts";
import { ARRIVING_STONES, LEARNING, LINES } from "../src/content/lines.ts";
import { MESSAGES } from "../src/content/messages.ts";
import { RUNES, WORKING_RUNES } from "../src/content/runes.ts";
import { FIZZLES, MAX_PHRASE, SPELLS } from "../src/content/spells.ts";
import { SPRITES } from "../src/content/sprites.ts";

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
});

describe("writing", () => {
  it("gives every phrase the player can carve a result or a joke", () => {
    const singles = WORKING_RUNES.map((rune) => [rune]);
    const pairs = WORKING_RUNES.flatMap((a) => WORKING_RUNES.map((b) => [a, b]));
    expect(MAX_PHRASE).toBe(2);
    for (const phrase of [...singles, ...pairs]) {
      const key = phrase.join(" ");
      expect(key in SPELLS || key in FIZZLES, key).toBe(true);
      expect(key in SPELLS && key in FIZZLES, key).toBe(false);
    }
  });

  it("is always lowercase, with no characters the font can't draw", () => {
    const lines = [
      ...KEEPERS.flatMap(({ finds, story, questions, verse, words, place }) => [
        ...finds.flatMap((find) => [find.line, ...(find.crystals ?? []).map((c) => c.cleanLine)]),
        ...story.flatMap(({ line, note }) => [line, note]),
        ...Object.values(questions ?? {}).flatMap(({ line, meaning, answers }) => [
          line,
          meaning,
          ...answers.flatMap((answer) => [answer.label, answer.line]),
        ]),
        ...[...verse.singing, ...verse.sky, ...verse.closing],
        ...[words.traced, words.carved, words.echo, ...Object.values(words.notes)],
        ...Object.values(place),
      ]),
      ...ARRIVALS.flatMap(({ lines, says }) => [...lines, says.line]),
      ...Object.values(MESSAGES).map((message) => message.line),
      ...Object.values(SPELLS).map((spell) => spell.effect),
      ...Object.values(CHORDS).map((chord) => chord.effect),
      ...Object.values(FIZZLES),
      ...Object.values(LEARNING),
      ...Object.values(LINES).filter((line) => typeof line === "string"),
      ...CHORD_HINTS,
      ...ARRIVING_STONES,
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
});
