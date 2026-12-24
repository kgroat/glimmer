import { type Game, isBlank, isDormant } from "../engine/game.ts";
import { formatNumber } from "../engine/format.ts";
import { STONE_ID } from "../engine/state.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, holdButton, rebuild, setText, show } from "./dom.ts";

/**
 * [polish] is always here. Beside it is the verb for whatever comes next, which changes as the
 * game goes on: trace, carve, mend, tune, sing.
 */
export function actions({ game, sound, refresh }: Context): Panel {
  let next: () => void = () => {};
  const polish = holdButton(
    "polish",
    () => {
      game.polish();
      refresh();
    },
    { eager: true },
  );
  const hum = humMeter(game);
  polish.append(hum.element);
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
    const cracked = state.row.find((crystal) => crystal.cracked);
    if (cracked) {
      const cost = game.mendCost(cracked);
      return {
        label: `mend · ${formatNumber(cost)}`,
        press: () => game.mend(cracked.id),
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
      hum.render();
      const upcoming = nextVerb();
      show(verb, upcoming !== null);
      show(look, game.has("look") && !game.has("outside"));
      if (!upcoming) return;
      next = upcoming.press;
      setText(verb, upcoming.label);
      verb.disabled = upcoming.ready === false;
      verb.classList.toggle("magic", upcoming.magic === true);
    },
  };
}

/** How loudly the stones hum, under [polish]. It blinks with the pulse, for anyone playing muted. */
function humMeter(game: Game): Panel {
  const element = el("span", { class: "hum", aria: { hidden: "true" } });
  let beat = game.state.beats;
  return {
    element,
    render() {
      const { hum, beats } = game.state;
      show(element, game.has("hum"));
      rebuild(element, String(game.humMax), () =>
        Array.from({ length: game.humMax }, () => el("i")),
      );
      for (const [index, step] of [...element.children].entries()) {
        step.classList.toggle("lit", index < hum);
      }
      if (beats === beat) return;
      beat = beats;
      element.animate([{ filter: "brightness(1.9)" }, { filter: "brightness(1)" }], {
        duration: Math.min(500, game.beatMs / 2),
        easing: "steps(4)",
      });
    },
  };
}
