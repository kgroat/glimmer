import { type RuneId, RUNES } from "../content/runes.ts";
import type { Constellation } from "../engine/state.ts";
import { el } from "./dom.ts";

/** Dim stars that were always there, if anyone had looked. The same ones every time. */
const DISTANT = Array.from({ length: 46 }, (_, index) => ({
  x: (index * 61.803) % 100,
  y: (index * index * 7.31 + index * 13.7) % 78,
}));

/**
 * Where a crystal belongs in the sky, as a percentage of the screen. Verse one was a row, so its
 * notes sit at their own height, like sheet music. Later verses keep the shape of their lattice,
 * each one below the last.
 */
export function starPlace(
  { slots, rows = 1, verse }: Pick<Constellation, "slots" | "rows" | "verse">,
  slot: number,
  phrase: readonly RuneId[],
) {
  const [first = "kel"] = phrase;
  const [note = 60] = RUNES[first].notes;
  if (rows === 1) {
    return {
      x: 14 + (72 * slot) / Math.max(1, slots - 1),
      y: 24 - (note - 60) * 1.7 + (slot % 2) * 2,
    };
  }
  const columns = slots / rows;
  const column = slot % columns;
  const row = Math.floor(slot / columns);
  return {
    x: 24 + (52 * column) / Math.max(1, columns - 1) + (row % 2) * 4 - 2,
    y:
      30 +
      (verse - 2) * 20 +
      ((verse > 2 ? 14 : 17) * row) / Math.max(1, rows - 1) -
      (note - 60) * 0.12 +
      (column % 2) * 1.5,
  };
}

/** The night, drawn in CSS. It doesn't exist until the first verse has been sung. */
export function sky(): { element: HTMLElement; render(verses: readonly Constellation[]): void } {
  const distant = DISTANT.map(({ x, y }) => put(el("i", { class: "distant" }), x, y));
  const risen = el("div", { class: "risen-stars" });
  const element = el("div", { class: "sky", aria: { hidden: "true" } }, ...distant, risen);
  /** Each verse is drawn once, so the old ones hold still while a new one arrives. */
  const drawn = new Map<string, HTMLElement>();

  const draw = (verse: Constellation): HTMLElement => {
    const stars = verse.stars.map(({ slot, phrase }, index) => {
      const { x, y } = starPlace(verse, slot, phrase);
      const star = put(el("i", { class: `risen-star level-${verse.brightness}` }), x, y);
      star.style.setProperty("--order", String(index));
      return star;
    });
    return el("div", {}, ...stars);
  };

  return {
    element,
    render(verses) {
      element.classList.toggle("risen", verses.length > 0);
      const groups = verses.map((verse) => {
        const key = JSON.stringify(verse);
        const group = drawn.get(key) ?? draw(verse);
        drawn.set(key, group);
        return group;
      });
      for (const old of [...risen.children]) {
        if (!groups.includes(old as HTMLElement)) old.remove();
      }
      for (const group of groups) if (group.parentElement !== risen) risen.append(group);
    },
  };
}

function put(star: HTMLElement, x: number, y: number): HTMLElement {
  star.style.left = `${x}%`;
  star.style.top = `${y}%`;
  return star;
}
