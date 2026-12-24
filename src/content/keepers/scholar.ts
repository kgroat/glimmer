import type { GameState } from "../../engine/state.ts";
import type { Find, Keeper, Memory, Question, StoryBeat } from "./types.ts";

const knows = (s: GameState, ...runes: readonly GameState["known"][number][]) =>
  runes.every((rune) => s.known.includes(rune));

/** Whether this happened at least so many beats ago. */
const longSince = (s: GameState, flag: string, beats: number) =>
  s.beats >= (s.seen[flag] ?? Infinity) + beats;

const finds: readonly Find[] = [
  {
    cost: 25,
    line: "a drawer marked: spoons. there's a stone in it.",
    crystals: [
      { shape: "spire", grime: 8, cleanLine: "clean. you write on the label: not a spoon." },
    ],
  },
  {
    cost: 80,
    line: "a drawer marked: stones. it's full of spoons. one of them is very good at mud.",
    polish: 4,
  },
  {
    cost: 250,
    line: "a stone, holding a door open. you thank it, and let it go.",
    crystals: [{ shape: "shard", grime: 8, cleanLine: "clean. a long way off, a door closes." }],
  },
  {
    cost: 800,
    line: "two stones in one envelope, addressed to each other.",
    crystals: [
      {
        shape: "twin-left",
        grime: 10,
        cleanLine: "clean. on the back it says: to the one on the right.",
      },
      {
        shape: "twin-right",
        grime: 10,
        cleanLine: "clean. on the back it says: to the one on the left.",
      },
    ],
  },
  {
    cost: 2_200,
    line: "an old map, folded into squares. a stone fits on every one.",
    lattice: { columns: 4, rows: 3 },
    flag: "lattice",
  },
  {
    cost: 6_500,
    line: "an engraver's needle, thin as a whisker. there's room for a third mark on every stone.",
    marks: 3,
    flag: "needle",
  },
  {
    cost: 18_000,
    line: "a paperweight. it's a stone, and it takes its work very seriously.",
    crystals: [
      { shape: "stone", grime: 14, cleanLine: "clean. you promise it there'll still be paper." },
    ],
  },
  {
    cost: 28_000,
    line: "a stone, pressed between two pages of the dictionary, under s.",
    crystals: [{ shape: "shard", grime: 14, cleanLine: "clean, and only slightly flatter." }],
    flag: "dictionary",
  },
  {
    cost: 38_000,
    line: "a pen with five nibs, for ruling music. it goes over a whole column at once.",
    comb: "column",
    flag: "pen",
  },
  {
    cost: 70_000,
    line: "a metronome. it won't stop, so you put it in charge.",
    beatMs: 860,
    hum: 9,
  },
  {
    cost: 240_000,
    line: "a box. in the box, a box. in that box, a stone.",
    crystals: [
      {
        shape: "spire",
        grime: 14,
        phrase: ["kel", "ith"],
        trace: 100_000,
        cleanLine: "two marks. the second isn't in the notebook. it seems to be looking at itself.",
      },
    ],
  },
  {
    cost: 900_000,
    line: "a pot of glue. the label says: for teacups, stones and pride.",
    mendCost: 0.4,
  },
  {
    cost: 2_500_000,
    line: "a drawer marked: quiet please. the stone inside is wearing three scarves.",
    crystals: [
      {
        shape: "shard",
        grime: 16,
        phrase: ["mo"],
        trace: 800_000,
        cleanLine: "one mark, very low down. you notice that you're whispering.",
      },
    ],
  },
  {
    cost: 8_000_000,
    line: "a lamp with a green shade. everything under it looks more certain.",
    light: 1.5,
    flag: "lamp",
  },
  {
    cost: 25_000_000,
    line: "a rubber stamp. it remembers the last thing it said.",
    stamp: true,
    flag: "stamp",
  },
  {
    cost: 70_000_000,
    line: "a stone you lent to somebody years ago, with a thank you note.",
    crystals: [{ shape: "stone", grime: 20, cleanLine: "clean. they took good care of it." }],
    flag: "lent",
  },
  {
    cost: 160_000_000,
    line: "a paint roller, for some reason. it goes over every stone on the map at once.",
    comb: "all",
    flag: "roller",
  },
  {
    cost: 320_000_000,
    line: "a tuning fork. the whole map leans in to listen.",
    harmony: 0.4,
    flag: "fork",
  },
  {
    cost: 650_000_000,
    line: "a cup of tea, still hot. you drink it, and every stone relaxes.",
    strain: 0.7,
    flag: "tea",
  },
  {
    cost: 1_200_000_000,
    line: "a pocket watch that runs fast. the pulse believes every word.",
    beatMs: 700,
    flag: "watch",
  },
  {
    cost: 2_200_000_000,
    line: "an eraser, worn down to a crumb. somebody here was wrong for years, and kept going.",
    deepenCost: 0.6,
    flag: "eraser",
  },
  {
    cost: 3_800_000_000,
    line: "a drawer nobody has ever opened. there's a note in it, in your handwriting. it says: well done.",
    light: 1.6,
  },
];

