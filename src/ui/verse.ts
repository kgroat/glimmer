import { BRIGHTNESS } from "../content/keepers/index.ts";
import type { Context, Panel } from "./context.ts";
import { el, rebuild, setText, show } from "./dom.ts";
import { runeKey } from "./words.ts";

/** What the star sang, and how much of it the stones are playing. */
export function versePanel({ game }: Context): Panel {
  const notes = el("div", { class: "melody" });
  const progress = el("p", { class: "small muted" });
  const bright = el("p", { class: "small muted" });
  const element = el(
    "section",
    { class: "panel", aria: { label: "the song" } },
    el("p", {}, "the song it sang."),
    notes,
    progress,
    bright,
  );
  return {
    element,
    render() {
      const { verse } = game;
      show(element, game.has("call") && verse !== undefined);
      if (element.hidden || !verse) return;
      const { length } = game.verseMatch;
      rebuild(notes, String(length), () =>
        verse.melody.map((rune, index) => {
          const note = runeKey(rune, true);
          note.classList.toggle("played", index < length);
          return note;
        }),
      );
      setText(
        progress,
        game.canSing
          ? "the stones play all of it."
          : `the stones play ${length} of ${verse.melody.length} notes. ${
              game.state.lattice
                ? "each stone has to touch the one before, on any side."
                : "they have to be in order, with nothing between them."
            }`,
      );
      setText(
        bright,
        `sung now, the verse would be ${BRIGHTNESS[game.brightness - 1]}. it brightens with all the light you gather.`,
      );
    },
  };
}
