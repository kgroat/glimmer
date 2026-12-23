/** Plays verse one with a few kinds of player and prints when each moment arrives. */
import { FINDS } from "../src/content/finds.ts";
import { Bot, STYLES } from "../src/dev/bot.ts";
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

const MOMENTS: Moment[] = [
  ["counter", (game) => game.has("counter")],
  ["mark", (game) => game.has("mark")],
  ["traced", (game) => game.has("traced")],
  ["kel learned", (game) => game.has("learned:kel")],
  ["riverbed", (game) => game.has("riverbed")],
  ...FINDS.flatMap((find, index): Moment[] => {
    const name = `find ${index + 1}: ${find.line.slice(0, 34)}`;
    const found: Moment = [name, (game) => game.state.finds > index];
    const [newRune] = find.crystals?.[0]?.phrase ?? [];
    if (!newRune) return [found];
    return [found, [`${newRune} learned`, (game) => game.has(`learned:${newRune}`)]];
  }),
  ["the call", (game) => game.has("call")],
  ["ready to sing", (game) => game.canSing],
];

for (const [name, style] of Object.entries(STYLES)) {
  const game = new Game(newGame(), seeded(7));
  const bot = new Bot(game, style);
  const pace = "inTime" in style ? "in time" : `${style.clicks} clicks/s`;
  console.log(`\n${name}: ${pace}, ${style.attention * 100}% of the time`);
  console.log("   min  since  glimmer/beat  depths");
  let last = 0;
  for (const [moment, done] of MOMENTS) {
    if (!bot.playUntil(done)) {
      console.log(`  never reached: ${moment}`);
      break;
    }
    const { playedMs, row, gathered } = game.state;
    const rate = formatRate(game.totalPerBeat).padStart(8);
    const depths = row.map((crystal) => crystal.depth).join(",");
    console.log(
      `${minutes(playedMs)} ${minutes(playedMs - last)}  ${rate}  ${moment.padEnd(44)} [${depths}] total ${formatNumber(gathered)}`,
    );
    last = playedMs;
  }
}
