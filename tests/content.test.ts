import { describe, expect, it } from "vitest";
import { FINDS } from "../src/content/finds.ts";
import { MESSAGES } from "../src/content/messages.ts";
import { type RuneId, RUNES, WORKING_RUNES } from "../src/content/runes.ts";
import { FIZZLES, MAX_PHRASE, SPELLS } from "../src/content/spells.ts";
import { SPRITES } from "../src/content/sprites.ts";
import { VERSES } from "../src/content/verses.ts";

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
      ...FINDS.flatMap((find) => [find.line, ...(find.crystals ?? []).map((c) => c.cleanLine)]),
      ...Object.values(MESSAGES).map((message) => message.line),
      ...Object.values(SPELLS).map((spell) => spell.effect),
      ...Object.values(FIZZLES),
      ...VERSES.flatMap((verse) => [...verse.singing, ...verse.sky, ...verse.closing]),
    ];
    for (const line of lines) expect(line).toMatch(/^[a-z .,':"?-]+$/);
  });

  it("has the star sing the same melody the row has to play", () => {
    const call: readonly RuneId[] = MESSAGES.call.runes;
    expect(call).toEqual([...VERSES[0]!.melody, "theodora"]);
  });
});
