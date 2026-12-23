import { formatNumber } from "../engine/format.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, setText, show } from "./dom.ts";

/** Where this Keeper looks for stones. */
export function place({ game, refresh }: Context): Panel {
  const name = el("p");
  const text = el("p", { class: "small muted" });
  const search = button("", () => {
    game.search();
    refresh();
  });
  const element = el(
    "section",
    { class: "panel", aria: { label: "looking for stones" } },
    name,
    text,
    el("div", { class: "actions" }, search),
  );
  return {
    element,
    render() {
      const { keeper, nextFind: find } = game;
      show(element, game.has("outside") && keeper !== undefined);
      if (!keeper) return;
      const { place } = keeper;
      setText(name, place.name);
      show(search, find !== undefined);
      if (!find) return setText(text, place.done);
      const blocked = game.handsFull || !game.hasRoom;
      if (game.handsFull) {
        setText(text, "your hands are full. finish with what you've found first.");
      } else {
        setText(
          text,
          game.hasRoom ? place.idle : "every square has a stone on it. there's no room for more.",
        );
      }
      setText(search, `${place.verb} · ${formatNumber(find.cost)}`);
      search.disabled = blocked || game.state.glimmer < find.cost;
    },
  };
}
