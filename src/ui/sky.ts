import { type RuneId, RUNES } from "../content/runes.ts";
import type { Constellation } from "../engine/state.ts";
import { el, rebuild } from "./dom.ts";

/** Dim stars that were always there, if anyone had looked. The same ones every time. */
const DISTANT = Array.from({ length: 46 }, (_, index) => ({
  x: (index * 61.803) % 100,
  y: (index * index * 7.31 + index * 13.7) % 78,
}));

/** Notes sit at their own height, so a verse in the sky can be read like sheet music. */
export function starPlace(slot: number, slots: number, phrase: readonly RuneId[]) {
  const [first = "kel"] = phrase;
  const [note = 60] = RUNES[first].notes;
  return {
    x: 14 + (72 * slot) / Math.max(1, slots - 1),
    y: 24 - (note - 60) * 1.7 + (slot % 2) * 2,
  };
}

/** The night, drawn in CSS. It doesn't exist until the first verse has been sung. */
export function sky(): { element: HTMLElement; render(verses: readonly Constellation[]): void } {
  const element = el("div", { class: "sky", aria: { hidden: "true" } });
  return {
    element,
    render(verses) {
      element.classList.toggle("risen", verses.length > 0);
      rebuild(element, JSON.stringify(verses), () => [
        ...DISTANT.map(({ x, y }) => place(el("i", { class: "distant" }), x, y)),
        ...verses.flatMap((verse) =>
          verse.stars.map(({ slot, phrase }, index) => {
            const { x, y } = starPlace(slot, verse.slots, phrase);
            const star = place(el("i", { class: `risen-star level-${verse.brightness}` }), x, y);
            star.style.setProperty("--order", String(index));
            return star;
          }),
        ),
      ]);
    },
  };
}

function place(star: HTMLElement, x: number, y: number): HTMLElement {
  star.style.left = `${x}%`;
  star.style.top = `${y}%`;
  return star;
}
