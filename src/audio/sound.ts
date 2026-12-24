import { type RuneId, RUNES } from "../content/runes.ts";
import type { Voice } from "../engine/game.ts";

export type Channel = "stones" | "effects" | "voice";
export type Volumes = Record<Channel, number>;

/** Overtones of a wet finger on a glass: pitch, loudness, and how long each one rings. */
const GLASS = [
  { ratio: 1, gain: 1, ring: 1 },
  { ratio: 2.005, gain: 0.32, ring: 0.6 },
  { ratio: 3.01, gain: 0.1, ring: 0.35 },
  { ratio: 5.43, gain: 0.05, ring: 0.18 },
];

/** The star's five notes, climbing. Any of them sounds right against any rune. */
const HUM = [72, 74, 76, 79, 81, 84, 86, 88, 91];

const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** A strained stone plays flat, by up to this many hundredths of a semitone. */
const MOST_FLAT = 45;

/** How far apart the star's words are, in seconds. */
const WORD_GAP = 0.42;

/**
 * All sound is synthesized. Nothing exists until `unlock` runs inside a click, which browsers
 * require, and which the first [polish] takes care of long before anything needs to be heard.
 */
export class Sound {
  #context: AudioContext | undefined;
  #channels: Record<Channel, GainNode> | undefined;
  #volumes: Volumes;
  /** While the star is speaking, the stones hold their breath. */
  #hushUntil = 0;
  #drone: GainNode | undefined;
  #droning = false;

  constructor(volumes: Volumes) {
    this.#volumes = volumes;
  }

