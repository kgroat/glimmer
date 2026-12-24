import type { Find, Keeper, Question, StoryBeat } from "./types.ts";

const finds: readonly Find[] = [
  {
    cost: 25,
    line: "a stone, under the rhubarb. it's wearing a snail.",
    crystals: [{ shape: "spire", grime: 8, cleanLine: "clean. the snail moves out." }],
  },
  {
    cost: 90,
    line: "a hair ribbon. it polishes much better than it ties.",
    polish: 3,
  },
  {
    cost: 250,
    line: "another stone. a cat was asleep on it. the cat has decided you can have it.",
    crystals: [{ shape: "shard", grime: 8, cleanLine: "clean, and still warm from the cat." }],
  },
  {
    cost: 900,
    line: "two more stones, holding hands. sort of.",
    crystals: [
      { shape: "twin-left", grime: 10, cleanLine: "clean. it was the older one, you decide." },
      { shape: "twin-right", grime: 10, cleanLine: "clean. it was the funny one, you decide." },
    ],
  },
  {
    cost: 2_500,
    line: "a stone in the bird bath. the birds are furious.",
    crystals: [{ shape: "shard", grime: 12, cleanLine: "clean. it was mostly clean already." }],
  },
  {
    cost: 5_000,
    line: "a quilt on the washing line. nine squares, and a stone fits on every one.",
    lattice: { columns: 3, rows: 3 },
    flag: "lattice",
  },
  {
    cost: 14_000,
    line: "a jam jar with the lid on tight. the stone inside is still glowing.",
    crystals: [
      {
        shape: "spire",
        grime: 14,
        phrase: ["sul"],
        trace: 5_000,
        cleanLine: "it has one mark on it. that one isn't in the notebook.",
      },
    ],
  },
  {
    cost: 40_000,
    line: "a skipping rope. you skip to the pulse, and the pulse learns to skip.",
    beatMs: 900,
    hum: 9,
  },
  {
    cost: 100_000,
    line: "a stone shaped exactly like a nose. you check. it isn't.",
    crystals: [{ shape: "stone", grime: 16, cleanLine: "clean. you still think it's a nose." }],
  },
  {
    cost: 240_000,
    line: "a magnifying glass. everything under it is more of itself.",
    light: 1.5,
  },
  {
    cost: 600_000,
    line: "a kite in the pear tree. there's a stone tied to its tail.",
    crystals: [
      {
        shape: "spire",
        grime: 16,
        phrase: ["lir", "kel"],
        trace: 200_000,
        cleanLine: "the first mark is new. it seems to be looking over the fence.",
      },
    ],
  },
  {
    cost: 1_500_000,
    line: "a comb with most of its teeth. you can go over a whole column at once.",
    comb: "column",
  },
  {
    cost: 4_000_000,
    line: "a wind chime with no wind in it. the quilt sings better underneath.",
    harmony: 0.4,
  },
  {
    cost: 10_000_000,
    line: "a stone at the very back of the shed. it's sulking.",
    crystals: [
      {
        shape: "shard",
        grime: 24,
        phrase: ["na", "kel"],
        trace: 4_000_000,
        cleanLine: "clean. it isn't happy about it.",
      },
    ],
  },
  {
    cost: 25_000_000,
    line: "somebody's best handkerchief. it isn't their best one now.",
    polish: 40,
    polishShare: 0.08,
  },
  {
    cost: 60_000_000,
    line: "a clockwork mouse. the pulse chases it.",
    beatMs: 760,
  },
  {
    cost: 95_000_000,
    line: "a nail file. the marks go deeper, and your hand hardly hurts at all.",
    deepenCost: 0.6,
  },
  {
    cost: 170_000_000,
    line: "a marble. there's nothing magic about it at all, but the stones like it.",
    light: 1.5,
  },
];

const story: readonly StoryBeat[] = [
  {
    id: "counter",
    when: (s) => s.polishes >= 4,
    line: "it was on a windowsill, next to a notebook. most of the notebook is about light.",
  },
  {
    id: "mark",
    when: (s) => s.polishes >= 16,
    line: "there's the mark, right where the notebook says it is. again.",
  },
  { id: "hum", after: ["traced", 2], line: "you hum along with it. you always hum." },
  {
    id: "look",
    after: ["traced", 6],
    line: "the garden is right outside. nobody has said you can't dig.",
  },
  {
    id: "deepen",
    after: ["carved", 3],
    line: "the notebook says to go over the marks again. it also says your hand will hurt.",
  },
  {
    id: "order",
    when: (s) => s.row.length >= 3,
  },
  {
    id: "sweep",
    after: ["lattice", 6],
    line: "the light crosses the quilt a column at a time. stones in the same column sound together.",
  },
  {
    id: "frog",
    after: ["lattice", 26],
    line: "there's a frog on the quilt. it looks like it has always been there.",
    note: "there is a frog. the notebook already has a page about the frog.",
  },
  { id: "you", after: ["lattice", 50], says: "you" },
  {
    id: "you-learned",
    after: ["you", 12],
    teaches: "you",
    line: "it's you. the mark means you. nobody has ever written you down before.",
  },
  { id: "asks-who", after: ["you-learned", 60], asks: "who" },
  { id: "small", after: ["answered:who", 10], says: "small" },
  {
    id: "small-learned",
    after: ["small", 12],
    teaches: "small",
    line: "small. it means you, again. it isn't wrong.",
    note: "it calls me small. i'm not that small.",
  },
  {
    id: "log",
    after: ["small-learned", 30],
    line: "there's writing at the back of the notebook. you didn't do it. nobody did.",
    note: "the stone has been writing in the back of the book this whole time.",
  },
  {
    id: "asks-warm",
    after: ["learned:sul", 90],
    when: (s) => "log" in s.seen,
    asks: "warm",
  },
  { id: "greedy", after: ["learned:lir", 75], says: "greedy", surge: true },
  {
    id: "greedy-after",
    after: ["greedy", 17],
    line: "every stone comes back on, one at a time, not looking at you.",
  },
  {
    id: "wriggle",
    after: ["learned:na", 60],
    when: (s) => s.known.includes("that"),
    says: "wriggle",
  },
  {
    id: "tickle-learned",
    after: ["wriggle", 12],
    teaches: "tickle",
    line: "it's laughing. the mark means: tickles.",
  },
  {
    id: "reread",
    after: ["tickle-learned", 9],
    line: "you turn to the first thing it ever wrote, long before you, and read it again.",
    shows: ["that", "tickle", "theodora"],
    note: "the very first thing it ever said to anybody was: that tickles.",
  },
  { id: "asks-far", after: ["reread", 120], asks: "far" },
];

