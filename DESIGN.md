# Animal Village: Game Design Document

> Working title. Living document: update it when a decision changes.
> Last updated: 2026-12-23.

**Status legend:** ✅ built in the prototype · 🔨 next up · 📋 planned · ❓ open question · ❌ killed / 🧊 shelved

---

## 1. The pitch

**One sentence:** *Run a farm village of animals who won't tell you what they want. Listen to them, or the pig eats your corn.*

**Longer:** a cozy pixel-art farm game for phones. You build fields and the village grows, and each new field draws in a new animal villager. The animals do the farming, but every one has a hidden personality: some love the crop and work hard but snack on it, some quietly do the job, some hate it and trample the rows. The game never shows you a "likes" table. You learn your animals by listening to what they say, and a village where every animal is in the right place thrives.

**The feeling we want:** the small "aha!" of figuring someone out. "Doris keeps saying the corn smells nice... she's going to eat it, isn't she." Then the laugh when you were right, or the pig and his friend ate half the field anyway.

---

## 2. Why this game exists (the problem we solve)

Farm games (FarmVille, Hay Day, and the like) are loved, but players drift away because:

1. **Waiting timers.** Crops take hours and the "speed up" button costs money. The timer is a paywall dressed up as gameplay.
2. **Thin decisions.** Plant, wait, harvest, sell. The loop is shallow on purpose; content volume and timers fill the rest.
3. **Nothing to figure out.** Once you know the recipes, there's nothing left to learn.

**Our answers:**

| Problem | Our answer |
|---|---|
| Waiting timers | **No real-time timers, ever.** A day ends when *you* tap "End day". Playing is what moves time forward. |
| Thin decisions | **Who goes where** is a real decision every day: trade-offs, not right/wrong answers. **What to build** is a bet on who will move in. |
| Nothing to figure out | **Hidden, randomized personalities.** Every village has to be learned again. What you keep is the skill of reading clues, not the answers. |

---

## 3. Design pillars

Every feature has to serve at least one of these. If it serves none, it doesn't go in.

1. **Listen to learn.** Information comes from the animals' voices, not menus or numbers. The lines *are* the mechanic.
2. **Failures are funny.** A wrong choice should give a joke and a lesson ("the pig ate the corn with his friends"), not just a red number.
3. **Your time is yours.** No timers, no energy bars, no waiting. A session can be 2 minutes or 30.
4. **Small and readable.** One phone screen and a handful of animals. Depth comes from how things interact, not from how many things there are.
5. **The village is what you grow.** What you build and who you keep happy decides what your village becomes. Two players' villages should end up different.

---

## 4. Core loop

```
        ┌─────────────────────────────────────────────┐
        │                                             │
        ▼                                             │
  ASSIGN animals to fields  ──►  LISTEN to their clues │
        │                                             │
        ▼                                             │
   END DAY  ──►  REPORT: picked / eaten / trampled,    │
        │        what everyone said, tastes noted      │
        ▼                                             │
   HARVEST (= money)  ──►  BUILD a field / CLEAR land  │
        │                                             │
        ▼                                             │
   A NEW ANIMAL moves in (unknown personality) ───────┘
```

Each lap teaches you something about your animals, earns harvest, and changes the puzzle by adding a field or an animal. That keeps the game from being "solved".

---

## 5. Systems

### 5.1 Animals ✅

- **Species (current):** pig, sheep, horse, cow. 📋 More species later (goat, chicken, duck, rabbit...), each with its own voice and favourite.
- **Each animal has:** a name, a species, a taste for each crop, a friend, a rival.
- **The species is a hint, not a rule.** Each species has a usual favourite crop:

  | Species | Usually loves |
  |---|---|
  | Pig | Corn |
  | Cow | Carrots |
  | Horse | Apples |
  | Sheep | Green beans |

  But "usually" means about 60%. *Doris* the pig might be on a diet and be the best corn worker you have.
- **Randomized per village** ✅, from a **seed** (a number). The same seed always gives the same village, which is useful for reproducing bugs and 📋 later for sharing ("try my village #48213").

### 5.2 Tastes: the heart of the game ✅

Every animal feels one of three ways about each crop:

