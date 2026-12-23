import { FINDS } from "../content/finds.ts";
import { Game } from "../engine/game.ts";
import { serialize } from "../engine/save.ts";
import { newGame, STONE_ID } from "../engine/state.ts";
import type { App } from "../ui/app.ts";
import { button, el, setText } from "../ui/dom.ts";
import { replaceSave } from "../ui/saves.ts";
import { Bot } from "./bot.ts";

const findWith = (text: string) => FINDS.findIndex((find) => find.line.includes(text)) + 1;

/** Places to jump to. The bot plays a new game until it gets there, so the state is always real. */
const JUMPS: Record<string, (game: Game) => boolean> = {
  "first mark": (game) => game.has("mark"),
  riverbed: (game) => game.has("riverbed"),
  twins: (game) => game.state.finds >= findWith("two stones"),
  frog: (game) => game.has("frog"),
  "warm stone": (game) => game.state.finds >= findWith("very bottom"),
  "the call": (game) => game.has("call"),
  "ready to sing": (game) => game.canSing,
};

let panel: HTMLElement | null = null;

export function toggleDevPanel(game: Game, app: App): void {
  if (panel) {
    panel.remove();
    panel = null;
    return;
  }

  const give = (amount: number) => () => {
    game.state.glimmer += amount;
    game.state.gathered += amount;
  };
  const skip = (minutes: number) => () => {
    // In short steps, so it counts as playing instead of being away.
    for (let i = 0; i < minutes * 60; i++) game.update(1_000);
  };
  const jump = (done: (game: Game) => boolean) => () => {
    const other = new Game(newGame());
    new Bot(other).playUntil(done);
    replaceSave(serialize(other.state, Date.now()));
  };
  const replay = () => {
    const other = new Game(newGame());
    new Bot(other).playUntil((done) => done.canSing);
    const { row } = other.state;
    void app.sing({
      row,
      constellation: {
        verse: 1,
        brightness: 3,
        slots: row.length,
        stars: row.flatMap(({ id, phrase }, slot) => (id === STONE_ID ? [] : [{ slot, phrase }])),
      },
    });
  };
  const speed = button("speed ×1", () => {
    app.speed = app.speed >= 60 ? 1 : app.speed === 1 ? 10 : 60;
    setText(speed, `speed ×${app.speed}`);
  });

  panel = el(
    "aside",
    { class: "dev" },
    el("p", {}, "developer"),
    el(
      "div",
      {},
      speed,
      button("+1k", give(1_000)),
      button("+100k", give(100_000)),
      button("+5m", give(5_000_000)),
    ),
    el(
      "div",
      {},
      button("1 min", skip(1)),
      button("10 min", skip(10)),
      button("away 1h", () => game.update(3_600_000)),
      button("replay singing", replay),
    ),
    el("div", {}, ...Object.entries(JUMPS).map(([name, done]) => button(name, jump(done)))),
  );
  document.body.append(panel);
}