  unlock(): void {
    if (this.#context) {
      // Phones also interrupt sound for calls and locked screens, so check for anything but running.
      if (this.#context.state !== "running") void this.#context.resume();
      return;
    }
    if (!("AudioContext" in globalThis)) return;
    const context = new AudioContext();
    const out = context.createDynamicsCompressor();
    out.connect(context.destination);
    const room = context.createConvolver();
    room.buffer = echoes(context);
    const wet = context.createGain();
    wet.gain.value = 0.35;
    room.connect(wet).connect(out);

    const channel = (): GainNode => {
      const gain = context.createGain();
      gain.connect(out);
      gain.connect(room);
      return gain;
    };
    this.#context = context;
    this.#channels = { stones: channel(), effects: channel(), voice: channel() };
    this.setVolumes(this.#volumes);
  }

  setVolumes(volumes: Volumes): void {
    this.#volumes = volumes;
    if (!this.#channels || !this.#context) return;
    for (const name of ["stones", "effects", "voice"] as const) {
      // Squared, because ears hear loudness on a curve.
      const loudness = volumes[name] ** 2;
      this.#channels[name].gain.setTargetAtTime(loudness, this.#context.currentTime, 0.03);
    }
  }

  /** Every stone in a column at once. Each one is quieter for the company, so it never shouts. */
  column(voices: readonly Voice[], delayMs: number, beatMs: number): void {
    const gain = 0.2 / Math.sqrt(voices.length);
    for (const [index, { notes, strain }] of voices.entries()) {
      // A hair apart, like fingers on a harp.
      this.#arpeggio(notes, delayMs + index * 22, beatMs, { gain, flat: strain ** 2 * MOST_FLAT });
    }
  }

  /** One stone's phrase, by itself. */
  phrase(runes: readonly RuneId[], beatMs = 1_000): void {
    this.#arpeggio(
      runes.flatMap((rune) => RUNES[rune].notes),
      0,
      beatMs,
      { gain: 0.2, flat: 0 },
    );
  }

  /** Notes in order, all of them started before the next beat. */
  #arpeggio(
    notes: readonly number[],
    delayMs: number,
    beatMs: number,
    { gain, flat }: { gain: number; flat: number },
  ): void {
    const start = this.#in(delayMs);
    if (start === null || start < this.#hushUntil) return;
    const gap = beatMs / 1_000 / Math.max(2, notes.length);
    for (const [index, note] of notes.entries()) {
      this.#ring("stones", note - flat / 100, start + index * gap, { gain, ring: 2.2 });
    }
  }

  /** The star speaks: the same notes, an octave up, softer and slower to arrive. */
  speak(runes: readonly RuneId[]): void {
    const start = this.#in(120);
    if (start === null) return;
    let at = start;
    for (const rune of runes) {
      const { notes, kind } = RUNES[rune];
      const gap = kind === "name" ? WORD_GAP * 0.75 : WORD_GAP;
      if (kind === "name") at += WORD_GAP / 2;
      for (const note of notes) {
        this.#ring("voice", note + 12, at, { gain: 0.16, ring: 3, attack: 0.05 });
        at += gap;
      }
    }
    this.#hushUntil = at + 0.3;
  }

  /** A polish in time with the pulse: a small bright note that climbs as the hum grows. */
  kept(hum: number): void {
    const start = this.#in(0);
    if (start === null || start < this.#hushUntil) return;
    const note = HUM[Math.min(hum, HUM.length) - 1] ?? 72;
    this.#ring("effects", note, start, { gain: 0.05, ring: 0.9 });
  }

  /** A rune's meaning coming clear: its own note, answered from an octave above. */
  learned(rune: RuneId): void {
    const start = this.#in(60);
    if (start === null) return;
    const [note = 60] = RUNES[rune].notes;
    for (const [index, step] of [0, 12, 19, 24].entries()) {
      this.#ring("effects", note + step, start + index * 0.13, { gain: 0.12, ring: 2.5 });
    }
  }

  /** Marks being cut: the phrase, quick and quiet. */
  carved(runes: readonly RuneId[]): void {
    const start = this.#in(0);
    if (start === null) return;
    for (const [index, rune] of runes.entries()) {
      const [note = 60] = RUNES[rune].notes;
      this.#ring("effects", note, start + index * 0.09, { gain: 0.14, ring: 1.2 });
    }
  }

  /** A harmony heard for the first time: its notes, stacked up one by one. */
  chord(runes: readonly RuneId[]): void {
    const start = this.#in(200);
    if (start === null) return;
    for (const [index, rune] of runes.entries()) {
      const [note = 60] = RUNES[rune].notes;
      this.#ring("effects", note + 12, start + index * 0.16, { gain: 0.1, ring: 3 });
    }
  }

  /** Letting go: everything that was kept, running down the scale. */
  released(): void {
    const start = this.#in(0);
    if (start === null) return;
    for (const [index, note] of HUM.toReversed().entries()) {
      this.#ring("effects", note, start + index * 0.07, { gain: 0.09, ring: 1.8 });
    }
  }

  /** Something low and steady under the lattice, hardly there. */
  drone(on: boolean): void {
    if (on === this.#droning || !this.#context || !this.#channels) return;
    this.#droning = on;
    if (!this.#drone) {
      this.#drone = this.#context.createGain();
      this.#drone.gain.value = 0;
      this.#drone.connect(this.#channels.stones);
      // Two notes a fifth apart, each a hair out of tune with itself, so it breathes.
      for (const [note, detune] of [
        [36, -3],
        [36, 4],
        [43, 2],
      ] as const) {
        const tone = this.#context.createOscillator();
        tone.frequency.value = hertz(note);
        tone.detune.value = detune;
        tone.connect(this.#drone);
        tone.start();
      }
    }
    this.#drone.gain.setTargetAtTime(on ? 0.025 : 0, this.#context.currentTime, on ? 2 : 0.3);
  }

  /** A phrase that means nothing: two dull notes that sag as they fade. */
  fizzled(): void {
    const start = this.#in(0);
    if (start === null) return;
    this.#ring("effects", 55, start, { gain: 0.13, ring: 0.35, bend: -3 });
    this.#ring("effects", 54, start + 0.12, { gain: 0.1, ring: 0.45, bend: -5 });
  }

  /** A stone cracking: a small plate, in another room. */
  cracked(): void {
    const start = this.#in(0);
    if (start === null) return;
    for (const [index, note] of [95, 90, 83].entries()) {
      this.#ring("effects", note, start + index * 0.045, { gain: 0.08, ring: 0.3, bend: -2 });
    }
    this.#ring("effects", 47, start, { gain: 0.14, ring: 0.6, bend: -4 });
  }

  /** The crack closing, a note at a time. */
  mended(): void {
    const start = this.#in(0);
    if (start === null) return;
    for (const [index, note] of [67, 71, 72].entries()) {
      this.#ring("effects", note, start + index * 0.11, { gain: 0.1, ring: 1.6 });
    }
  }

  /** One note, for scenes. */
  note(midi: number, channel: Channel = "voice", gain = 0.16): void {
    const start = this.#in(0);
    if (start !== null) this.#ring(channel, midi, start, { gain, ring: 3.5, attack: 0.03 });
  }

  #in(delayMs: number): number | null {
    if (this.#context?.state !== "running") return null;
    return this.#context.currentTime + delayMs / 1_000;
  }

  #ring(
    channel: Channel,
    midi: number,
    at: number,
    {
      gain,
      ring,
      attack = 0.012,
      bend = 0,
    }: { gain: number; ring: number; attack?: number; bend?: number },
  ): void {
    if (!this.#context || !this.#channels || this.#volumes[channel] === 0) return;
    for (const partial of GLASS) {
      const length = ring * partial.ring;
      const tone = this.#context.createOscillator();
      const envelope = this.#context.createGain();
      tone.frequency.setValueAtTime(hertz(midi) * partial.ratio, at);
      if (bend) {
        tone.frequency.exponentialRampToValueAtTime(
          hertz(midi + bend) * partial.ratio,
          at + length,
        );
      }
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(gain * partial.gain, at + attack);
      envelope.gain.setTargetAtTime(0, at + attack, length / 5);
      tone.connect(envelope).connect(this.#channels[channel]);
      tone.start(at);
      tone.stop(at + attack + length * 1.4);
    }
  }
}

/** A small stone room, made of fading noise. */
function echoes(context: AudioContext): AudioBuffer {
  const seconds = 2.6;
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      // Averaging takes the hiss off, the way stone walls do.
      smooth += (Math.random() * 2 - 1 - smooth) * 0.35;
      samples[i] = smooth * (1 - i / length) ** 3;
    }
  }
  return buffer;
}
