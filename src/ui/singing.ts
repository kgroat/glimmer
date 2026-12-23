import { RUNES } from "../content/runes.ts";
import { KEEPERS } from "../content/keepers/index.ts";
import type { Sound } from "../audio/sound.ts";
import type { Board } from "../engine/board.ts";
import { type Constellation, STONE_ID } from "../engine/state.ts";
import { el } from "./dom.ts";
import { starPlace } from "./sky.ts";
import { drawCrystal } from "./stones.ts";

const NOTE_MS = 1_150;
const LINE_MS = 4_600;
const RISE_MS = 7_000;

interface Singing {
  readonly board: Board;
  /** The places that play the verse, in order. */
  readonly path: readonly number[];
  readonly constellation: Constellation;
  readonly sound: Sound;
  readonly calm: boolean;
  /** 1 is real time. Only the developer panel asks for anything else. */
  readonly speed: number;
  /** Called when the crystals reach the top, to bring in the sky behind them. */
  readonly showSky: () => void;
}

/**
 * The end of a Keeper's life. The stones play the verse once, slowly. Then every crystal rises at
 * once and becomes a star, and only the first stone stays behind.
 *
 * The game has already moved on by the time this plays, so closing the page here loses nothing.
 */
export async function playSinging({
  board,
  path,
  constellation,
  sound,
  calm,
  speed,
  showSky,
}: Singing) {
  const verse = KEEPERS[constellation.verse - 1]?.verse;
  if (!verse) return;
  const crystals = [...board.places.entries()].flatMap(([place, crystal]) =>
    crystal ? [{ place, crystal }] : [],
  );
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms / speed));

  const caption = el("p", { class: "caption", aria: { live: "polite" } });
  const cells = board.places.map((crystal) => {
    const cell = el("span", { class: "crystal" });
    if (crystal) drawCrystal(cell, crystal, Object.keys(RUNES) as (keyof typeof RUNES)[]);
    return cell;
  });
  const row = el("div", { class: board.rows > 1 ? "row lattice" : "row" }, ...cells);
  row.style.setProperty("--columns", String(board.columns));
  const stage = el("div", { class: "stage" }, row, caption);
  document.body.append(stage);
  document.body.classList.add("in-scene");

  const say = async (line: string, ms = LINE_MS) => {
    caption.classList.remove("shown");
    await wait(600);
    caption.textContent = line;
    caption.classList.add("shown");
    await wait(ms - 600);
  };

  await wait(900);
  const [first = "", ...others] = verse.singing;
  void say(first);
  await wait(1_800);
  for (const [index, place] of path.entries()) {
    sound.phrase(board.places[place]?.phrase ?? [], 0, NOTE_MS);
    cells[place]?.classList.add("singing");
    if (index === Math.floor(path.length / 2))
      for (const line of others) void say(line, NOTE_MS * 4);
    await wait(NOTE_MS);
  }
  await wait(1_600);
  caption.classList.remove("shown");

  // Everything lets go of the ground at once.
  for (const [index, { place, crystal }] of crystals.entries()) {
    const cell = cells[place]!;
    if (crystal.id === STONE_ID) {
      cell.classList.add("asleep");
      continue;
    }
    cell.classList.add("rising");
    if (calm) continue;
    const box = cell.getBoundingClientRect();
    const { x, y } = starPlace(constellation, place, crystal.phrase);
    const dx = (innerWidth * x) / 100 - (box.left + box.width / 2);
    const dy = (innerHeight * y) / 100 - (box.top + box.height / 2);
    cell.animate(
      [
        { transform: "none" },
        { transform: `translate(${dx * 0.15}px, ${dy * 0.3}px) scale(0.9)`, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.12)` },
      ],
      {
        duration: RISE_MS / speed,
        delay: (index * (1_120 / crystals.length)) / speed,
        easing: "ease-in-out",
        fill: "both",
      },
    );
  }
  for (const [index, { crystal }] of crystals.entries()) {
    const [rune = "kel"] = crystal.phrase;
    const [note = 60] = RUNES[rune].notes;
    if (crystal.id !== STONE_ID) sound.note(note + 12, "voice", 0.1);
    await wait(RISE_MS / crystals.length + (index === crystals.length - 1 ? 900 : 0));
  }

  showSky();
  for (const cell of stage.querySelectorAll(".rising")) cell.classList.add("gone");
  await wait(3_200);
  for (const line of verse.sky) await say(line);
  await wait(1_200);
  for (const line of verse.closing) await say(line, LINE_MS + 800);

  caption.classList.remove("shown");
  stage.classList.add("done");
  await wait(2_400);
  stage.remove();
  document.body.classList.remove("in-scene");
}
