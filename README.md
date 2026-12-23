# Animal Village (working title)

A cozy farm village run by animals who won't tell you what they want. Put them on the fields, listen to what they say, or the pig eats your corn.

This is the squares-and-text prototype: it tests whether reading the animals is fun before any art exists.

```sh
npm install
npm run dev     # prints a Network address: open it on your phone (same Wi-Fi)
npm test        # rules tests
npm run build   # typecheck + production build in dist/
```

- `src/sim.ts`: the rules (no DOM). A village is fully determined by its seed (`?seed=123`).
- `src/lines.ts`: what the animals say. Edit freely.
- `src/main.ts`: the screen.
- `art/source/`: the original AI-generated sheets. `public/sprites/`: the game-ready sprites made from them by
  `python3 scripts/clean_sprites.py` (needs `pip install pillow numpy`). Prompts and art rules: DESIGN.md section 6.
