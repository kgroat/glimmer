import { phraseKey, readAloud, type RuneId, RUNES, WORKING_RUNES } from "../content/runes.ts";
import { FIZZLES, FIZZLE_FALLBACK, MAX_PHRASE, SPELLS } from "../content/spells.ts";
import { formatNumber, formatRate } from "../engine/format.ts";
import { isBlank, isDormant } from "../engine/game.ts";
import type { Crystal } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, holdButton, rebuild, setText, show } from "./dom.ts";
import { glyph } from "./pixels.ts";
import { runeKey, words } from "./words.ts";

/** The stone the player is holding: what it does, and what could be carved into it. */
export function crystalPanel({ game, refresh }: Context): Panel {
  let draft: RuneId[] = [];
  let holding = -1;

  const title = el("p", { class: "phrase" });
  const details = el("p", { class: "small muted" });
  const deepen = holdButton("", () => {
    game.deepen(game.state.selected);
    refresh();
  });
  const shift = (by: number) => () => {
    const { row, selected } = game.state;
    game.move(selected, row.findIndex((crystal) => crystal.id === selected) + by);
    refresh();
  };
  const earlier = button("< earlier", shift(-1), "small");
  const later = button("later >", shift(1), "small");
  const moves = el("div", { class: "actions small" }, earlier, later);

  const picks = el("div", { class: "picks" });
  const slots = el("div", { class: "slots" });
  const preview = el("p", { class: "small muted preview" });
  const carve = button("", () => {
    if (game.carve(game.state.selected, draft)) draft = [];
    refresh();
  });
  const clear = button("clear", () => {
    draft = [];
    refresh();
  });
  const carving = el(
    "div",
    { class: "carving" },
    picks,
    slots,
    preview,
    el("div", { class: "actions" }, carve, clear),
  );
  const element = el(
    "section",
    { class: "panel", aria: { label: "the stone in your hands" } },
    title,
    details,
    el("div", { class: "actions" }, deepen),
    moves,
    carving,
  );

  const describe = (crystal: Crystal): string => {
    if (crystal.grime > 10) return "caked in mud. polish it.";
    if (crystal.grime > 4) return "muddy. there's something solid under there.";
    if (crystal.grime > 0) return "almost clean.";
    if (isBlank(crystal)) return "nothing is carved here yet.";
    if (isDormant(crystal)) return "the marks are fast asleep.";
    const index = game.state.row.indexOf(crystal);
    const light = game.lightPerBeat[index] ?? 0;
    return `${formatRate(light)} a beat. depth ${crystal.depth}.`;
  };

  const renderCarving = (crystal: Crystal) => {
    const { state } = game;
    const known = WORKING_RUNES.filter((rune) => state.known.includes(rune));
    rebuild(picks, known.join(), () =>
      known.map((rune) => {
        const pick = button(
          "",
          () => {
            if (draft.length >= MAX_PHRASE) draft = [];
            draft = [...draft, rune];
            refresh();
          },
          "pick",
        );
        pick.append(runeKey(rune, true));
        pick.title = `${rune}, ${RUNES[rune].means}`;
        return pick;
      }),
    );
    rebuild(slots, draft.join(), () =>
      Array.from({ length: MAX_PHRASE }, (_, index) => {
        const rune = draft[index];
        return el("span", { class: "slot" }, rune && glyph(rune, true));
      }),
    );

    const key = phraseKey(draft);
    const spell = SPELLS[key];
    const failed = state.fizzles.includes(key);
    const problem = game.carveProblem(crystal, draft);
    let hint = known.length > 1 ? "choose one mark, or two." : "choose a mark.";
    if (draft.length > 0) {
      hint = `"${readAloud(draft)}." `;
      if (problem === "same") hint += "that's what it already says.";
      else if (spell && state.spells.includes(key)) hint += spell.effect;
      else if (failed) hint = FIZZLES[key] ?? FIZZLE_FALLBACK;
      else hint += "you haven't tried this. if it means nothing, half the light comes back.";
    }
    setText(preview, hint);
    setText(carve, draft.length > 0 ? `carve · ${formatNumber(game.carveCost(draft))}` : "carve");
    carve.disabled = problem !== null || failed;
    show(clear, draft.length > 0);
  };

  return {
    element,
    render() {
      const { state, selected: crystal } = game;
      if (crystal.id !== holding) {
        holding = crystal.id;
        draft = [];
      }
      show(element, game.has("riverbed") && state.row.length > 1);
      if (element.hidden) return;

      const clean = crystal.grime === 0;
      rebuild(title, JSON.stringify([clean, crystal.phrase, state.known]), () => {
        if (!clean) return ["a muddy stone."];
        if (crystal.phrase.length === 0) return ["a blank stone."];
        return words(crystal.phrase, state.known);
      });
      title.classList.toggle("star", clean && crystal.phrase.length > 0);
      setText(details, describe(crystal));

      show(deepen, crystal.awake && game.has("deepen"));
      const cost = game.deepenCost(crystal);
      setText(deepen, `deepen · ${formatNumber(cost)}`);
      deepen.disabled = state.glimmer < cost;

      const index = state.row.indexOf(crystal);
      show(moves, game.has("order"));
      earlier.disabled = index === 0;
      later.disabled = index === state.row.length - 1;

      show(carving, clean && !isDormant(crystal));
      if (!carving.hidden) renderCarving(crystal);
    },
  };
}
