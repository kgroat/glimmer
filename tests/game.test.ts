import { describe, expect, it } from "vitest";
import { VERSES } from "../src/content/verses.ts";
import { TUNING } from "../src/content/tuning.ts";
import { Bot, type BotStyle, STYLES } from "../src/dev/bot.ts";
import { Game } from "../src/engine/game.ts";
import { newGame, STONE_ID } from "../src/engine/state.ts";
import { lateGame } from "./helpers.ts";

const SONG = ["kel", "ora kel", "vin kel", "vin ora", "kel kel"] as const;

const polish = (game: Game, times: number) => {
  for (let i = 0; i < times; i++) game.polish();
};
const beats = (game: Game, count: number) => {
  for (let i = 0; i < count; i++) game.update(game.beatMs);
};

describe("the opening", () => {
  it("shows nothing before it's earned", () => {
    const game = new Game(newGame());
    expect(game.state.lines).toEqual(["a dull stone."]);
    polish(game, 14);
    expect(game.has("counter")).toBe(false);
    polish(game, 1);
    expect(game.has("counter")).toBe(true);
    expect(game.trace(STONE_ID)).toBe(false);
  });

  it("logs the first message without ever showing it in the story", () => {
    const game = new Game(newGame());
    polish(game, 34);
    expect(game.state.log).toEqual([{ keeper: 1, runes: ["that", "tickle", "theodora"] }]);
    expect(game.state.lines.every((line) => typeof line === "string")).toBe(true);
  });

  it("gives nothing by itself until the stone is traced, then one glimmer a beat", () => {
    const game = new Game(newGame());
    polish(game, 60);
    beats(game, 10);
    expect(game.state.glimmer).toBe(60);
    expect(game.trace(STONE_ID)).toBe(true);
    beats(game, 10);
    expect(game.state.glimmer).toBe(60 - TUNING.firstTrace + 10);
  });

  it("teaches kel after enough beats", () => {
    const game = new Game(newGame());
    polish(game, 60);
    game.trace(STONE_ID);
    beats(game, TUNING.studyBeats["kel"]! - 1);
    expect(game.state.known).toEqual([]);
    beats(game, 1);
    expect(game.state.known).toEqual(["kel"]);
    expect(game.state.spells).toEqual(["kel"]);
  });
});

describe("the pulse", () => {
  it("never loses light, however many stones it has to visit", () => {
    const { game } = lateGame("kel", "kel", "ora kel");
    const before = game.state.glimmer;
    beats(game, 31);
    // Whatever hasn't been paid out yet is waiting in the stones.
    const waiting = game.state.row.reduce((sum, { charge }) => sum + charge, 0);
    expect(game.state.glimmer - before + waiting).toBeCloseTo(game.totalPerBeat * 31);
    expect(waiting).toBeLessThan(game.totalPerBeat * game.state.row.length);
  });

  it("doesn't care how time is sliced", () => {
    const whole = lateGame("kel", "vin kel", "ora kel").game;
    const sliced = lateGame("kel", "vin kel", "ora kel").game;
    whole.update(60_000);
    for (let i = 0; i < 6_000; i++) sliced.update(10);
    expect(sliced.state.glimmer).toBeCloseTo(whole.state.glimmer);
    expect(sliced.state.beats).toBe(whole.state.beats);
  });

  it("only keeps going for so long while the player is away", () => {
    const hour = lateGame("kel").game;
    const week = lateGame("kel").game;
    hour.update(3_600_000);
    week.update(7 * 24 * 3_600_000);
    expect(week.state.glimmer).toBe(hour.state.glimmer);
    expect(week.state.playedMs).toBe(TUNING.awayCapMs);
  });
});