| Taste | Work speed | Side effect | In short |
|---|---|---|---|
| **Likes it** | Fastest (1.8×) | **Eats some** of the crop (6). Twice as much if a friend on the same field also likes it. | High reward, some loss |
| **Won't eat it** | Normal (1×) | None | Safe and steady |
| **Doesn't like it** | Slow (0.3×) | **Tramples the rows** (ruins 9) | Better left in the barn |

Design rules:
- **Trade-offs, not right/wrong.** An animal who likes the crop is often still the best pick, especially alone. A pair of crop-lovers who are friends is a disaster. There should rarely be one obvious answer.
- **Leaving someone in the barn is a valid move.** A grumpy worker costs you more than no worker.

### 5.3 Clues and voice lines ✅ (placeholder lines) / 📋 (real writing)

- **Clue before the mistake** ✅: when you place an animal on a field, *some* animals drop a hint about how they feel. Whether an animal hints on a given crop is fixed per village, so you can't fish for clues by picking it up and putting it down again.
- **End-of-day report** ✅: every worker says a line that reveals their taste, and the taste gets noted on their tag ("corn: eats it · apples: safe").
- **Lines must hint, never state.** Bad: "I like corn." Good: "*sniff sniff* Ooh, what is that smell?"
- **Writing plan** 📋 (the user writes these):
  - per species × taste: 4–6 lines, so they don't repeat too soon
  - arrival greetings per species
  - friend and rival reactions
  - 📋 personal quirks per animal later (Doris always mentions her diet)
- **Lines live in** `src/lines.ts` and can be edited without touching game code.

### 5.4 Friends and rivals ✅

- Each animal has up to one **friend** and one **rival**, assigned as animals arrive.
- **Friend on the same field:** both work 20% faster. But if both like the crop, they eat twice as much: the "pig eats corn with his friends" moment.
- **Rival on the same field:** both work 30% slower.
- The report shows it: "Doris works happily next to Bram." / "Otto keeps glaring at Pip."
- 📋 Later: friendships could change over time (two animals become friends after working together well).

### 5.5 Fields and building ✅

- **Field types:** corn field, carrot patch, apple orchard, bean rows.
- Up to **2 animals per field**.
- **Building costs harvest** and each building costs more than the last (×1.3 each).
- **Every new field draws in a new animal**, usually of the species that loves that crop (60%), otherwise a random species. Building an orchard is a bet: the horse that arrives might love apples, and eat them.
- 📋 Several fields of the same crop are allowed, and that's a strategy ("my village is all corn and pigs who hate corn").

### 5.6 Land ✅

- **A fixed grid of plots, not infinite land.** Decided because:
  - **for the player:** scarcity creates decisions, a finite village gives a satisfying "complete" moment, and it fits one phone screen
  - **for us:** the economy can be balanced, with less art, less UI and no camera system
- **Prototype:** 3×3 = 9 plots. Start: 1 corn field + 2 cleared plots. The other 6 are overgrown and cost harvest to clear (also rising ×1.3).
- 📋 **Full game:** 12–16 plots, tuned by sim. Possibly irregular village shapes per map.

### 5.7 Economy ✅

- **Harvest is the only currency** for now: you earn it from fields and spend it on building and land.
- **Balance targets (checked by automated tests):**
  - a careful player (knows the animals) fills the village in **15–25 days** (currently ~19)
  - a careless player (random placement) takes **at least 30% longer** (currently ~28)
  - if those two numbers ever get close, listening has stopped mattering, and the test fails
- Bots for this live in `src/bots.ts`, and the test in `src/sim.test.ts`.
- 📋 Later: crops could have different values; products (see 5.9) could be worth more.

### 5.8 Progression and unlocks 📋

The village should open up step by step, with each unlock changing the puzzle:

```
Corn field (start, 2 animals)
 └─ Carrot patch → a new animal
     └─ Barn upgrade → room for more animals
         └─ Apple orchard → a horse, usually...
             └─ Bean rows → ...
                 └─ Products (dairy, mill...) → ...
```

- 📋 **Gated buildings:** some buildings only appear after others (no orchard before your third field, for example).
- 📋 **Barn capacity:** the barn holds a limited number of animals, so upgrading it is a real choice against building fields.
- Rule: **no "+10% corn" unlocks.** Every unlock must bring someone or change a decision.

### 5.9 Products 📋

