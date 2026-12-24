# Glimmer

a dull stone.

A finite browser idle game in five verses. The first three are here: the Finder, who picks up a dull
stone by a river, the Child, who inherits it, and the Scholar, who looks it up.

## Running it

```sh
pnpm install
pnpm dev
```

| Command      | What it does                                                            |
| ------------ | ----------------------------------------------------------------------- |
| `pnpm dev`   | Runs the game, and serves it to phones on the same network              |
| `pnpm check` | Checks formatting, lint, types and tests                                |
| `pnpm pace`  | Plays every verse as four kinds of player and prints when things happen |
| `pnpm build` | Builds a static site into `dist/`, which runs from any folder           |

`pnpm pace casual` plays only one kind: `active`, `musical`, `casual` or `idle`.

## Where things are

- `src/content/` is all the writing, art and numbers: runes and their glyphs, spells, chords, the
  star's messages and tuning. Most changes to the game only need this folder.
- `src/content/grammar.ts` works out what a phrase does. Short spells are written out in `spells.ts`;
  phrases of three marks are put together from the shorter ones.
- `src/content/keepers/` has one file for each Keeper, with their place, finds, story, questions and
  verse. A new verse starts there, and in the list in `index.ts`.
- `src/engine/` is the rules. It has no page, no clock and no sound, so tests and the pacing bot can
  play hours in a moment.
- `src/ui/` draws the page with plain HTML and CSS. `src/audio/` synthesizes every sound.
- `src/dev/` is the developer panel and the bot.

## Developer panel

Open the page with `?dev`, or press the backquote key. It can give glimmer, skip time, speed the
game up, replay the singing scene, and jump to any point in any verse. **Jumping replaces your
save**, so copy it from settings first if you want to keep it.

## Changing saved data

Saves carry a version number. When the shape of the state changes, raise `SAVE_VERSION` in
`src/engine/save.ts` and add a migration, so nobody loses their stones.
