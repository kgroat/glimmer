import { describe, expect, it } from "vitest";
import { type ChordId, CHORDS } from "../src/content/chords.ts";
import { KEEPERS } from "../src/content/keepers/index.ts";
import { SPELLS } from "../src/content/spells.ts";
import { TUNING } from "../src/content/tuning.ts";
import { Bot, type BotStyle, STYLES } from "../src/dev/bot.ts";
import { Game } from "../src/engine/game.ts";
import { newGame, STONE_ID } from "../src/engine/state.ts";
import { childGame, lateGame } from "./helpers.ts";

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

  it("doesn't repeat its mistakes until it's made all of them", () => {
    const { game } = childGame("kel | kel", "kel | kel");
    game.state.spells = Object.keys(SPELLS);
    game.state.chords = Object.keys(CHORDS) as ChordId[];
    for (let minute = 0; minute < 36; minute++) game.update(60_000);
    const said = game.state.log.map(({ runes }) => runes.join(" "));
    expect(said.length).toBeGreaterThan(8);
    expect(new Set(said).size).toBe(said.length);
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
      game.state.gathered = KEEPERS[0]!.verse.brightnessBase * times;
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
      chapter: "playing",
    });
    expect(game.keeper?.name).toBe("the child");
    expect(state.row).toHaveLength(1);
    expect(state.row[0]).toMatchObject({ id: STONE_ID, awake: false });
    expect(state.known).toEqual(["kel", "ora", "vin"]);
    expect(state.spells).toEqual(["kel", "kel kel"]);
    expect(state.margins).toEqual({ 1: "look up." });
    expect(state.sky).toHaveLength(1);
    expect(state.sky[0]!.stars.map((star) => star.slot)).toEqual([1, 2, 3, 4]);
  });

  it("passes the stone to the Child, once, even if the page was closed during the song", () => {
    const { game: before } = lateGame(...SONG);
    before.sing();
    const game = new Game(before.state);
    game.greet();
    game.greet();
    expect(game.state.lines).toHaveLength(4);
    expect(game.state.lines.at(-1)).toEqual(["kel", "theodora"]);
  });
});

describe("a mark nobody can read yet", () => {
  it("can't be carved over", () => {
    const { game } = lateGame("kel", "vin kel");
    game.state.known = ["kel", "ora"];
    expect(game.carveProblem(game.state.row[1]!, ["ora", "kel"])).toBe("unread");
    expect(game.carve(1, ["ora", "kel"])).toBeNull();
    expect(game.carve(0, ["ora", "kel"])).toBe("carved");
  });

  it("is given back to anyone who carved over it in an earlier version", () => {
    const { game } = lateGame("kel", "ora kel");
    game.state.known = ["kel", "ora"];
    beats(game, 1);
    expect(game.state.known).toContain("vin");
  });
});

describe("the lattice", () => {
  it("starts when the quilt is found, with every stone still there", () => {
    const { game } = lateGame("kel", "ora kel", "vin kel", "kel");
    game.state.keeper = 2;
    game.state.known.push("sul");
    game.state.finds = KEEPERS[1]!.finds.findIndex(({ lattice }) => lattice);
    expect(game.search()).toBe(true);
    expect(game.state.lattice).toEqual({
      columns: 3,
      rows: 3,
      cells: [0, 1, 2, 3, null, null, null, null, null],
    });
    expect(game.has("lattice")).toBe(true);
  });

  it("is swept a column at a time, and still never loses light", () => {
    const { game, events } = childGame("kel | kel | .", "kel | . | kel");
    const before = game.state.glimmer;
    beats(game, 3);
    const fired = events.flatMap((event) => (event.type === "fired" ? [event.id] : []));
    expect(fired).toEqual([1, 5, 0, 3]);
    beats(game, 30);
    const waiting = game.state.row.reduce((sum, { charge }) => sum + charge, 0);
    expect(game.state.glimmer - before + waiting).toBeCloseTo(game.totalPerBeat * 33);
  });

  it("swaps stones, or moves one to an empty square", () => {
    const { game } = childGame("kel | ora kel", ". | vin kel");
    game.move(0, 3);
    expect(game.state.lattice!.cells).toEqual([3, 1, null, 0]);
    game.move(0, 2);
    expect(game.state.lattice!.cells).toEqual([3, 1, 0, null]);
    game.move(0, 9);
    expect(game.state.lattice!.cells).toEqual([3, 1, 0, null]);
  });

  it("writes down a harmony the first time it's heard", () => {
    const { game, events } = childGame("ora kel | kel", "vin kel | kel");
    beats(game, 6);
    expect(game.state.chords).toEqual(["home"]);
    expect(events.filter(({ type }) => type === "chord")).toHaveLength(1);
  });

  it("goes over a whole column with the comb, but not without it", () => {
    const { game } = childGame("kel | kel", "kel | kel");
    game.deepenColumn(0);
    expect(game.state.row.map(({ depth }) => depth)).toEqual([2, 1, 2, 1]);
    game.state.finds = 3;
    expect(game.deepenColumn(0)).toBe(false);
  });
});

