import { KEEPERS } from "../content/keepers/index.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, setText, show } from "./dom.ts";
import { eraseSave } from "./saves.ts";

/** Where the game stops for now. This save carries on from here once the next verse exists. */
export function waiting({ game }: Context): Panel {
  const next = ["first", "second", "third", "fourth", "fifth"][KEEPERS.length];
  let sure = false;
  const again = button("begin again", () => {
    if (sure) eraseSave();
    sure = true;
    setText(again, "forget all of this, and begin again?");
  });
  const element = el(
    "section",
    { class: "panel" },
    el("p", { class: "small muted" }, `the ${next} verse is still being written.`),
    el("p", { class: "small muted" }, "your notebook and your sky will be here when it's ready."),
    el("div", { class: "actions" }, again),
  );
  return {
    element,
    render: () => show(element, game.state.chapter === "waiting"),
  };
}
