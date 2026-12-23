import { readAloud, type RuneId, RUNES, WORKING_RUNES } from "../content/runes.ts";
import { SPELLS } from "../content/spells.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, rebuild, setText, show } from "./dom.ts";
import { glyph } from "./pixels.ts";

const KEEPERS = ["the finder", "the child", "the scholar", "the cat", "you"];

const runesOf = (key: string): RuneId[] => key.split(" ") as RuneId[];

/** Everything worth remembering. It's the one thing every Keeper hands to the next. */
export function notebook({ game, refresh }: Context): Panel {
  let open = false;
  let read = game.state.spells.length + game.state.notes.length;
  const toggle = button("notebook", () => {
    open = !open;
    refresh();
  });
  const marks = el("div");
  const spells = el("div");
  const failures = el("div");
  const notes = el("div");
  const margin = el("textarea", {
    rows: 3,
    placeholder: "write something for whoever comes next.",
    aria: { label: "your own notes" },
    oninput: () => {
      game.state.margins[game.state.keeper] = margin.value;
    },
  });
  margin.value = game.state.margins[game.state.keeper] ?? "";
  const pages = el("div", { class: "pages" }, marks, spells, failures, notes, margin);
  const element = el("section", { class: "panel" }, toggle, pages);

  const spellLine = (key: string) =>
    el(
      "div",
      { class: "entry" },
      el("span", { class: "marks" }, ...runesOf(key).map((rune) => glyph(rune, true))),
      el(
        "p",
        { class: "small" },
        `${readAloud(runesOf(key))}. `,
        el("span", { class: "muted" }, SPELLS[key]?.effect ?? ""),
      ),
    );

  return {
    element,
    render() {
      const { state } = game;
      show(element, game.has("notebook") || state.keeper > 1);
      if (element.hidden) return;
      const written = state.spells.length + state.notes.length;
      if (open) read = written;
      setText(toggle, open ? "close the notebook" : written > read ? "notebook *" : "notebook");
      toggle.setAttribute("aria-expanded", String(open));
      show(pages, open);
      if (!open) return;

      const known = WORKING_RUNES.filter((rune) => state.known.includes(rune));
      rebuild(marks, known.join(), () => [
        el("p", { class: "heading" }, "marks"),
        ...known.map((rune) =>
          el(
            "div",
            { class: "entry" },
            el("span", { class: "marks" }, glyph(rune, true)),
            el("p", { class: "small" }, `${rune}. ${RUNES[rune].means}.`),
          ),
        ),
      ]);
      rebuild(spells, state.spells.join(), () => [
        el("p", { class: "heading" }, "what they do together"),
        ...state.spells.map(spellLine),
      ]);
      show(failures, state.fizzles.length > 0);
      rebuild(failures, state.fizzles.join(), () => [
        el("p", { class: "heading" }, "nonsense, so far"),
        el(
          "p",
          { class: "small muted" },
          `${state.fizzles.map((key) => readAloud(runesOf(key))).join(". ")}.`,
        ),
      ]);
      rebuild(notes, String(state.notes.length), () =>
        KEEPERS.flatMap((keeper, index) => {
          const theirs = state.notes.filter((note) => note.keeper === index + 1);
          if (theirs.length === 0) return [];
          return [
            el("p", { class: "heading" }, `${keeper}'s notes`),
            ...theirs.map((note) => el("p", { class: "small muted" }, note.text)),
          ];
        }),
      );
    },
  };
}