describe("sul", () => {
  it("saves light up on top of what's gathered, but only so much", () => {
    const { game } = childGame("kel | sul", "kel | kel");
    beats(game, 10);
    expect(game.state.kept).toBeCloseTo(game.totalPerBeat * 0.12 * 10);
    beats(game, 10_000);
    expect(game.state.kept).toBeCloseTo(game.totalPerBeat * TUNING.keptBeats);
  });

  it("keeps the stones awake while the player is away", () => {
    const { game } = childGame("kel | sul", "kel | lir sul");
    const { playedMs } = game.state;
    game.update(24 * 3_600_000);
    expect(game.state.playedMs - playedMs).toBe(TUNING.awayCapMs + 300 * 60_000);
  });

  it("lets go of all of it when the player carves not in front, once", () => {
    const { game, events } = childGame("kel | sul", "kel | kel");
    beats(game, 100);
    const { kept, glimmer } = game.state;
    expect(game.carve(1, ["na", "sul"])).toBe("carved");
    beats(game, 2);
    expect(events.filter(({ type }) => type === "released")).toHaveLength(1);
    expect(game.state.row[1]!.phrase).toEqual(["sul"]);
    expect(game.state.kept).toBeLessThan(kept * 0.05);
    const cost = game.carveCost(["na", "sul"]);
    expect(game.state.glimmer - glimmer + cost).toBeGreaterThan(kept);
  });

  it("lets go of twice as much in a column that says wonder", () => {
    const released = [". | sul", ". | lir sul"].map((below) => {
      const { game, events } = childGame("kel | sul", below);
      game.state.kept = 1_000_000;
      game.carve(1, ["na", "sul"]);
      beats(game, 1);
      return events.flatMap((event) => (event.type === "released" ? [event.glimmer] : []))[0]!;
    });
    expect(released[1]! / released[0]!).toBeCloseTo(2, 1);
  });
});

describe("na kel", () => {
  it("saves up while it rests, and then lets it all go in one burst", () => {
    const { game, events } = childGame("na kel | .", ". | .");
    const before = game.state.glimmer;
    beats(game, 60);
    const bursts = events.filter((event) => event.type === "fired" && event.burst);
    expect(bursts.length).toBeLessThanOrEqual(3);
    const waiting = game.state.row[0]!.charge;
    expect(game.state.glimmer - before + waiting).toBeCloseTo(game.totalPerBeat * 60);
    expect(game.soundsIn(1).concat(game.soundsIn(2))).toEqual([]);
  });
});

