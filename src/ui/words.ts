import { type RuneId, RUNES } from "../content/runes.ts";
import { el } from "./dom.ts";
import { glyph } from "./pixels.ts";

/** The star's words: runes the player knows as text, the rest as raw glyphs. */
export function words(runes: readonly RuneId[], known: readonly RuneId[]): HTMLElement[] {
  return runes.map((rune) =>
    known.includes(rune)
      ? el("span", { class: "word" }, RUNES[rune].means)
      : el("span", { class: "word" }, glyph(rune, false)),
  );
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
