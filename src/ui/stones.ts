import type { RuneId } from "../content/runes.ts";
import { columnOf } from "../engine/board.ts";
import { formatNumber } from "../engine/format.ts";
import { chordOf, isClashing } from "../engine/light.ts";
import type { Crystal } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, rebuild, setText, show } from "./dom.ts";
import { crack, glyph, sprite } from "./pixels.ts";

/** Distance a pointer has to travel before a press becomes a drag. */
const DRAG_FROM = 8;

export interface Stones extends Panel {
  /** Lights a crystal as the pulse passes. */
  flash(id: number, burst: boolean): void;
}

/**
 * The crystals, in a row or on a lattice, where the pulse runs from left to right. Drag one to move
 * it, or choose one and then an empty square.
 */
export function stones({ game, refresh }: Context): Stones {
  const board = el("div", { class: "row", aria: { role: "group", label: "your stones" } });
  const chords = el("div", { class: "chords small" });
  const totals = el("p", { class: "small muted totals" });
  const element = el("div", { class: "stones" }, board, chords, totals);
  const cells = new Map<number, HTMLButtonElement>();
  const gaps: HTMLButtonElement[] = [];

  const cellFor = (crystal: Crystal): HTMLButtonElement => {
    const existing = cells.get(crystal.id);
    if (existing) return existing;
    const cell = button("", () => {}, "crystal");
    cells.set(crystal.id, cell);
    attachDrag(cell, crystal.id);
    return cell;
  };

  const gapAt = (place: number): HTMLButtonElement => {
    gaps[place] ??= button(
      "",
      () => {
        game.move(game.state.selected, place);
        refresh();
      },
      "crystal gap",
    );
    gaps[place].setAttribute("aria-label", "an empty square. move the stone you're holding here");
    return gaps[place];
  };

  const cellsInOrder = (): HTMLButtonElement[] =>
    game.board.places.map((crystal, place) => (crystal ? cellFor(crystal) : gapAt(place)));

  const attachDrag = (cell: HTMLButtonElement, id: number) => {
    let from: { x: number; y: number } | null = null;
    let dragged = false;

    const nearest = (x: number, y: number): number => {
      const distances = cellsInOrder().map((other) => {
        // Where the cell belongs, ignoring how far it's been dragged.
        const { left, top } = board.getBoundingClientRect();
        const middleX = left + other.offsetLeft - board.offsetLeft + other.offsetWidth / 2;
        const middleY = top + other.offsetTop - board.offsetTop + other.offsetHeight / 2;
        return Math.hypot(x - middleX, y - middleY);
      });
      return distances.indexOf(Math.min(...distances));
    };
    const mark = (target: number | null) => {
      for (const [place, other] of cellsInOrder().entries()) {
        other.classList.toggle("target", place === target && other !== cell);
      }
    };
    const finish = () => {
      from = null;
      cell.style.translate = "";
      cell.classList.remove("dragging");
      mark(null);
    };

    cell.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      from = { x: event.clientX, y: event.clientY };
      dragged = false;
      cell.setPointerCapture(event.pointerId);
    });
    cell.addEventListener("pointermove", (event) => {
      if (!from || game.state.row.length < 2) return;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (!dragged && Math.hypot(x, y) < DRAG_FROM) return;
      dragged = true;
      cell.classList.add("dragging");
      cell.style.translate = `${x}px ${y}px`;
      mark(nearest(event.clientX, event.clientY));
    });
    cell.addEventListener("pointerup", (event) => {
      if (from && dragged) game.move(id, nearest(event.clientX, event.clientY));
      finish();
      refresh();
    });
    cell.addEventListener("pointercancel", finish);
    cell.addEventListener("click", () => {
      if (!dragged) game.select(id);
      dragged = false;
      refresh();
    });
  };

  return {
    element,
    render() {
      const { known, selected, lattice, pulse, kept } = game.state;
      const { places, columns } = game.board;
      show(element, game.has("mark"));
      board.classList.toggle("lattice", lattice !== null);
      board.classList.toggle("alone", places.length === 1);
      board.classList.toggle("dark", game.dark);
      element.style.setProperty("--columns", String(columns));
      const order = cellsInOrder();
      if (
        order.length !== board.children.length ||
        order.some((cell, place) => board.children[place] !== cell)
      ) {
        board.replaceChildren(...order);
      }
      const inVerse = game.has("call") ? game.verseMatch.places : [];
      for (const [place, crystal] of places.entries()) {
        const cell = order[place]!;
        cell.classList.toggle("in-verse", inVerse.includes(place));
        if (!crystal) continue;
        cell.classList.toggle("selected", places.length > 1 && crystal.id === selected);
        cell.setAttribute("aria-pressed", String(crystal.id === selected));
        drawCrystal(cell, crystal, known);
        // In whole steps, so the page only changes when there's something to see.
        cell.style.setProperty("--strain", String(Math.floor(crystal.strain * 16) / 16));
        cell.classList.toggle("strained", crystal.strain >= 0.5);
        cell.classList.toggle("breaking", crystal.strain >= 0.8);
      }

      show(chords, lattice !== null);
      show(totals, kept > 0 || game.isReaching);
      if (!lattice) return;
      const heard = Array.from({ length: columns }, (_, column) => {
        const together = columnOf(game.board, column);
        return isClashing(together) ? "clash" : (chordOf(together) ?? "");
      });
      rebuild(chords, heard.join(), () =>
        heard.map((name) => el("span", { class: name === "clash" ? "clash" : "" }, name)),
      );
      for (const [column, label] of [...chords.children].entries()) {
        label.classList.toggle("now", column === pulse);
      }
      const keeping = kept > 0 ? `keeping ${formatNumber(kept)}.` : "";
      const reaching = game.isReaching
        ? `reaching. ${Math.floor((100 * game.state.reach) / game.reachNeeded)}%`
        : "";
      setText(totals, `${keeping} ${reaching}`.trim());
    },
    flash(id, burst) {
      const art = cells.get(id)?.querySelector(".sprite");
      // The louder the hum, the brighter the pulse.
      const brightness = burst ? 5 : 2.2 + game.state.hum / 5;
      art?.animate([{ filter: `brightness(${brightness})` }, { filter: "brightness(1)" }], {
        duration: burst ? 1_800 : Math.min(900, game.beatMs),
        easing: "steps(6)",
      });
    },
  };
}

/** One crystal: its body, and whatever is carved into it. */
export function drawCrystal(cell: HTMLElement, crystal: Crystal, known: readonly RuneId[]): void {
  const { shape, awake, phrase, depth, cracked } = crystal;
  const muddy = crystal.grime > 0;
  const glow = depth >= 20 ? "deepest" : depth >= 10 ? "deep" : "";
  const key = JSON.stringify([shape, muddy, awake, cracked, phrase, glow, known]);
  cell.classList.toggle("cracked", cracked);
  cell.classList.toggle("muddy", muddy);
  cell.classList.toggle("awake", awake);
  cell.classList.toggle("deep", glow === "deep");
  cell.classList.toggle("deepest", glow === "deepest");
  rebuild(cell, key, () => [
    sprite(muddy ? "mud" : shape),
    cracked && crack(),
    el(
      "span",
      { class: phrase.length > 2 ? "marks three" : "marks" },
      ...(muddy ? [] : phrase.map((rune) => glyph(rune, known.includes(rune)))),
      muddy && el("span", { class: "unseen" }, "a muddy stone"),
      !muddy && phrase.length === 0 && el("span", { class: "unseen" }, "a blank stone"),
      cracked && el("span", { class: "unseen" }, "cracked"),
    ),
  ]);
}
