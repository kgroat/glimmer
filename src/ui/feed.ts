import type { RuneId } from "../content/runes.ts";
import type { Context, Panel } from "./context.ts";
import { el, rebuild } from "./dom.ts";
import { words } from "./words.ts";

type Line = string | readonly RuneId[];

const SHOWN = 7;

/** The story so far. The newest line sits at the bottom, right above the buttons. */
export function feed({ game }: Context): Panel {
  const element = el("div", { class: "feed", aria: { role: "log", live: "polite" } });
  let before: readonly Line[] = [];

  return {
    element,
    render() {
      const { lines, known } = game.state;
      const shown = lines.slice(-SHOWN);
      rebuild(element, JSON.stringify([shown, known]), () => {
        const fresh = countNew(before, lines);
        before = [...lines];
        return shown.map((line, index) => {
          const isNew = index >= shown.length - fresh;
          const className = `${typeof line === "string" ? "line" : "line star"}${isNew ? " new" : ""}`;
          return typeof line === "string"
            ? el("p", { class: className }, line)
            : el("p", { class: className }, ...words(line, known));
        });
      });
    },
  };
}

/** Old lines fall off the front of the list, so new ones are found by lining up the ends. */
function countNew(before: readonly Line[], after: readonly Line[]): number {
  const same = (a: Line | undefined, b: Line | undefined) =>
    JSON.stringify(a) === JSON.stringify(b);
  for (let fresh = 0; fresh < after.length; fresh++) {
    const overlap = Math.min(before.length, after.length - fresh);
    let matches = overlap > 0;
    for (let i = 1; i <= overlap && matches; i++) {
      matches = same(before.at(-i), after.at(-fresh - i));
    }
    if (matches) return fresh;
  }
  return after.length;
}
