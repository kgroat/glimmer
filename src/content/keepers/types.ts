import type { GameState } from "../../engine/state.ts";
import type { MessageId } from "../messages.ts";
import type { RuneId, Word } from "../runes.ts";

/** Everything that makes one verse of the game different from the others. */
export interface Keeper {
  /** How the notebook refers to them. */
  readonly name: string;
  readonly quirk: Quirk;
  /** Glimmer to trace the first mark. */
  readonly firstTrace: number;
  readonly place: Place;
  readonly words: Words;
  /** What turns up, in order. The player never sees what's next, only what it costs. */
  readonly finds: readonly Find[];
  readonly story: readonly StoryBeat[];
  readonly questions?: Readonly<Record<string, Question>>;
  readonly memories?: Readonly<Record<string, Memory>>;
  readonly verse: Verse;
}

/** How this Keeper changes the rules. */
export interface Quirk {
  /** Chance that the star copies a carving onto a blank stone. */
  readonly echoCarve: number;
  readonly echoDeepen: number;
  /** How often the star tries a phrase. Every second try is a hint, if any are left to give. */
  readonly tryEveryMs: number;
  /** The hum never gets quieter than this. */
  readonly humFloor: number;
  /** Multiplies what a polish is worth. */
  readonly polish: number;
  /** Multiplies how fast they work out what a mark means. */
  readonly study: number;
  /** Multiplies the cost of carving something nobody has tried. */
  readonly trial: number;
}

/** Where this Keeper finds stones. */
export interface Place {
  /** Told on the first look around. */
  readonly arrive: string;
  readonly name: string;
  readonly idle: string;
  /** What the button says. */
  readonly verb: string;
  /** Shown once there's nothing left to find. */
  readonly done: string;
  /** What happens when the lattice reaches for more. A Keeper without one never has a lattice. */
  readonly reach?: Reach;
}

export interface Reach {
  /** As big as the lattice gets. */
  readonly most: Size;
  /** Told, in turn, when a stone comes by itself. */
  readonly arriving: readonly string[];
  readonly grown: string;
  /** Told when there's nowhere left to grow. */
  readonly nothing: string;
}

export interface Words {
  readonly traced: string;
  readonly carved: string;
  readonly echo: string;
  /** The first time a stone cracks. */
  readonly cracked?: string;
  /** Notes in this Keeper's own hand, written when these things happen. */
  readonly notes: Readonly<Record<string, string>>;
}

export interface Find {
  readonly cost: number;
  readonly line: string;
  readonly crystals?: readonly FoundCrystal[];
  /** Adds to the glimmer in every polish. */
  readonly polish?: number;
  /** Adds this share of a beat's light to every polish. */
  readonly polishShare?: number;
  /** New limit on how loud the hum gets when the player polishes in time. */
  readonly hum?: number;
  /** New length of a beat, in milliseconds. */
  readonly beatMs?: number;
  /** Multiplies all the light the stones give. */
  readonly light?: number;
  /** Multiplies what it costs to go over a stone's marks. */
  readonly deepenCost?: number;
  /** Adds to what every harmony multiplies by. */
  readonly harmony?: number;
  /** Lets the player go over a whole column of stones at once, or all of them. */
  readonly comb?: "column" | "all";
  /** New limit on how many marks fit on a stone. */
  readonly marks?: number;
  /** Lets the player carve the last thing they carved again, in one go. */
  readonly stamp?: boolean;
  /** Multiplies what it costs to mend a stone. */
  readonly mendCost?: number;
  /** Multiplies how fast stones strain. */
  readonly strain?: number;
  /** Turns the row of stones into a lattice this big. */
  readonly lattice?: Size;
  /** A story flag, for finds that start something. */
  readonly flag?: string;
}

export interface Size {
  readonly columns: number;
  readonly rows: number;
}

export interface FoundCrystal {
  readonly shape: Shape;
  /** Polishes it takes to clean. */
  readonly grime: number;
  /** Marks waiting under the mud. */
  readonly phrase?: readonly RuneId[];
  /** Glimmer it costs to trace those marks. Without it, they're already awake. */
  readonly trace?: number;
  readonly cleanLine: string;
}

export type Shape = "stone" | "spire" | "shard" | "twin-left" | "twin-right";

/**
 * Moments that happen by themselves, once per Keeper. Each one leaves a flag behind, and the
 * interface uses those flags to decide what the player has earned the right to see.
 */
export interface StoryBeat {
  readonly id: string;
  /** Wait this many beats after another flag was set. */
  readonly after?: readonly [flag: string, beats: number];
  readonly when?: (state: GameState) => boolean;
  readonly line?: string;
  readonly says?: MessageId;
  /** Runes to show in the story again, without the star saying anything new. */
  readonly shows?: readonly Word[];
  /** The star asks one of the Keeper's `questions`. */
  readonly asks?: string;
  /** The star remembers how an earlier Keeper answered one of its questions. */
  readonly recalls?: string;
  /** The Keeper reads something the player wrote in the notebook in an earlier life. */
  readonly margins?: boolean;
  /** A story rune whose meaning comes clear. */
  readonly teaches?: RuneId;
  /** Something the Keeper writes in the notebook. */
  readonly note?: string;
  /** The star gets carried away: far too much light, and then none at all. */
  readonly surge?: boolean;
}

/** Something the star wants to know. It waits for an answer, and remembers which one it got. */
export interface Question {
  readonly runes: readonly Word[];
  /** Told as the star asks. */
  readonly line: string;
  readonly answers: readonly Answer[];
  /** Story runes the player understands after answering, and the line that says so. */
  readonly teaches?: readonly RuneId[];
  readonly meaning?: string;
}

export interface Answer {
  readonly label: string;
  readonly line: string;
  /** What the star says back. */
  readonly says?: readonly Word[];
}

/** What the star does when it thinks of an answer it got once, long ago. */
export interface Memory {
  readonly runes: readonly Word[];
  /** One for each answer, in the same order as the question had them. */
  readonly lines: readonly string[];
  /** For when nobody ever answered. */
  readonly unanswered: string;
}

/** Singing its verse ends a Keeper's life. */
export interface Verse {
  /** The notes the stones have to play, in order, across crystals that touch. */
  readonly melody: readonly RuneId[];
  /** The star singing it. The same runes as the melody, and then the signature. */
  readonly call: MessageId;
  /** Total glimmer in one life for the second level of brightness. Each level after needs double. */
  readonly brightnessBase: number;
  /** What its constellation makes stronger, for every Keeper after. */
  readonly gift: "kel" | "harmony" | "calm";
  /** Told while the stones play the verse. */
  readonly singing: readonly string[];
  /** Told as the stars settle into the sky. */
  readonly sky: readonly string[];
  /** The Keeper's last lines. */
  readonly closing: readonly string[];
}