From the original idea: milk, eggs, wool, and processed goods.
- Animals could *produce* as well as farm (cows give milk, sheep give wool, chickens lay eggs), and a happy animal produces more. That links mood and placement to a second income.
- Processing buildings (dairy, mill, bakery) turn raw goods into more valuable goods, and need workers who don't mind the job.
- ❓ This must not turn into a production-chain game with 40 items. Keep it to 2–3 products at most and see if it adds decisions.

### 5.10 Daily variety: morning events ✅

About 1 day in 3 (never day 1) brings an event, **announced in the morning before you place anyone**, so it's a decision, not noise. Same village → same events (the daily village stays fair).
- **Rain:** one crop grows double (rain falls on that field)
- **Hot day:** snackers eat twice as much
- **Market day:** fields sell for 80% instead of 50%
- **Harvest festival:** friends side by side get a bigger bonus
- ~~**Grumpy morning:** one farmer sulks in the barn~~ (cut 2026-12-24: no decision, just a random lost worker)
- **Snow day:** everything grows 30% less, but it's too cold to snack (snackers become your best workers for a day); light snow falls all day

📋 Later: the sun and moon announce the events ("Market day tomorrow, dear").

### 5.11 Goals and the end of a village: the winter season ✅

- A season is **15 days**. By winter the store must hold **350 harvest**, or the village has a hard winter.
- Harvest is both money and winter store: **build or save** is the core tension. Fields can be **sold back for half** (80% on market day); the farmers stay.
- Balance (300 bot villages): careful 95%, greedy (never stops building) 46%, careless 19%, **spamming End day 0%**. A test keeps it that way.
- The ending is a **group photo by the barn**: hats, scarves and happy hops if you made it; shivering under snow if not.
- 📋 Full game: carry something over between seasons (new species, cosmetics).

### 5.12 Saving ✅

- Progress is saved in the browser (localStorage) after every action, so closing the page loses nothing.
- 📋 Later, with the app version: cloud save / cross-device.

---

## 6. Art direction 📋

### 6.1 Style
- **Cute pixel art.** Chunky, soft and friendly. Round shapes, big heads, small bodies, expressive eyes.
- **Readable at a glance on a phone.** Each species is instantly recognisable by silhouette and colour, even when small.
- **Warm, cozy palette.** Earthy greens, wheat yellows, soft browns, cream backgrounds, with a few bright accent colours for crops and UI highlights. No neon, no purple gradients, no glossy effects.
- **Pixel-perfect rendering:** nearest-neighbour scaling (no blur), whole-number scale factors.

