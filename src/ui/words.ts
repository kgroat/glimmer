import { type RuneId, RUNES, type Word } from "../content/runes.ts";
import { el } from "./dom.ts";
import { glyph } from "./pixels.ts";

/** The star's words: runes the player knows as text, the rest as raw glyphs. */
export function words(line: readonly Word[], known: readonly RuneId[]): HTMLElement[] {
  return line.map((word) => {
    if (word === "?") return el("span", { class: "word asking" }, "?");
    return known.includes(word)
      ? el("span", { class: "word" }, RUNES[word].means)
      : el("span", { class: "word" }, glyph(word, false));
  });
}

/** Runes with what they mean underneath, for places that teach. */
export function runeKey(rune: RuneId, known: boolean): HTMLElement {
  return el(
    "span",
    { class: "rune" },
    glyph(rune, known),
    el("span", { class: "rune-name" }, known ? RUNES[rune].means : "?"),
  );
}
