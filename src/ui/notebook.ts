import { type Chord, CHORDS } from "../content/chords.ts";
import { KEEPER_NAMES } from "../content/keepers/index.ts";
import { readAloud, type RuneId, RUNES, WORKING_RUNES } from "../content/runes.ts";
import { SPELLS } from "../content/spells.ts";
import type { LogEntry } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, rebuild, setText, show } from "./dom.ts";
import { glyph } from "./pixels.ts";
import { words } from "./words.ts";

const PAGES = ["marks", "spells", "notes", "the back"] as const;
type Page = (typeof PAGES)[number];

const runesOf = (key: string): RuneId[] => key.split(" ") as RuneId[];

/** Everything worth remembering. It's the one thing every Keeper hands to the next. */
export function notebook({ game, refresh }: Context): Panel {
  const { state } = game;
  let open = false;
  let page: Page = "marks";
  /** Star messages in the back can be read once somebody has noticed them. */
  const hasBack = () => game.has("log") || state.answers["who"] !== undefined;
  const written = () =>
    state.spells.length +
    state.notes.length +
    state.chords.length +
    (hasBack() ? state.known.length : 0);
  let read = written();
  /** What the player knew when they last looked at the back, to show which lines have changed. */
  let knownThen: readonly RuneId[] = [...state.known];

  /** Leaving the back page counts as having read it. */
  const leave = () => {
    if (open && page === "the back") knownThen = [...state.known];
  };

  const toggle = button("notebook", () => {
    leave();
    open = !open;
    refresh();
  });
  const tabs = PAGES.map((name) =>
    button(
      name,
      () => {
        leave();
        page = name;
        refresh();
      },
      "small tab",
    ),
  );

  const marks = el("div");
  const spells = el("div");
  const back = el("div");
  const notes = el("div");
  const margin = el("textarea", {
    rows: 3,
    placeholder: "write something for whoever comes next.",
    aria: { label: "your own notes" },
    oninput: () => {
      state.margins[state.keeper] = margin.value;
    },
  });
  margin.value = state.margins[state.keeper] ?? "";
  const bodies: Record<Page, HTMLElement> = {
    marks,
    spells,
    notes: el("div", {}, notes, margin),
    "the back": back,
  };
  const pages = el(
    "div",
    { class: "pages" },
    el("div", { class: "actions small tabs" }, ...tabs),
    ...Object.values(bodies),
  );
  const element = el("section", { class: "panel notebook" }, toggle, pages);

  const entry = (runes: readonly RuneId[], text: string, effect = "") =>
    el(
      "div",
      { class: "entry" },
      el("span", { class: "marks" }, ...runes.map((rune) => glyph(rune, true))),
      el("p", { class: "small" }, text, effect && el("span", { class: "muted" }, ` ${effect}`)),
    );
  const heading = (text: string) => el("p", { class: "heading" }, text);

  const renderMarks = () => {
    const working = WORKING_RUNES.filter((rune) => state.known.includes(rune));
    const others = state.known.filter((rune) => !working.includes(rune));
    const line = (rune: RuneId) => entry([rune], `${rune}. ${RUNES[rune].means}.`);
    rebuild(marks, state.known.join(), () => [
      heading("marks to carve"),
      ...working.map(line),
      others.length > 0 && heading("words it uses"),
      ...others.map((rune) => entry([rune], `${RUNES[rune].means}.`)),
    ]);
  };

  const renderSpells = () => {
    rebuild(spells, JSON.stringify([state.spells, state.chords, state.fizzles]), () => [
      heading("what they do together"),
      ...state.spells.map((key) =>
        entry(runesOf(key), `${readAloud(runesOf(key))}.`, SPELLS[key]?.effect),
      ),
      state.chords.length > 0 && heading("columns that ring"),
      ...state.chords.map((id) => {
        const chord: Chord = CHORDS[id];
        return entry(chord.runes, `${id}. only these, in one column.`, chord.effect);
      }),
      state.fizzles.length > 0 && heading("nonsense, so far"),
      state.fizzles.length > 0 &&
        el(
          "p",
          { class: "small muted" },
          `${state.fizzles.map((key) => readAloud(runesOf(key))).join(". ")}.`,
        ),
    ]);
  };

  /** Lines grouped by whose life they belong to. */
  const byKeeper = <T extends { keeper: number }>(
    items: readonly T[],
    title: (name: string) => string,
    draw: (item: T) => HTMLElement,
  ) =>
    KEEPER_NAMES.flatMap((name, index) => {
      const theirs = items.filter(({ keeper }) => keeper === index + 1);
      return theirs.length > 0 ? [heading(title(name)), ...theirs.map(draw)] : [];
    });

  const renderBack = () => {
    const changed = ({ runes }: LogEntry) =>
      runes.some((word) => word !== "?" && state.known.includes(word) && !knownThen.includes(word));
    rebuild(back, JSON.stringify([state.log.length, state.known, knownThen]), () =>
      byKeeper(
        state.log,
        (name) => `to ${name}`,
        (said) =>
          el(
            "p",
            { class: changed(said) ? "star said changed" : "star said" },
            ...words(said.runes, state.known),
          ),
      ),
    );
  };

  const renderNotes = () =>
    rebuild(notes, String(state.notes.length), () =>
      byKeeper(
        state.notes,
        (name) => `${name}'s notes`,
        ({ text }) => el("p", { class: "small muted note" }, text),
      ),
    );

  return {
    element,
    render() {
      show(element, game.has("notebook") || state.keeper > 1);
      if (element.hidden) return;
      if (open) read = written();
      setText(toggle, open ? "close the notebook" : written() > read ? "notebook *" : "notebook");
      toggle.setAttribute("aria-expanded", String(open));
      show(pages, open);
      if (!open) return;

      for (const [index, name] of PAGES.entries()) {
        const tab = tabs[index]!;
        show(tab, name !== "the back" || hasBack());
        tab.setAttribute("aria-pressed", String(name === page));
        show(bodies[name], name === page);
      }
      if (page === "marks") renderMarks();
      if (page === "spells") renderSpells();
      if (page === "notes") renderNotes();
      if (page === "the back") renderBack();
    },
  };
}