const story: readonly StoryBeat[] = [
  {
    id: "counter",
    when: (s) => s.polishes >= 4,
    line: "page one says: polish it. you sharpen a pencil, write down the time, and polish it.",
  },
  {
    id: "mark",
    when: (s) => s.polishes >= 14,
    line: "page two says: there is something carved beneath the grime. there is. you tick it off.",
  },
  {
    id: "you-again",
    after: ["traced", 5],
    says: "youAgain",
    note: 'it said: "you again?" we have never met.',
  },
  {
    id: "look",
    after: ["traced", 13],
    line: "the archive is through that door. nobody has opened most of the drawers.",
  },
  { id: "hum", when: (s) => s.hum >= 3 },
  { id: "margins", after: ["outside", 25], margins: true },
  {
    id: "deepen",
    after: ["carved", 3],
    line: "the notebook says to go over the marks again. the part about your hand is underlined.",
  },
  { id: "order", when: (s) => s.row.length >= 3 },
  {
    id: "no-frog",
    after: ["outside", 70],
    line: "there are two pages about a frog, in two different hands. you look under the desk.",
    note: "no frog observed.",
  },
  {
    id: "critic",
    after: ["outside", 110],
    line: "the notebook says it likes to be hummed to. you clear your throat, and hum.",
    says: "critic",
    note: "hummed at it. it wrote four marks, and i can only read the first. i expect it's praise.",
  },
  {
    id: "sweep",
    after: ["lattice", 6],
    line: "the light crosses the map from west to east, a column at a time.",
  },
  {
    id: "rule",
    after: ["needle", 10],
    line: "three marks in a row have a grammar. the first one changes whatever the others mean.",
    note: 'a rule: "more bind again" is more of "bind again". so the first mark changes the rest.',
  },
  { id: "one", after: ["dictionary", 40], says: "one" },
  {
    id: "one-learned",
    after: ["one", 10],
    teaches: "one",
    line: "one, and again, one. it's counting. the mark means: one.",
  },
  { id: "ow", after: ["cracked", 4], says: "ow", note: "it cracked. my fault. i've apologized." },
  {
    id: "library",
    after: ["learned:mo", 40],
    says: "library",
  },
  {
    // Somebody very careful might never crack a stone. It feels better anyway.
    id: "better",
    when: (s) => longSince(s, "mended", 5) || longSince(s, "learned:mo", 110),
    says: "better",
  },
  {
    id: "better-learned",
    after: ["better", 10],
    teaches: "better",
    line: "better. it means better. you hadn't noticed that you were worried.",
  },
  {
    id: "hum-learned",
    after: ["better-learned", 45],
    when: (s) => knows(s, "one"),
    teaches: "hum",
    line: "you turn back to the four marks. there's only one you can't read. you hum while you think. oh.",
    shows: ["small", "one", "hum", "better"],
    note: "translated it: the small one hummed better. so it wasn't praise.",
  },
  { id: "book", after: ["lamp", 40], when: (s) => "hum-learned" in s.seen, says: "book" },
  {
    id: "book-learned",
    after: ["book", 12],
    teaches: "book",
    line: "book. book one. the one with the books. it means you.",
    note: "it calls me book one. i've decided that's a title.",
  },
  {
    id: "cat",
    after: ["pen", 70],
    line: "a cat has come in at the window. it sits down on the map, on the square you need.",
    note: "there is a cat. i don't have a cat.",
  },
  {
    id: "first",
    after: ["stamp", 30],
    when: (s) => longSince(s, "book-learned", 60),
    says: "first",
  },
  {
    id: "first-learned",
    after: ["first", 14],
    teaches: "first",
    line: "first. the first one. then again, again, again. it's remembering what being polished was like.",
    note: "it remembers the finder. i think it remembers everybody.",
  },
  {
    id: "last-mark",
    after: ["first-learned", 16],
    line: "there's a mark on the end that you don't know. you check the notebook. you check every book.",
    note: "the last mark looks like far, standing on its end. guesses: please. yours sincerely. thursday.",
  },
  {
    id: "recalls-who",
    after: ["lent", 40],
    when: (s) => longSince(s, "last-mark", 60),
    recalls: "who",
  },
  {
    id: "recalls-warm",
    after: ["roller", 90],
    when: (s) => longSince(s, "recalls-who", 60),
    recalls: "warm",
  },
  {
    id: "frog",
    after: ["tea", 45],
    line: "there's a frog in your teacup.",
    note: "frog observed.",
  },
  {
    id: "recalls-far",
    after: ["fork", 60],
    when: (s) => longSince(s, "recalls-warm", 60),
    recalls: "far",
  },
  { id: "asks-turn", after: ["recalls-far", 240], asks: "turn" },
  {
    id: "others",
    after: ["tea", 160],
    when: (s) => longSince(s, "answered:turn", 90),
    says: "others",
  },
  {
    id: "others-after",
    after: ["others", 14],
    line: "far, there's one. and again, one. and again. it sounds like the start of a very long list.",
    note: "asked it what the last mark means. it made the last mark again, larger.",
  },
  {
    id: "hands",
    after: ["watch", 60],
    when: (s) => "others-after" in s.seen,
    line: "you lay the finder's pages beside the child's, and your own beside those.",
    note: "three of us, years apart, in three different hands. we all stop polishing at the same moments. i don't know what to do with that, so i've written it down.",
  },
  {
    id: "no-help",
    after: ["eraser", 90],
    when: (s) => "cat" in s.seen,
    line: "you've looked in all eleven hundred books. the cat has been at the window the whole time.",
    note: "asked the cat what the last mark means. it looked up at the ceiling, yawned, and was no help.",
  },
];

