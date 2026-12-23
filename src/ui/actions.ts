import { isBlank, isDormant } from "../engine/game.ts";
import { formatNumber } from "../engine/format.ts";
import { STONE_ID } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, holdButton, setText, show } from "./dom.ts";

/**
 * [polish] is always here. Beside it is the verb for whatever comes next, which changes as the
 * game goes on: trace, carve, tune, sing.
 */
export function actions({ game, sound, refresh }: Context): Panel {
  let next: () => void = () => {};
  const polish = holdButton("polish", () => {
    game.polish();
    refresh();
  });
  const verb = button("", () => {
    next();
    refresh();
  });
  const look = button("look around", () => {
    game.look();
    refresh();
  });
  const element = el("div", { class: "actions" }, polish, verb, look);

  const nextVerb = (): {
    label: string;
    press: () => void;
    ready?: boolean;
    magic?: boolean;
  } | null => {
    const { state } = game;
    if (game.canSing) return { label: "sing", press: () => game.sing(), magic: true };
    const dormant = state.row.find(isDormant);
    if (dormant && (dormant.id !== STONE_ID || game.has("mark"))) {
      const cost = game.traceCost(dormant);
      return {
        label: `trace · ${formatNumber(cost)}`,
        press: () => game.trace(dormant.id),
        ready: state.glimmer >= cost,
        magic: true,
      };
    }
    const blank = state.row.find(isBlank);
    if (blank) {
      return {
        label: "carve",
        press: () => {
          game.select(blank.id);
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".pick")?.focus());
        },
      };
    }
    if (game.has("call"))
      return { label: "tune", press: () => sound.speak(game.verse?.melody ?? []) };
    return null;
  };

  return {
    element,
    render() {
      const upcoming = nextVerb();
      show(verb, upcoming !== null);
      show(look, game.has("look") && !game.has("riverbed"));
      if (!upcoming) return;
      next = upcoming.press;
      setText(verb, upcoming.label);
      verb.disabled = upcoming.ready === false;
      verb.classList.toggle("magic", upcoming.magic === true);
    },
  };
}