describe("polishing in time", () => {
  /** One polish on each pulse, `offset` of a beat late (or early, if it's negative). */
  const keepTime = (game: Game, count: number, offset = 0) => {
    game.update(game.beatMs * (1 + offset) - game.state.beatPhase);
    for (let i = 0; i < count; i++) {
      game.polish();
      game.update(game.beatMs);
    }
  };

  it.each([0, 0.2, -0.2])("builds a hum that makes each stroke worth more: %d", (offset) => {
    const { game, events } = lateGame("kel");
    game.state.finds = 0;
    keepTime(game, 8, offset);
    const hums = events.flatMap((event) => (event.type === "kept" ? [event.hum] : []));
    expect(hums).toEqual([1, 2, 3, 4, 5, 6, 6, 6]);
  });

  it("pays for the hum, on top of what the stones give", () => {
    const { game } = lateGame("kel");
    game.state.finds = 0;
    keepTime(game, 3);
    const before = game.state.glimmer;
    game.polish();
    expect(game.state.glimmer - before).toBe(4);
    game.polish();
    expect(game.state.glimmer - before).toBe(5);
  });

  it("gets louder with the snail shell", () => {
    const { game } = lateGame("kel");
    game.state.finds = 3;
    keepTime(game, 12);
    expect(game.state.hum).toBe(9);
  });

  it("isn't something holding the button down can do", () => {
    const { game } = lateGame("kel");
    game.state.finds = 0;
    let loudest = 0;
    for (let ms = 0; ms < 60_000; ms += 180) {
      game.polish();
      loudest = Math.max(loudest, game.state.hum);
      game.update(180);
    }
    expect(loudest).toBe(1);
  });

  it("fades a step at a time when the player stops", () => {
    const { game } = lateGame("kel");
    game.state.finds = 0;
    keepTime(game, 6);
    const { hum } = game.state;
    beats(game, 3);
    expect(game.state.hum).toBe(hum - 3);
    beats(game, 10);
    expect(game.state.hum).toBe(0);
  });

  it("teaches kel sooner, and gets the star's attention first", () => {
    const patient = new Game(newGame());
    const musical = new Game(newGame());
    for (const game of [patient, musical]) {
      polish(game, 60);
      game.trace(STONE_ID);
    }
    beats(patient, 30);
    keepTime(musical, 30);
    expect(patient.state.known).toEqual([]);
    expect(musical.state.known).toEqual(["kel"]);
    expect(musical.has("again")).toBe(true);
    expect(musical.state.seen["again"]).toBeLessThan(musical.state.seen["learned:kel"]!);
    expect(musical.has("keep-time")).toBe(false);
  });
});

describe("carving", () => {
  it("wakes a crystal and remembers the spell", () => {
    const { game } = lateGame("kel", "");
    expect(game.carve(1, ["kel", "kel"])).toBe("carved");
    expect(game.state.row[1]).toMatchObject({ awake: true, phrase: ["kel", "kel"] });
    expect(game.state.spells).toContain("kel kel");
  });

  it("gives half back when a phrase fizzles, and leaves the old marks alone", () => {
    const { game, events } = lateGame("kel");
    const before = game.state.glimmer;
    const cost = game.carveCost(["ora", "ora"]);
    expect(game.carve(0, ["ora", "ora"])).toBe("fizzled");
    expect(before - game.state.glimmer).toBe(cost / 2);
    expect(game.state.row[0]!.phrase).toEqual(["kel"]);
    expect(game.state.fizzles).toEqual(["ora ora"]);
    expect(events.at(-1)?.type).toBe("fizzled");
  });

  it("refuses what the player doesn't know, can't afford, or already has", () => {
    const { game } = lateGame("kel");
    game.state.known = ["kel"];
    expect(game.carve(0, ["ora", "kel"])).toBeNull();
    expect(game.carve(0, ["kel"])).toBeNull();
    game.state.glimmer = 0;
    expect(game.carve(0, ["kel", "kel"])).toBeNull();
  });

  it("keeps a crystal's depth when its marks change", () => {
    const { game } = lateGame("kel");
    game.deepen(0);
    game.carve(0, ["ora", "kel"]);
    expect(game.state.row[0]!.depth).toBe(2);
  });
});