### 6.2 Specs ✅ (decided 2026-12-23)
- **Animals: 48×48** per frame (24×24 was too small for cute faces). One sheet per species: 4 frames × 6 rows: idle, walk, working, eating, grumpy/trampling, happy.
- **Tiles and crops: 32×32. Barn: 64×64.**
- Every animal wears a **red bandana** (#BA493A). 📋 Later it gets recoloured per animal in code, so individuals of the same species can be told apart.
- Crops: each crop shows **growth stages** on its field, so the field visibly fills during the day report.
- Fields: soil tiles with crops; overgrown plots show weeds and rocks; cleared plots show bare soil.
- UI: pixel speech bubbles for animal lines, a simple pixel font, big tap targets (44px minimum).

### 6.3 Where the art comes from
✅ **Current set (2026-12-23): generated with Gemini** from the prompts we wrote, then cleaned by `scripts/clean_sprites.py` (originals in `art/source/`, game-ready sprites in `public/sprites/`).
- The AI draws each art pixel as a block on a flat **cyan #00FFFF** background (magenta fringed into the pink pig); the script shrinks it to true pixels, removes the cyan, reduces colours and steadies the feet.
- Scores: animals 8–8.5/10, terrain 8, barn 8.5, crops 7 (thinner outlines than the animals; Gemini wouldn't match them after two tries).
- Known quirks: the "hoe" is an axe in every working row; the horse's snort puff is light blue and partly removed.
- ⚠️ Check Google's terms for commercial use of Gemini images before release.

Earlier options, still valid for replacements:
1. **A ready-made asset pack** for consistency and speed:
   - **Kenney** (kenney.nl): free, CC0 (usable for anything, even commercially). Clean but not very cute.
   - **itch.io** packs: search "cute pixel farm", "farm animals pixel". The cutest options are there, many free or a few dollars.
   - ⚠️ **Always check the license** before using a pack: some forbid commercial use or redistribution. Record every asset and its license in a `CREDITS.md`.
2. 📋 Later: replace or extend with our own art or a commissioned pixel artist, once the game has proven itself.
3. **Rule: no art until the squares prototype is fun.** Art polishes fun; it doesn't create it.

### 6.4 Juice (feel) 📋
- Animals bounce when picked up and plop down onto fields.
- Speech bubbles pop in with a small wobble.
- Crops pop into the basket during the day report, and eaten crops vanish with a little "nom" and crumbs.
- A grumpy animal stomps, with dust puffs.
- A newcomer arrives walking in from the edge of the map with a small fanfare.

---

## 7. Audio 📋

- **Voices: short cute "blips" per species**, not real speech. Each species gets its own instrument and pitch range (pigs low grunty blips, sheep wobbly bleats, horses snorty, cows deep and slow). Each animal is slightly pitched differently.
- ⚠️ **Don't copy Animal Crossing's exact garbled-speech style.** That's their signature. Ours should sound like ours.
- **Music:** calm, cozy loops (acoustic, light percussion), with a slightly different mood for the day report.
- **SFX:** pick up / drop, building, clearing land, munching, trampling, coins/harvest counting up.

---

## 8. Platform and tech

- **Web first, designed for phones** ✅. Plays in any phone browser and can be shared as a link.
- **Stack:**
  - ✅ prototype: Vite + TypeScript, plain DOM (squares and text)
  - 📋 with art: **Pixi.js** for sprites and animation, the same tech as The Two Who Judged
- **Rules are pure code** ✅ (`src/sim.ts`, no screen code), so they can be tested and balanced by bots without the UI.
- 📋 **App stores later:** wrap the same code with **Capacitor**.
  - iOS: Xcode on the Mac; free on your own phone, $99/year for TestFlight and the App Store
  - Android: Android Studio; $25 one-time for Play Store
- **Hosting** ✅: GitHub Pages at https://ugurkrca.github.io/animal-village/. Every push to `main` runs tests, builds and deploys.

### Testing it yourself
1. On the Mac: Chrome DevTools phone preview (Cmd+Option+I, then the phone icon).
2. On your phone: `npm run dev` and open the "Network" address on the same Wi-Fi. "Add to Home Screen" gives a full-screen feel.
3. Friends: send the GitHub Pages link.

---

## 9. Monetization ❓

Not decided. Guiding rule from pillar 3: **never sell time.** No timers to skip, no energy to refill.
Options to consider later:
- premium (pay once)
- free with optional cosmetics (hats for animals, village decorations)
- free demo village + paid full game

---

## 10. Playtesting plan

- **The question every test answers:** do players read the animals' lines and change their choices because of them? If yes, the core works.
- **Also watch for:**
  - does building feel like a bet, or just a purchase?
  - when do days start to feel repetitive?
  - is a village too long or too short?
  - do the failures make people laugh?
- **How:** send the link to friends; later itch.io (free page, "playtest" tag), r/playmygame, game-dev Discord feedback swaps. Strangers give more honest feedback than friends.
- **Watch, don't explain.** If you have to explain something, the game has to explain it instead.

---

## 11. Roadmap

| Step | What | Status |
|---|---|---|
| 1 | Squares prototype: 6 animals, 4 fields, 7 days, hidden tastes, clues | ✅ done, "the main idea works" |
| 2 | Building and land: 3×3 grid, fields cost harvest, each field brings an animal, trampling, saving | ✅ done |
| 3 | User writes real lines (4–6 per species × taste, arrivals, friend/rival) | 🔨 |
| 4 | Daily surprises (one small change per day) | 🔨 |
| 5 | Friends playtest via the link | 🔨 |
| 6 | Progression gates + barn capacity | 📋 |
| 7 | Cute pixel art in the game (sprites, animations, terrain, crops, barn) | ✅ done without Pixi; juice still 📋 |
| 8 | Audio: blips, music, SFX | 📋 |
| 9 | Products (2–3 max), if they add decisions | 📋 ❓ |
| 10 | itch.io page, public playtest | 📋 |
| 11 | Capacitor app builds, stores | 📋 later |

**Scope rule:** jam-sized steps. Each step must be playable and testable on its own. If a step turns into five systems, it's too big.

---

## 12. Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-23 | The Two Who Judged is parked; this is the active project | Fresh, smaller project while TTWJ waits for playtesters |
| 2026-12-23 | Pure farm game with animal villagers, not farm + tower defense | Tower defense was two games in one; this one is cheap to build and plays to writing |
| 2026-12-23 | Tastes per individual animal, randomized per village; species is only a hint | Otherwise the game is "solved" after one village |
| 2026-12-23 | Liking a crop is a trade-off (fast but eats), not right/wrong | Keeps choices as bets instead of memorisation |
| 2026-12-23 | Clue before the mistake | Hidden information must feel fair |
| 2026-12-23 | Fixed, expandable plots instead of infinite land | Scarcity = decisions; balanceable; fits a phone |
| 2026-12-23 | Each new field draws in a new animal | Building becomes a bet and the puzzle keeps changing |
| 2026-12-23 | Hated jobs trample crops | Without it, "everyone works" was always right; now benching is a choice |
| 2026-12-23 | Web first, Capacitor later | Testers get a link; same code becomes an app later |
| 2026-12-23 | Public GitHub repo + GitHub Pages | Free playable link for testers |
| 2026-12-23 | Art from Gemini + cleanup script; animals 48×48, tiles 32×32 | AI can't hit a pixel grid on its own; 24×24 lost the faces |
| 2026-12-23 | Sprites in plain HTML/CSS, no Pixi yet | Same rules and screen; CSS animation is enough for now |
| 2026-12-23 | 15-day season with a winter store target replaces "fill all plots" | Days were free, so spamming End day won; now days are scarce and saving vs building is the choice |
| 2026-12-23 | Events announced in the morning, never revealed after | A surprise you can react to is a decision; one you can't is noise |
| 2026-12-23 | Morning speech bubbles over the animals replace the report box | The clue appears where you make the next decision; numbers already show in the day show |
| 2026-12-23 | Sun with shades and sleepy grandma moon breathe in a sky strip; no sun arc | Characters instead of a colour filter; the arc stuttered |
| 2026-12-23 | ElevenLabs only for sound effects, not spoken lines | Most mobile players play muted; animals babble instead |
| 2026-12-23 | More crops/animals only after the core is fun | Each crop adds a taste to learn for every animal; clues get thin |

---

## 13. Ideas we killed or shelved (don't re-pitch without a reason)

- 🧊 **Farm-as-arms-factory defense:** farm products as ammo against zombies (egg grenades, cheese-wheel boulders). Good idea, but a separate game. Could come back as an event or a sequel.
- ❌ **Crops that fight zombies directly:** too close to Plants vs. Zombies.
- ❌ **Adjacency grid puzzle farming:** already done on mobile (Arabilis: Super Harvest, Topsoil, Square Farm).
- ❌ **Roguelite farm deckbuilder:** very crowded on Steam (Cropdeck, Farm Hand, Terracards and more).
- ❌ **A plain farm game with no twist:** can't stand out; it competes on content volume against big teams.
- ❌ **Infinite land / free placement and decoration as a core system:** content treadmill, impossible to balance. Decorations might return later as cosmetics.

---

## 14. Risks

| Risk | Mitigation |
|---|---|
| The village gets "solved" and days play themselves | Randomized personalities, newcomers, daily surprises |
| Hidden info feels random or unfair | Clues before mistakes, readable lines, tags that record what you've learned |
| Economy too slow (feels like a timer) or too fast | Bot balance test with targets; playtests |
| Lines repeat and get boring | 4–6 lines per case, personal quirks later |
| Scope creep (products, decorations, story...) | Pillars + scope rule; every feature must add a decision |
| Art takes over before the game is fun | No art until the squares version passes a playtest |

---

## 15. Open questions ❓

- Final name.
- One long growing village, or a series of short villages (runs)?
- How many plots in the full game (12? 16?), and does the map shape vary?
- Do products (milk, wool, eggs) earn their place, or is it scope creep?
- Monetization model.
- Do friendships change over time?
- Which asset pack, and do we commission an artist later?
