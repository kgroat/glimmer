# Glimmer

a dull stone.

A finite browser idle game. This is the first of five verses: about an hour, from the first polish to
the first song.

## Running it

```sh
pnpm install
pnpm dev
```

| Command      | What it does                                                           |
| ------------ | ---------------------------------------------------------------------- |
| `pnpm dev`   | Runs the game, and serves it to phones on the same network             |
| `pnpm check` | Checks formatting, lint, types and tests                               |
| `pnpm pace`  | Plays verse one as three kinds of player and prints when things happen |
| `pnpm build` | Builds a static site into `dist/`, which runs from any folder          |

## Where things are

- `src/content/` is all the writing, art and numbers: runes and their glyphs, spells, the star's
  messages, what's in the river, verses and tuning. Most changes to the game only need this folder.
- `src/engine/` is the rules. It has no page, no clock and no sound, so tests and the pacing bot can
  play hours in a moment.
- `src/ui/` draws the page with plain HTML and CSS. `src/audio/` synthesizes every sound.
- `src/dev/` is the developer panel and the bot.

## Developer panel

Open the page with `?dev`, or press the backquote key. It can give glimmer, skip time, speed the
game up, replay the singing scene, and jump to any point in the verse. **Jumping replaces your
save**, so copy it from settings first if you want to keep it.

## Changing saved data

Saves carry a version number. When the shape of the state changes, raise `SAVE_VERSION` in
`src/engine/save.ts` and add a migration, so nobody loses their stones.