describe("the star", () => {
  it("copies the first carving onto the twin, once the twin is clean", () => {
    const { game } = lateGame("kel", "", "");
    const twin = game.state.row[2]!;
    Object.assign(twin, { shape: "twin-right", grime: 1 });
    game.carve(1, ["ora", "kel"]);
    beats(game, 10);
    expect(twin.phrase).toEqual([]);
    game.select(2);
    game.polish();
    expect(twin).toMatchObject({ phrase: ["ora", "kel"], awake: true });
  });

  it("hints at every spell the player hasn't found, about ten minutes apart", () => {
    const { game, events } = lateGame("kel");
    game.state.spells = ["kel", "ora kel", "vin kel"];
    for (let minute = 0; minute < 25; minute++) game.update(60_000);
    const said = events.filter((event) => event.type === "message");
    const real = said.filter(({ message }) =>
      ["kel kel", "vin ora"].includes(message.runes.join(" ")),
    );
    expect(said).toHaveLength(5);
    expect(real).toHaveLength(3);
  });
});

describe("singing", () => {
  it("needs the whole melody", () => {
    const { game } = lateGame(...SONG.slice(0, 4));
    expect(game.canSing).toBe(false);
    expect(game.sing()).toBe(false);
  });

  it("shines brighter the more light has been gathered", () => {
    const { game } = lateGame(...SONG);
    const levels = [0.5, 1, 2, 4, 8, 100].map((times) => {
      game.state.gathered = TUNING.brightnessBase * times;
      return game.brightness;
    });
    expect(levels).toEqual([1, 2, 3, 4, 5, 5]);
  });

  it("takes everything but knowledge, and leaves the stone on the ground", () => {
    const { game } = lateGame(...SONG);
    game.state.margins[1] = "look up.";
    game.state.spells = ["kel", "kel kel"];
    game.move(STONE_ID, 0);
    expect(game.sing()).toBe(true);

    const { state } = game;
    expect(state).toMatchObject({
      keeper: 2,
      glimmer: 0,
      gathered: 0,
      finds: 0,
      chapter: "waiting",
    });
    expect(state.row).toHaveLength(1);
    expect(state.row[0]).toMatchObject({ id: STONE_ID, awake: false });
    expect(state.known).toEqual(["kel", "ora", "vin"]);
    expect(state.spells).toEqual(["kel", "kel kel"]);
    expect(state.margins).toEqual({ 1: "look up." });
    expect(state.sky).toHaveLength(1);
    expect(state.sky[0]!.stars.map((star) => star.slot)).toEqual([1, 2, 3, 4]);
  });

  it("passes the stone to the Child, once", () => {
    const { game } = lateGame(...SONG);
    game.sing();
    game.greet();
    game.greet();
    expect(game.state.lines).toHaveLength(4);
    expect(game.state.lines.at(-1)).toEqual(["kel", "theodora"]);
  });
});

describe("the whole of verse one", () => {
  // The bot finishes in well under a second, so every kind of player gets to try.
  it.each(Object.entries(STYLES))("can be finished in one sitting: %s", (_, style: BotStyle) => {
    const game = new Game(newGame());
    const bot = new Bot(game, style);
    expect(bot.playUntil((other) => other.has("call"), 3 * 3_600_000)).toBe(true);
    const minutes = game.state.playedMs / 60_000;
    expect(minutes).toBeGreaterThan(35);
    expect(minutes).toBeLessThan(75);

    expect(bot.playUntil((other) => other.canSing, 600_000)).toBe(true);
    expect(game.state.known).toEqual(expect.arrayContaining(["kel", "ora", "vin"]));
    expect(game.state.known).not.toContain("theodora");
    expect(game.sing()).toBe(true);
    expect(game.state.keeper).toBe(VERSES.length + 1);
  });
});
