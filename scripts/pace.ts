/**
 * Plays every verse with a few kinds of player and prints when each moment arrives. Name a style to
 * see only that one: `pnpm pace casual`.
 */
import { KEEPERS } from "../src/content/keepers/index.ts";
import { Bot, type BotStyle, STYLES } from "../src/dev/bot.ts";
import { formatNumber, formatRate } from "../src/engine/format.ts";
import { Game } from "../src/engine/game.ts";
import { newGame } from "../src/engine/state.ts";

/** The same numbers every run, so changes in pacing come from tuning and not from luck. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

const minutes = (ms: number) => (ms / 60_000).toFixed(1).padStart(6);

type Moment = [name: string, done: (game: Game) => boolean];

/** Everything worth timing in one Keeper's life. They print in the order they really happen. */
function momentsOf(index: number): Moment[] {
  const { finds, story, verse } = KEEPERS[index]!;
  return [
    ["traced", (game) => game.has("traced")],
    ...story.map(({ id }): Moment => [`story: ${id}`, (game) => game.has(id)]),
    ...finds.map((find, found): Moment => [
      `find ${found + 1}: ${find.line.slice(0, 40)}`,
      (game) => game.state.finds > found,
    ]),
    ...[...new Set(verse.melody)].map((rune): Moment => [
      `learned ${rune}`,
      (game) => game.has(`learned:${rune}`),
    ]),
    ["the call", (game) => game.has("call")],
    ["ready to sing", (game) => game.canSing],
  ];
}

const only = process.argv[2];
for (const [name, style] of Object.entries(STYLES) as [string, BotStyle][]) {
  if (only && only !== name) continue;
  const game = new Game(newGame(), seeded(7));
  const bot = new Bot(game, style);
  const pace = style.inTime ? "in time" : `${style.clicks} clicks/s`;
  console.log(`\n${name}: ${pace}, ${style.attention * 100}% of the time`);

  for (const [index, keeper] of KEEPERS.entries()) {
    console.log(`\n  ${keeper.name}`);
    console.log("     min  since  glimmer/beat");
    const waiting = momentsOf(index);
    let last = 0;
    const finished = bot.playUntil(() => {
      const { playedMs, row, gathered, lattice } = game.state;
      for (const moment of waiting.filter(([, done]) => done(game))) {
        waiting.splice(waiting.indexOf(moment), 1);
        const rate = formatRate(game.totalPerBeat).padStart(10);
        const size = lattice ? `${lattice.columns}x${lattice.rows}, ` : "";
        const depths = row.map(({ depth }) => depth);
        const deep = `${Math.min(...depths)}-${Math.max(...depths)}`;
        console.log(
          `  ${minutes(playedMs)} ${minutes(playedMs - last)}  ${rate}  ${moment[0].padEnd(50)} ${size}${row.length} stones, depth ${deep}, total ${formatNumber(gathered)}`,
        );
        last = playedMs;
      }
      return game.canSing;
    }, 6 * 3_600_000);
    if (!finished) {
      console.log("  never got there");
      break;
    }
    for (const [missed] of waiting) console.log(`       -      -              ${missed}`);
    game.sing();
    game.greet();
  }
}