describe("lir", () => {
  it("brings stones while there's room, and then makes more", () => {
    const { game } = childGame("lir kel | ora lir", "kel | .");
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const { reached } = game.state;
      while (game.state.reached === reached) beats(game, 1);
      const { columns, rows } = game.state.lattice!;
      seen.push(`${columns}x${rows}, ${game.state.row.length} stones`);
    }
    expect(seen).toEqual([
      "2x2, 4 stones",
      "3x2, 4 stones",
      "3x2, 5 stones",
      "3x2, 6 stones",
      "3x3, 6 stones",
      "3x3, 7 stones",
    ]);
  });

  it("keeps every stone where it was when the lattice grows", () => {
    const { game } = childGame("lir kel | ora lir", "kel | vin kel");
    while (game.state.reached === 0) beats(game, 1);
    expect(game.state.lattice!.cells).toEqual([0, 1, null, 2, 3, null]);
  });

  it("stops growing at five by four, and brings back light instead", () => {
    const line = "ora lir | kel | kel | kel | kel";
    const { game } = childGame(line, line, line, line);
    while (game.state.reached === 0) beats(game, 1);
    expect(game.state.lattice).toMatchObject({ columns: 5, rows: 4 });
    expect(game.state.row).toHaveLength(20);
    expect(game.state.lines).toContain(
      "it reaches a long way out, and brings back a handful of light.",
    );
  });
});

describe("questions", () => {
  const asking = () => {
    const child = childGame("kel | kel", "kel | kel");
    child.game.state.seen["you-learned"] = 0;
    beats(child.game, 61);
    return child;
  };

  it("wait for an answer, remember it, and teach what was asked", () => {
    const { game } = asking();
    expect(game.question?.runes).toEqual(["who", "you", "?"]);
    game.answer(9);
    expect(game.question).toBeDefined();
    game.answer(1);
    expect(game.question).toBeUndefined();
    expect(game.state.answers).toEqual({ who: 1 });
    expect(game.state.known).toContain("who");
    beats(game, 11);
    expect(game.has("small")).toBe(true);
  });

  it("are remembered after the verse is sung", () => {
    const { game } = asking();
    game.answer(2);
    game.state.lattice = null;
    game.state.keeper = 1;
    game.state.row = lateGame(...SONG).game.state.row;
    expect(game.sing()).toBe(true);
    expect(game.state.answers).toEqual({ who: 2 });
  });
});

describe("the star getting carried away", () => {
  it("is far too bright, then dark, and then as it was", () => {
    const { game } = childGame("kel | kel", "kel | kel");
    const usual = game.totalPerBeat;
    game.state.seen["learned:lir"] = game.state.beats - 75;
    beats(game, 1);
    expect(game.totalPerBeat).toBe(usual * TUNING.surgeLight);
    beats(game, TUNING.surgeBeats);
    expect(game.dark).toBe(true);
    expect(game.totalPerBeat).toBe(0);
    expect(game.soundsIn(1)).toEqual([]);
    beats(game, TUNING.darkBeats);
    expect(game.dark).toBe(false);
    expect(game.totalPerBeat).toBe(usual);
  });
});

describe("humming", () => {
  it("never stops completely for the Child", () => {
    const { game } = childGame("kel | kel", "kel | kel");
    beats(game, 20);
    expect(game.state.hum).toBe(3);
  });
});

describe("the whole game so far", () => {
  // The bot finishes in a few seconds at most, so every kind of player gets to try.
  it.each(Object.entries(STYLES))(
    "can be finished, a sitting for each verse: %s",
    (_, style: BotStyle) => {
      const game = new Game(newGame());
      const bot = new Bot(game, style);
      for (const [index, keeper] of KEEPERS.entries()) {
        expect(game.state.keeper).toBe(index + 1);
        expect(bot.playUntil((other) => other.has("call"), 3 * 3_600_000)).toBe(true);
        const minutes = game.state.playedMs / 60_000;
        expect(minutes).toBeGreaterThan(20);
        expect(minutes).toBeLessThan(75);

        expect(bot.playUntil((other) => other.canSing, 1_200_000)).toBe(true);
        expect(game.state.known).toEqual(expect.arrayContaining([...new Set(keeper.verse.melody)]));
        expect(game.state.known).not.toContain("theodora");
        expect(game.sing()).toBe(true);
        game.greet();
      }
      expect(game.state.chapter).toBe("waiting");
      expect(game.state.sky).toHaveLength(KEEPERS.length);
      expect(game.state.lines.at(-1)).toEqual(["small", "?"]);
      // The very first message, from the Finder's life, can be read by the end of the Child's.
      expect(game.state.known).toEqual(expect.arrayContaining(["that", "tickle"]));
    },
    20_000,
  );
});