const questions: Readonly<Record<string, Question>> = {
  turn: {
    runes: ["?"],
    line: "it makes the mark it asks things with, all by itself, and waits. it might be your turn.",
    answers: [
      {
        label: "what are you?",
        line: "what are you, you ask. it takes a while to think of how to put it.",
        says: ["lir", "one", "ael"],
      },
      {
        label: "does it hurt, when you crack?",
        line: "does it hurt, you ask. it makes the mark as little as it can.",
        says: ["small", "ael"],
      },
      {
        label: "which book is the best one?",
        line: "which is best, you ask. you have eleven hundred. it doesn't have to think at all.",
        says: ["small", "one", "book", "ael"],
      },
    ],
  },
};

const memories: Readonly<Record<string, Memory>> = {
  who: {
    runes: ["small", "one", "ael"],
    lines: [
      "the stones blink, left to right, slowly. it's waving. somebody must have taught it that.",
      "it hums something that isn't in the notebook. it gets nearly all of it right.",
      "seven stones light up. it counts them, twice, and seems pleased with the answer.",
    ],
    unanswered: "it hums for a while, in what you'd swear was somebody else's voice.",
  },
  warm: {
    runes: ["that", "warm", "ael"],
    lines: [
      "it means your lamp. no, you say, that's a lamp. you wonder who told it about the sun.",
      "the stones all lean toward the window. you end up moving the desk. it takes all afternoon.",
      "the stones lean toward the window, the way you'd lean toward somebody a long way off.",
    ],
    unanswered: "a patch of sun crosses the desk. every stone on the map turns to follow it.",
  },
  far: {
    runes: ["lir", "ael"],
    lines: [
      "very, says something in the margin, in green crayon. there's an arrow, pointing off the page.",
      "it lights the top of the tallest ladder. you climb up, and hold it as high as you can. you feel ridiculous. it's delighted.",
      "it answers a question you haven't asked. somebody did, once. it's been thinking about it ever since.",
    ],
    unanswered: "it writes a word you know and a word you don't, and waits for you to understand.",
  },
};

