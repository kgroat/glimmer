import type { RuneId } from "../content/runes.ts";
import type { Crystal } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, rebuild, show } from "./dom.ts";
import { glyph, sprite } from "./pixels.ts";

/** Distance a pointer has to travel before a press becomes a drag. */
const DRAG_FROM = 8;

export interface Row extends Panel {
  /** Lights a crystal as the pulse passes. */
  flash(id: number): void;
}

/** The crystals, in the order the pulse runs along them. Drag one to move it. */
export function crystalRow({ game, refresh }: Context): Row {
  const element = el("div", {
    class: "row",
    aria: { role: "group", label: "your stones, in order" },
  });
  const cells = new Map<number, HTMLButtonElement>();

  const cellFor = (crystal: Crystal): HTMLButtonElement => {
    const existing = cells.get(crystal.id);
    if (existing) return existing;
    const cell = button("", () => {}, "crystal");
    cells.set(crystal.id, cell);
    attachDrag(cell, crystal.id);
    return cell;
  };

  const attachDrag = (cell: HTMLButtonElement, id: number) => {
    let from: { x: number; y: number } | null = null;
    let dragged = false;

    const nearest = (x: number, y: number): number => {
      const distances = game.state.row.map((crystal) => {
        const other = cells.get(crystal.id);
        if (!other) return Infinity;
        // Where the cell belongs, ignoring how far it's been dragged.
        const { left, top } = element.getBoundingClientRect();
        const middleX = left + other.offsetLeft + other.offsetWidth / 2;
        const middleY = top + other.offsetTop + other.offsetHeight / 2;
        return Math.hypot(x - middleX, y - middleY);
      });
      return distances.indexOf(Math.min(...distances));
    };
    const mark = (target: number | null) => {
      for (const [index, crystal] of game.state.row.entries()) {
        cells.get(crystal.id)?.classList.toggle("target", index === target && crystal.id !== id);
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
      const { row, known, selected } = game.state;
      show(element, game.has("mark"));
      element.classList.toggle("alone", row.length === 1);
      const order = row.map((crystal) => cellFor(crystal));
      if (order.some((cell, index) => element.children[index] !== cell)) {
        element.replaceChildren(...order);
      }
      const inVerse = game.has("call") ? game.verseMatch.crystals : [];
      for (const [index, crystal] of row.entries()) {
        const cell = order[index]!;
        cell.classList.toggle("selected", row.length > 1 && crystal.id === selected);
        cell.classList.toggle("in-verse", inVerse.includes(index));
        cell.setAttribute("aria-pressed", String(crystal.id === selected));
        drawCrystal(cell, crystal, known);
      }
    },
    flash(id) {
      const art = cells.get(id)?.querySelector(".sprite");
      // The louder the hum, the brighter the pulse.
      const brightness = 2.2 + game.state.hum / 5;
      art?.animate([{ filter: `brightness(${brightness})` }, { filter: "brightness(1)" }], {
        duration: Math.min(900, game.beatMs),
        easing: "steps(6)",
      });
    },
  };
}

/** One crystal: its body, and whatever is carved into it. */
export function drawCrystal(cell: HTMLElement, crystal: Crystal, known: readonly RuneId[]): void {
  const { shape, awake, phrase, depth } = crystal;
  const muddy = crystal.grime > 0;
  const glow = depth >= 20 ? "deepest" : depth >= 10 ? "deep" : "";
  const key = JSON.stringify([shape, muddy, awake, phrase, glow, known]);
  cell.classList.toggle("muddy", muddy);
  cell.classList.toggle("awake", awake);
  cell.classList.toggle("deep", glow === "deep");
  cell.classList.toggle("deepest", glow === "deepest");
  rebuild(cell, key, () => [
    sprite(muddy ? "mud" : shape),
    el(
      "span",
      { class: "marks" },
      ...(muddy ? [] : phrase.map((rune) => glyph(rune, known.includes(rune)))),
      muddy && el("span", { class: "unseen" }, "a muddy stone"),
      !muddy && phrase.length === 0 && el("span", { class: "unseen" }, "a blank stone"),
    ),
  ]);
}
