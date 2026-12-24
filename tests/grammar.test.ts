import { describe, expect, it } from "vitest";
import { runesOf, spellOf } from "../src/content/grammar.ts";
import { WORKING_RUNES } from "../src/content/runes.ts";
import { fizzleLine, SELF } from "../src/content/spells.ts";

const read = (key: string) => spellOf(runesOf(key));

describe("three marks", () => {
  it.each([
    ["ora ora kel", { own: 3.75 }],
    ["ora vin kel", { own: 1.5, lend: 1.5 }],
    ["vin ora kel", { own: 2.5, lend: 1.75 }],
    ["lir ora kel", { own: 2.5, lend: 1.25, far: true }],
    ["lir vin ora", { boost: 0.3, far: true }],
    ["na ora kel", { own: 5.5, rest: 24 }],
    ["sul ora kel", { own: 2.25, keep: 0.05 }],
    ["mo ora kel", { own: 2, calm: 0.004 }],
  ])("are read from the front: %s", (key, expected) => {
    const spell = read(key)!;
    for (const [field, value] of Object.entries(expected)) {
      const actual = spell[field as keyof typeof expected];
      if (typeof value === "number") expect(actual, field).toBeCloseTo(value);
      else expect(actual, field).toBe(value);
    }
  });

  it("feed themselves when they end in self", () => {
    expect(read("ora kel ith")).toMatchObject({ own: 2.5, ...SELF });
    expect(read("ora sul ith")).toMatchObject({ keep: 0.22, ...SELF });
  });

  it("grow slowly and never strain when they start with hush as well", () => {
    const safe = read("mo kel ith")!;
    expect(safe.strain).toBeUndefined();
    expect(safe.swell!.most).toBeLessThan(SELF.swell.most);
    expect(safe.swell!.rate).toBeLessThan(SELF.swell.rate);
  });

  it("say what they're like, in words the player already has", () => {
    expect(read("vin ora kel")!.effect).toContain('"more again"');
  });

  it("can still mean nothing, and always say so the same way", () => {
    const nonsense = ["kel ora kel", "ora na sul", "vin vin kel", "ith kel ora"];
    for (const key of nonsense) {
      expect(read(key), key).toBeUndefined();
      expect(fizzleLine(key)).toBe(fizzleLine(key));
    }
  });

  it("mean something often enough to be worth guessing at", () => {
    const all = WORKING_RUNES.flatMap((a) =>
      WORKING_RUNES.flatMap((b) => WORKING_RUNES.map((c) => [a, b, c])),
    );
    const real = all.filter((phrase) => spellOf(phrase));
    expect(real.length).toBeGreaterThan(60);
    for (const phrase of real) expect(spellOf(phrase)!.effect).toMatch(/^[a-z .,'"-]+$/);
  });
});
