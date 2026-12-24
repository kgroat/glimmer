import { spellOf } from "../content/grammar.ts";
import { phraseKey, readAloud, type RuneId, RUNES, WORKING_RUNES } from "../content/runes.ts";
import { fizzleLine } from "../content/spells.ts";
import { TUNING } from "../content/tuning.ts";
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
  const comb = holdButton(
    "",
    () => {
      game.deepenColumn(game.state.selected);
      refresh();
    },
    { className: "small" },
  );
  const roller = holdButton(
    "",
    () => {
      game.deepenEverything();
      refresh();
    },
    { className: "small" },
  );
  const mend = button(
    "",
    () => {
      game.mend(game.state.selected);
      refresh();
    },
    "magic",
  );
  const shift = (across: number, down: number) => () => {
    const { board, selected } = game;
    game.move(selected.id, board.places.indexOf(selected) + across + down * board.columns);
    refresh();
  };
  const left = button("", shift(-1, 0), "small");
  const right = button("", shift(1, 0), "small");
  const up = button("up", shift(0, -1), "small");
  const down = button("down", shift(0, 1), "small");
  const moves = el("div", { class: "actions small" }, left, right, up, down);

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
  const stamp = button("", () => {
    if (game.stamp && game.carve(game.state.selected, game.stamp)) draft = [];
    refresh();
  });
  const carving = el(
    "div",
    { class: "carving" },
    picks,
    slots,
    preview,
    el("div", { class: "actions" }, carve, clear, stamp),
  );
  const element = el(
    "section",
    { class: "panel", aria: { label: "the stone in your hands" } },
    title,
    details,
    el("div", { class: "actions" }, mend, deepen, comb, roller),
    moves,
    carving,
  );

  const isUnread = (crystal: Crystal): boolean =>
    !crystal.phrase.every((rune) => game.state.known.includes(rune));

  /** Which way a stone's strain is going. */
  const pullOn = (crystal: Crystal): string => {
    const { strain, calm } = game.tension[game.board.places.indexOf(crystal)]!;
    const change = strain * (1 + (crystal.swell - 1) * TUNING.strainPerSwell) - calm;
    if (strain > 0 && Math.abs(change) < 0.0002) return "and steady";
    return strain > 0 && change > 0 ? "and rising" : "and falling";
  };

  const describe = (crystal: Crystal): string => {
    if (crystal.grime > 10) return "caked in mud. polish it.";
    if (crystal.grime > 4) return "muddy. there's something solid under there.";
    if (crystal.grime > 0) return "almost clean.";
    if (isBlank(crystal)) return "nothing is carved here yet.";
    if (crystal.cracked) return `cracked, right across. it still remembers depth ${crystal.depth}.`;
    if (isDormant(crystal)) return "the marks are fast asleep.";
    const light = game.lightPerBeat[game.board.places.indexOf(crystal)] ?? 0;
    const spell = spellOf(crystal.phrase);
    const parts = [`${formatRate(light)} a beat.`, `depth ${crystal.depth}.`];
    if (spell?.keep) {
      const share = spell.keep * crystal.swell * (1 + (crystal.depth - 1) * TUNING.keepPerDepth);
      parts.push(`saves up ${Math.round(share * 100)}% of all the light.`);
    }
    if (spell?.rest && crystal.restUntil > game.state.beats) parts.push("resting.");
    if (crystal.swell > 1.05) parts.push(`grown to ${formatRate(crystal.swell)} times over.`);
    if (crystal.strain >= 0.01) {
      parts.push(`strain ${Math.floor(crystal.strain * 100)}%, ${pullOn(crystal)}.`);
    }
    if (isUnread(crystal)) parts.push("you can't read all of it yet. best not to scratch it out.");
    return parts.join(" ");
  };

  const renderCarving = (crystal: Crystal) => {
    const { state } = game;
    const known = WORKING_RUNES.filter((rune) => state.known.includes(rune));
    rebuild(picks, known.join(), () =>
      known.map((rune) => {
        const pick = button(
          "",
          () => {
            if (draft.length >= game.phraseLength) draft = [];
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
    rebuild(slots, [game.phraseLength, ...draft].join(), () =>
      Array.from({ length: game.phraseLength }, (_, index) => {
        const rune = draft[index];
        return el("span", { class: "slot" }, rune && glyph(rune, true));
      }),
    );

    const key = phraseKey(draft);
    const spell = spellOf(draft);
    const failed = state.fizzles.includes(key);
    const problem = game.carveProblem(crystal, draft);
    let hint = known.length > 1 ? "choose one mark, or two." : "choose a mark.";
    if (game.phraseLength > 2) hint = "choose one mark, or two, or three.";
    if (draft.length > 0) {
      hint = `"${readAloud(draft)}." `;
      if (problem === "same") hint += "that's what it already says.";
      else if (spell && state.spells.includes(key)) hint += spell.effect;
      else if (failed) hint = fizzleLine(key);
      else {
        hint += game.isTrial(draft)
          ? "you haven't tried this. you've read enough to do it for half, the first time."
          : "you haven't tried this. if it means nothing, half the light comes back.";
      }
    }
    setText(preview, hint);
    setText(carve, draft.length > 0 ? `carve · ${formatNumber(game.carveCost(draft))}` : "carve");
    carve.disabled = problem !== null || failed;
    show(clear, draft.length > 0);
    show(stamp, game.stamp !== null);
    if (game.stamp) {
      setText(
        stamp,
        `stamp "${readAloud(game.stamp)}" · ${formatNumber(game.carveCost(game.stamp))}`,
      );
      stamp.disabled = game.carveProblem(crystal, game.stamp) !== null;
    }
  };

  return {
    element,
    render() {
      const { state, selected: crystal } = game;
      if (crystal.id !== holding) {
        holding = crystal.id;
        draft = [];
      }
      show(element, game.has("outside") && state.row.length > 1);
      if (element.hidden) return;

      const clean = crystal.grime === 0;
      rebuild(title, JSON.stringify([clean, crystal.phrase, state.known]), () => {
        if (!clean) return ["a muddy stone."];
        if (crystal.phrase.length === 0) return ["a blank stone."];
        return words(crystal.phrase, state.known);
      });
      title.classList.toggle("star", clean && crystal.phrase.length > 0);
      setText(details, describe(crystal));

      show(mend, crystal.cracked);
      if (crystal.cracked) {
        const cost = game.mendCost(crystal);
        setText(mend, `mend · ${formatNumber(cost)}`);
        mend.disabled = state.glimmer < cost;
      }

      show(deepen, crystal.awake && game.has("deepen"));
      const cost = game.deepenCost(crystal);
      setText(deepen, `deepen · ${formatNumber(cost)}`);
      deepen.disabled = state.glimmer < cost;

      show(comb, crystal.awake && game.hasComb && game.columnWith(crystal).length > 1);
      if (!comb.hidden) {
        const columnCost = game.costOfAll(game.columnWith(crystal));
        setText(comb, `deepen the column · ${formatNumber(columnCost)}`);
        comb.disabled = state.glimmer < columnCost;
      }
      show(roller, game.hasRoller);
      if (!roller.hidden) {
        const everything = game.costOfAll(game.allAwake);
        setText(roller, `deepen every stone · ${formatNumber(everything)}`);
        roller.disabled = state.glimmer < everything;
      }

      const { columns, places } = game.board;
      const spot = places.indexOf(crystal);
      const onLattice = state.lattice !== null;
      show(moves, game.has("order"));
      setText(left, onLattice ? "left" : "< earlier");
      setText(right, onLattice ? "right" : "later >");
      show(up, onLattice);
      show(down, onLattice);
      left.disabled = spot % columns === 0;
      right.disabled = spot % columns === columns - 1;
      up.disabled = spot < columns;
      down.disabled = spot + columns >= places.length;

      show(carving, clean && !crystal.cracked && !isDormant(crystal) && !isUnread(crystal));
      if (!carving.hidden) renderCarving(crystal);
    },
  };
}