/** Verse three. Reads everything, tries everything, and never once looks up. */
export const SCHOLAR: Keeper = {
  name: "the scholar",
  quirk: {
    echoCarve: 0.25,
    echoDeepen: 0.08,
    tryEveryMs: 4 * 60_000,
    humFloor: 0,
    polish: 0.5,
    study: 2,
    trial: 0.5,
  },
  firstTrace: 25,
  place: {
    arrive: "the archive. it smells of paper, and slightly of pond.",
    name: "the archive.",
    idle: "a great many drawers. somebody labeled all of them, and then somebody moved everything.",
    verb: "open a drawer",
    done: "every drawer is open. you close them all again, in order.",
    reach: {
      most: { columns: 5, rows: 5 },
      arriving: [
        "a parcel, with no return address. there's a stone in it.",
        "a stone has come by post. somebody has used far too many stamps.",
        "a stone rolls out from under the bookcase, covered in dust and very relieved.",
        "another library has sent back a stone. it's four hundred years overdue.",
        "there's a stone on your chair. you nearly sat on it. it nearly let you.",
      ],
      grown: "there's another fold in the map. you're quite sure there wasn't.",
      nothing: "it reaches off the edge of the map, and brings back a handful of light.",
    },
  },
  words: {
    traced:
      "page three says: follow the groove with one finger. the stone wakes, exactly as described.",
    carved: "you copy the mark, and check it against the notebook twice. the stone wakes.",
    echo: "another stone has copied your marks. page nine said that it would.",
    cracked:
      "there's a sound like a very small plate. a stone has cracked, right across, and gone dark.",
    notes: {
      echo: "confirmed: the stones copy.",
      "learned:ith":
        "new word: self. it's again, an octave up. put it last, and a stone does everything to itself.",
      "learned:mo":
        "new word: hush. it's again, an octave down. a column can't tell the three of them apart.",
      call: "fifteen notes. i can hear the finder in it, and the child. i can't hear me yet.",
      ready: "it's ready. i've checked it eleven times. i could also wait, and sing it brighter.",
    },
  },
  finds,
  story,
  questions,
  memories,
  verse: {
    melody: [
      "mo",
      "kel",
      "ith",
      "vin",
      "ora",
      "kel",
      "sul",
      "kel",
      "ora",
      "kel",
      "ith",
      "na",
      "vin",
      "lir",
      "kel",
    ],
    call: "lesson",
    brightnessBase: 12_000_000_000,
    gift: "calm",
    singing: ["you read it out, very carefully.", "then you put the page down, and sing."],
    sky: ["you look up, to see where they went.", "oh. so that's what it means."],
    closing: [
      "the verse took thirty years, and eleven notebooks.",
      "you meant to write down what the last mark was. you were too busy looking.",
    ],
  },
};
