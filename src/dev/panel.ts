import { KEEPERS } from "../content/keepers/index.ts";
import { Game } from "../engine/game.ts";
import { serialize } from "../engine/save.ts";
import { newGame, STONE_ID } from "../engine/state.ts";
import type { App } from "../ui/app.ts";
import { button, el, setText } from "../ui/dom.ts";
import { replaceSave } from "../ui/saves.ts";
import { Bot } from "./bot.ts";

type Done = (game: Game) => boolean;

/** True once this Keeper has made the find with these words in it. */
const found =
  (words: string): Done =>
  ({ keeper, state }) =>
    state.finds > (keeper?.finds.findIndex((find) => find.line.includes(words)) ?? Infinity);
const seen =
  (flag: string): Done =>
  (game) =>
    game.has(flag);

/** Places to jump to in each verse. The bot plays its way there, so the state is always real. */
const JUMPS: readonly Record<string, Done>[] = [
  {
    "first mark": seen("mark"),
    riverbed: seen("outside"),
    twins: found("two stones"),
    frog: seen("frog"),
    "warm stone": found("very bottom"),
    "the call": seen("call"),
    "ready to sing": (game) => game.canSing,
  },
  {
    "the child": () => true,
    garden: seen("outside"),
    quilt: seen("lattice"),
    "who?": seen("asks-who"),
    jar: found("jam jar"),
    "warm?": seen("asks-warm"),
    kite: found("a kite"),
    // Just before the star gets carried away.
    greedy: ({ state }) => state.beats >= (state.seen["learned:lir"] ?? Infinity) + 68,
    sulking: found("sulking"),
    "far?": seen("asks-far"),
    "the call": seen("call"),
    "ready to sing": (game) => game.canSing,
  },
  {
    "the scholar": () => true,
    archive: seen("outside"),
    map: seen("lattice"),
    needle: seen("needle"),
    self: found("in that box, a stone"),
    // Just before the first stone cracks.
    straining: ({ state }) => state.row.some(({ strain }) => strain > 0.85),
    cracked: ({ state }) => state.row.some(({ cracked }) => cracked),
    hush: found("quiet please"),
    "first one": seen("first"),
    "your turn": seen("asks-turn"),
    others: seen("others"),
    "the call": seen("call"),
    "ready to sing": (game) => game.canSing,
  },
];

/** Plays through every verse before this one, and then until `done`. */
function playTo(verse: number, done: Done): Game {
  const game = new Game(newGame());
  const bot = new Bot(game);
  while (game.state.keeper < verse) {
    bot.playUntil((other) => other.canSing);
    if (!game.sing()) break;
    game.greet();
  }
  bot.playUntil(done);
  return game;
}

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
  const jump = (verse: number, done: Done) => () =>
    replaceSave(serialize(playTo(verse, done).state, Date.now()));
  const replay = (verse: number) => () => {
    const { board, verseMatch } = playTo(verse, (other) => other.canSing);
    void app.sing({
      board,
      path: verseMatch.places,
      constellation: {
        verse,
        brightness: 3,
        slots: board.places.length,
        rows: board.rows,
        stars: board.places.flatMap((crystal, slot) =>
          !crystal || crystal.id === STONE_ID ? [] : [{ slot, phrase: crystal.phrase }],
        ),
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
    el(
      "div",
      {},
      speed,
      button("+1k", give(1_000)),
      button("+100k", give(100_000)),
      button("+5m", give(5_000_000)),
      button("+1b", give(1_000_000_000)),
    ),
    el(
      "div",
      {},
      button("1 min", skip(1)),
      button("10 min", skip(10)),
      button("away 1h", () => game.update(3_600_000)),
    ),
    ...KEEPERS.map(({ name }, index) =>
      el(
        "div",
        {},
        el("b", {}, name),
        ...Object.entries(JUMPS[index] ?? {}).map(([label, done]) =>
          button(label, jump(index + 1, done)),
        ),
        button("replay singing", replay(index + 1)),
      ),
    ),
  );
  document.body.append(panel);
}