const questions: Readonly<Record<string, Question>> = {
  who: {
    runes: ["who", "you", "?"],
    line: "your mark comes back, with another in front of it. then the stones wait.",
    answers: [
      { label: "wave", line: "you wave. the stones blink back, left to right." },
      {
        label: "hum it your song",
        line: "you hum it your song. it hums it back, nearly right.",
      },
      {
        label: "hold up seven fingers",
        line: "you hold up seven fingers. it counts them, twice.",
      },
    ],
    teaches: ["who"],
    meaning: "it was asking who you are.",
  },
  warm: {
    runes: ["that", "warm", "?"],
    line: "the sun comes round to the quilt. the stones go quiet, and then all ask at once.",
    answers: [
      {
        label: "that's the sun",
        line: "that's the sun, you say. the stones think about it all afternoon.",
      },
      {
        label: "move the quilt into the light",
        line: "you drag the quilt into the light. nobody says anything for a while. it's a nice while.",
      },
      {
        label: "it's a long way away",
        line: "it's a long way away, you say. the stones lean toward it anyway.",
      },
    ],
    teaches: ["that", "warm"],
    meaning: "it was asking about the sun. that, it says. warm.",
  },
  far: {
    runes: ["that", "lir", "?"],
    line: "at night you hold it up to the window. it writes very small.",
    answers: [
      { label: "yes. very", line: "very, you say. it goes on looking." },
      {
        label: "not if i hold you up",
        line: "you stand on a chair and hold it up as high as you can. that's a little closer.",
      },
      {
        label: "what's up there?",
        line: "what's up there, you ask. it doesn't have the word yet.",
      },
    ],
  },
};

/** Verse two. Hums while working, so the star copies more and says more. */
export const CHILD: Keeper = {
  name: "the child",
  quirk: {
    echoCarve: 0.6,
    echoDeepen: 0.2,
    tryEveryMs: 3 * 60_000,
    humFloor: 3,
    polish: 1,
    study: 1,
    trial: 1,
  },
  firstTrace: 50,
  place: {
    arrive: "a garden, gone wild. you start with the nearest bit.",
    name: "the garden.",
    idle: "mud, mostly. it goes down a long way.",
    verb: "dig",
    done: "only worms now. you say sorry to each of them.",
    reach: {
      most: { columns: 5, rows: 4 },
      arriving: [
        "a stone rolls in under the gate, and stops at your foot.",
        "a stone has turned up on the quilt. it's a bit out of breath.",
        "a bird drops a stone on the quilt, and pretends it didn't.",
        "there's one more stone than there was a minute ago.",
        "a stone has come in from the lane. it was a long way.",
      ],
      grown: "there's another edge of squares along the quilt. nobody sewed them.",
      nothing: "it reaches a long way out, and brings back a handful of light.",
    },
  },
  words: {
    traced: "you follow the groove with a small finger. the stone wakes, as if it knew you'd come.",
    carved: "you copy the mark out of the notebook. your tongue sticks out. the stone wakes.",
    echo: "another stone has copied you. the notebook said it might.",
    notes: {
      echo: "it copies me. i copied the notebook. so who's it really copying.",
      "learned:sul": "new word: keep. it saves the light up. i put it back in the jar at night.",
      "learned:lir": "new word: far. the quilt is getting bigger and i'm not doing it.",
      "learned:na": "new word: not. put it in front of a thing and you get the other thing.",
      call: "it sang me a song. twelve notes. it knew i'd want to write them down.",
      ready: "i can hum the whole thing now. i'm saving the last note.",
    },
  },
  finds,
  story,
  questions,
  verse: {
    melody: ["sul", "kel", "ora", "kel", "lir", "kel", "na", "vin", "vin", "ora", "sul", "kel"],
    call: "lullaby",
    brightnessBase: 600_000_000,
    gift: "harmony",
    singing: ["you hum.", "you've been humming it since the day you found it."],
    sky: ["there are more of them now.", "you always knew which ones were yours."],
    closing: [
      "you started the verse when you were seven.",
      "it took every day after that. you never once stopped humming.",
    ],
  },
};
