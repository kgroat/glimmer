import { describe, expect, it } from "vitest";
import { TUNING } from "../src/content/tuning.ts";
import { depthPower, lightPerBeat, skyStrength } from "../src/engine/light.ts";
import { crystal, rowOf } from "./helpers.ts";

const rounded = (light: number[]) => light.map((value) => Number(value.toFixed(3)));

describe("light", () => {
  it("comes from kel, and more from ora kel", () => {
    expect(lightPerBeat(rowOf("kel", "ora kel"))).toEqual([1, 2.5]);
  });

  it("is lent to both neighbors by vin kel", () => {
    expect(lightPerBeat(rowOf("kel", "vin kel", "kel", "kel"))).toEqual([2, 1, 2, 1]);
  });

  it("is multiplied beside vin ora, once for each side", () => {
    expect(rounded(lightPerBeat(rowOf("kel", "vin ora", "kel", "vin ora")))).toEqual([
      1.6, 0, 2.56, 0,
    ]);
  });

  it("never reaches a crystal that's blank or asleep", () => {
    const row = [crystal("vin kel"), crystal(""), crystal("kel", { awake: false })];
    expect(lightPerBeat(row)).toEqual([1, 0, 0]);
  });

  it("doubles at each depth milestone", () => {
    const [first = 0] = TUNING.deepenMilestones;
    expect(depthPower(first - 1)).toBe(first - 1);
    expect(depthPower(first)).toBe(first * 2);
  });

  it("is stronger under a brighter sky, but only where a phrase says kel", () => {
    const kel = skyStrength([{ verse: 1, brightness: 4, stars: [], slots: 0 }]);
    expect(kel).toBe(2);
    expect(rounded(lightPerBeat(rowOf("kel", "vin ora"), { kel, all: 1 }))).toEqual([3.2, 0]);
  });
});
