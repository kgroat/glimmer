import { FINDS_DONE } from "../content/finds.ts";
import { formatNumber } from "../engine/format.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, setText, show } from "./dom.ts";

export function river({ game, refresh }: Context): Panel {
  const text = el("p", { class: "small muted" });
  const search = button("", () => {
    game.search();
    refresh();
  });
  const element = el(
    "section",
    { class: "panel", aria: { label: "the riverbed" } },
    el("p", {}, "the riverbed."),
    text,
    el("div", { class: "actions" }, search),
  );
  return {
    element,
    render() {
      show(element, game.has("riverbed"));
      const find = game.nextFind;
      show(search, find !== undefined);
      if (!find) return setText(text, FINDS_DONE);
      setText(
        text,
        game.handsFull
          ? "your hands are full. finish with what you've found first."
          : "cold water, and a great many stones.",
      );
      setText(search, `search · ${formatNumber(find.cost)}`);
      search.disabled = game.handsFull || game.state.glimmer < find.cost;
    },
  };
}
