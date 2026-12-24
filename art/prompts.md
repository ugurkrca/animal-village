# Gemini prompts: characters

Attach `public/sprites/pig.png` and `public/sprites/barn.png` to every prompt as style references.
The cleaner (scripts/clean_sprites.py) expects art on flat cyan #00FFFF.

## Grandma

```
Create a pixel-art SPRITE SHEET of one character for a cozy top-down farming
game. Match the attached sprites exactly: same chunky pixel size, same dark
brown outline (#3B2F22), same warm soft colours, flat shading with 2-3 tones
per colour, same cute chunky proportions (big head, small body), facing the
viewer.

CHARACTER: GRANDMA. A sweet, small, round old farm lady. White hair in a
neat bun, small round glasses, rosy cheeks, a kind smile. A pale yellow
dress with tiny flowers and a white apron. Soft brown shoes.

LAYOUT: 4 columns x 5 rows of equal square cells on a flat, plain cyan
(#00FFFF) background. Grandma is the same size in every cell, with her
feet (or the chair's feet) on the same line in each row.
Row 1: standing idle, 4 frames of gentle breathing (tiny up-down movement).
Row 2: standing and talking, 4 frames (mouth open and closed, one hand
       making a small gesture).
Row 3: sitting in a wooden rocking chair, seen from the front-side,
       4 frames of the chair rocking slowly back and forth, knitting.
Row 4: sitting in the SAME rocking chair, worried: 4 frames of her
       wringing her hands, the chair still.
Row 5: standing and cheering happily, both arms up, 4 frames of a little
       hop.
The rocking chair must look exactly the same in rows 3 and 4; only its
tilt changes.

DO NOT: no text, no speech bubbles, no shadows on the background, no
anti-aliasing or blur, nothing touching the cell edges, no other
characters.
```

## Grandpa

```
Create a pixel-art SPRITE SHEET of one character for a cozy top-down farming
game. Match the attached sprites exactly: same chunky pixel size, same dark
brown outline (#3B2F22), same warm soft colours, flat shading with 2-3 tones
per colour, same cute chunky proportions (big head, small body), facing the
viewer.

CHARACTER: GRANDPA. A kind, slightly stooped old farmer. Bald on top with
white hair on the sides and a big bushy white moustache, a worn straw hat,
blue overalls over a red checked shirt, brown boots, a wooden cane.

LAYOUT: 4 columns x 5 rows of equal square cells on a flat, plain cyan
(#00FFFF) background. Grandpa is the same size in every cell, with his
feet (or the chair's feet) on the same line in each row.
Row 1: standing idle leaning on his cane, 4 frames of gentle breathing.
Row 2: standing and talking, 4 frames (moustache moving as his mouth opens
       and closes, a small wave of the hand).
Row 3: sitting in a wooden rocking chair, seen from the front-side,
       4 frames of the chair rocking slowly back and forth, cane across
       his lap.
Row 4: sitting in the SAME rocking chair, worried: 4 frames of him
       frowning and rubbing his chin, the chair still.
Row 5: standing and cheering happily, waving his straw hat in the air,
       4 frames of a little hop.
The rocking chair must look exactly the same in rows 3 and 4; only its
tilt changes.

DO NOT: no text, no speech bubbles, no shadows on the background, no
anti-aliasing or blur, nothing touching the cell edges, no other
characters.
```

## The fox (v3, used)

The v2 prompt was refused ("third-party content"): the phrase "classic animated-film con man" points at famous film foxes.
v3 describes an original fox (bowler hat, gold tooth) with no film reference, and produced art/source/fox.png.

```
Create a pixel-art SPRITE SHEET of one original character for a cozy
farming game. Match the attached sprites exactly: same chunky pixel size,
same dark brown outline (#3B2F22), same warm soft colours, flat shading
with 2-3 tones per colour.

CHARACTER: a greedy fox businessman, the villain of a cute farm game.
Funny-evil, never scary.
- Tall, skinny, slightly hunched forward, standing on two legs, with long
  thin arms and long bony fingers in grey gloves.
- A long, narrow, pointed face. Half-closed scheming eyes with thin slanted
  eyebrows. A wide, crooked, smug grin with one shiny gold tooth.
- Deep red-orange fur, a small black bowler hat.
- A tight dark purple suit with thin stripes, a red tie, a gold watch chain.
- A black briefcase with a gold clasp.
- A long bushy tail with a white tip.

LAYOUT: 4 columns x 6 rows of equal square cells on a flat, plain cyan
(#00FFFF) background. Rows: 1 idle, 2 talking (finger raised), 3 walking
right, 4 rubbing fingers greedily (briefcase on the ground), 5 looking
around, 6 silly tantrum (stomping, bowler hat popping up).

DO NOT: no text, no speech bubbles, no money symbols, no weapons, nothing
scary or realistic, no shadows on the background, no anti-aliasing or
blur, nothing touching the cell edges, no other characters.
```

## The truck (used)

2 cells: empty bed, loaded bed. The engine shudder, exhaust and drive-off are CSS (index.html), not drawn frames.

## The koi (pond)

Seen from above, swimming in the pond. The game swims it in an oval and turns it to face the way it goes,
so it must face RIGHT in every frame. Row 2 plays when the player taps it.

```
Create a pixel-art SPRITE SHEET of one koi fish for a cozy farming game.
Match the attached sprites exactly: same chunky pixel size, same dark
brown outline (#3B2F22), same warm soft colours, flat shading with 2-3
tones per colour.

CHARACTER: a cute, chubby koi fish seen from directly ABOVE (top-down,
as if looking down into a pond), facing RIGHT, head on the right.
- A plump rounded body, wider at the head, tapering to the tail.
- Creamy white scales with big soft orange-red patches (a classic
  red-and-white koi), one patch on top of the head.
- Two small dark eyes on the sides of the head, a tiny pair of whiskers.
- Flowing, translucent orange fins on both sides and a wide fan tail.
- Friendly and cute, like a small pet.

LAYOUT: 4 columns x 2 rows of equal wide cells (2:1, wider than tall) on
a flat, plain cyan (#00FFFF) background. The fish is the same size and
in the same place in every cell.
Row 1: swimming, the tail and body swaying gently left and right
(4 frames of a smooth loop).
Row 2: happy surprise when tapped: the fish flicks its tail hard, its
fins spread wide and a few small white bubbles pop up from its mouth.

DO NOT: no water, no ripples, no lily pads, no background scenery, no
text, no shadows on the background, no anti-aliasing or blur, nothing
touching the cell edges, side view (it must be seen from above).
```

## Comic: intro (4 panels) and endings

Attach art/source/grandma.png, art/source/grandpa.png, art/source/fox.png (and art/source/farm-map.png, pig.png)
so the characters look the same in every panel.

### Intro sheet

```
Create a 4-panel pixel-art COMIC PAGE for the opening of a cozy farming
game, in a 2 x 2 grid of equal square panels with thin cream borders.
Use the attached character sheets exactly: the same grandma, grandpa and
fox (same faces, clothes and colours), and the same chunky pixel-art style,
dark brown outlines (#3B2F22), warm soft colours and flat shading.
No text, no speech bubbles, no captions anywhere (the game adds them).

Panel 1 (top left): a warm golden evening on a small farm. Grandma and
grandpa sit side by side in wooden rocking chairs on the porch of a red
barn, smiling, fields of corn and an apple tree behind them.
Panel 2 (top right): a shiny black car has stopped on the dirt path. The
fox in his purple striped suit and bowler hat stands in front of the
couple, grinning with his gold tooth, holding out a long paper contract.
Panel 3 (bottom left): close-up of the couple looking worried. Grandpa
signs the contract with a shaky hand, grandma holds his arm, a tear on her
cheek. The fox's shadow falls over them.
Panel 4 (bottom right): behind the barn at night, a pig, a cow, a horse
and a sheep huddle together in a circle under the moon, looking
determined. The pig slams a hoof down in the middle.

DO NOT: no text, no letters, no speech bubbles, no logos, no anti-aliasing
or blur, no other characters.
```

### Ending: saved

```
Create one square pixel-art COMIC PANEL for the happy ending of a cozy
farming game, using the attached character sheets exactly (same grandma,
grandpa, fox, pig, cow, horse and sheep) in the same chunky pixel-art style,
dark brown outlines (#3B2F22) and warm colours. No text, no speech bubbles.

A sunny farm yard full of crates of corn, carrots, apples and green beans.
In the foreground the fox, red-faced with fury, stomps his foot, his bowler
hat flying off and his torn contract falling in pieces. Behind him grandma
and grandpa hug and laugh, and the pig, cow, horse and sheep jump and cheer.

DO NOT: no text, no letters, no anti-aliasing or blur.
```

### Ending: lost (v2: everyone leaves the same way)

v1 (below) said only "walk away down the path": Gemini turned grandpa toward the sunset road but grandma and the
animals back toward the barn, so half of them seemed to be arriving. v2 fixes one direction for everyone.

```
Create one pixel-art COMIC PANEL, 4:3 landscape, for the sad but gentle
ending of a cozy farming game. Use the attached character sheets and the
attached first version of this picture exactly: the same grandma, grandpa,
fox, pig, cow, horse and sheep, the same red barn, path, pond and dusk
sky, the same chunky pixel-art style, dark brown outlines (#3B2F22) and
soft, faded colours. No text, no speech bubbles.

Keep the scene of the attached picture, but fix the direction everyone
is walking: they are all LEAVING the farm.
- The fox stays where he is: leaning against the red barn on the LEFT,
  smugly jingling the ring of keys, briefcase at his feet.
- Grandma, grandpa and all four animals walk AWAY from the barn, to the
  RIGHT, down the dirt path towards the sunset on the horizon. We see them
  from behind and the side: every one of them faces right, towards the
  sunset, and none of them faces the barn.
- Grandpa leads, PULLING the small wooden cart of belongings behind him
  by its handle (the cart is on his left, behind him, rolling after him).
  Grandma walks beside him, holding his hand, her basket on her other arm.
- The pig, cow, horse and sheep follow BEHIND the couple in a little line,
  heads down, loyal.
- Grandma looks back over her shoulder at the farm one last time, sad but
  brave.
Sad, but warm and hopeful, not dark.

DO NOT: no text, no letters, nobody walking towards the barn or the
viewer, no anti-aliasing or blur.
```

### Ending: lost (v1)

```
Create one square pixel-art COMIC PANEL for the sad but gentle ending of a
cozy farming game, using the attached character sheets exactly (same
grandma, grandpa, fox, pig, cow, horse and sheep) in the same chunky
pixel-art style, dark brown outlines (#3B2F22) and soft, faded colours.
No text, no speech bubbles.

Dusk on the farm. The fox stands by the red barn, smugly jingling a ring of
keys. Grandma and grandpa walk away down the dirt path with a small cart of
belongings, holding hands, and the pig, cow, horse and sheep walk loyally
behind them. Sad, but warm and hopeful, not dark.

DO NOT: no text, no letters, no anti-aliasing or blur.
```

### Gadgets (6 icons, one row)

Attach: public/sprites/events.png (style), art/source/emotes.png (style). Cleaned with cell 48, strict=True (sprinkler water is blue).

```
Create a pixel-art SPRITE SHEET of 6 small farm gadget icons for a cozy
farming game, in exactly the same style as the attached icon sheets:
chunky pixel art, dark brown outlines (#3B2F22), soft warm colours, simple
readable shapes, no anti-aliasing, no blur.

Layout: ONE row of 6 icons, left to right, each centred in its own equal
square cell, all the same size, with clear space between them. Each icon
fills most of its cell and stands on its own: no ground, no shadows
reaching into other cells. Background: flat pure cyan #00FFFF everywhere,
no gradients, no texture. Do not use cyan anywhere in the icons.

1. Scarecrow: a small scarecrow on a wooden post, straw hat, patched
   shirt, straw sticking out of the sleeves, friendly stitched smile.
2. Sprinkler: a little brass garden sprinkler on a spike, spraying a
   few arcs of DARK BLUE water drops (not cyan).
3. Radio: an old wooden farmhouse radio with a round speaker, two knobs
   and a little antenna, with two tiny music notes floating up.
4. Trough: a small wooden feeding trough on short legs, filled with
   hay and a few vegetables.
5. Horseshoe: a shiny golden lucky horseshoe, open end up, with a tiny
   four-leaf clover tied to it and two small sparkles.
6. Beehive: a classic straw skep beehive (dome of coiled straw) with a
   small dark entrance hole and two cute bees buzzing around it.

DO NOT: no text, no letters, no numbers, no cyan inside the icons, no
anti-aliasing, no blur, no extra icons.
```

## New animals (pick 1 of 3 cards): goat, donkey, rabbit

Attach art/source/pig.png and art/source/sheep.png (same layout and style). One prompt per animal: replace the CHARACTER block.
Cleaned like the pig: 4 x 6 cells, 48px frames.

```
Create a pixel-art SPRITE SHEET of one farm animal for a cozy top-down
farming game. Match the attached pig and sheep sheets EXACTLY: the same
layout, the same chunky pixel size, the same dark brown outline (#3B2F22),
the same warm soft colours with flat 2-3 tone shading, the same cute
chunky proportions (big head, small round body), the same red bandana
around the neck, and the same size in its cell as the pig.

CHARACTER: <see below>

LAYOUT: exactly like the attached sheets: 4 columns x 6 rows of equal
square cells on a flat, plain cyan (#00FFFF) background, feet on the same
line in every cell (except row 6, which hops).
Row 1: idle, 4 frames of gentle breathing, facing the viewer.
Row 2: walking, 4 frames, facing right.
Row 3: working in a field, 4 frames (digging / pulling at plants).
Row 4: happily eating a crop, 4 frames, cheeks full.
Row 5: grumpy, 4 frames of stomping, a cross frown.
Row 6: happy, 4 frames of a joyful hop.

DO NOT: no text, no crops or ground drawn in the cells, no shadows on the
background, no anti-aliasing or blur, nothing touching the cell edges, no
other animals, no cyan anywhere on the animal.
```

CHARACTER blocks:
- Goat: `A small, friendly white goat with a cream belly, tiny curved grey horns, floppy ears, a little chin beard and a cheeky grin. It looks like it would eat anything.`
- Donkey: `A small, sturdy grey donkey with a pale muzzle and belly, very long upright ears, a short dark mane and a tufted tail. Half-closed, stubborn, sleepy eyes and a slightly sulky mouth.`
- Rabbit: `A small, round, fluffy light-brown rabbit with a white belly and fluffy white tail, long upright ears (one slightly floppy) and a twitchy pink nose. It is SMALLER than the pig: about two thirds of its height in the cell, feet on the same line.`

## New crops (pick 1 of 3 cards): pumpkin, strawberry, wheat

Attach art/source/crops-stages.png (same layout and style). Cleaned like it: 3 x 3 cells, 32px.

```
Create a pixel-art SPRITE SHEET of 3 crops for a cozy top-down farming
game. Match the attached crop sheet EXACTLY: the same layout (single
plants, one per cell), the same chunky pixel size, the same dark brown
outline (#3B2F22), the same warm soft colours, the same plant size and a
small mound of soil at the base of every plant.

LAYOUT: 3 columns x 3 rows of equal square cells on a flat, plain cyan
(#00FFFF) background. Columns, left to right: sprout, growing, ripe.
Each plant sits at the bottom centre of its cell.
Row 1: PUMPKIN: a small curly vine sprout; a leafy vine with a tiny green
       pumpkin; a big round bright orange pumpkin with a curly stem and
       leaves.
Row 2: STRAWBERRY: a tiny three-leaf sprout; a bushy plant with white
       flowers and small green berries; the bush full of shiny red
       strawberries with seeds.
Row 3: WHEAT: a few thin green blades; tall green stalks with young
       green ears; tall golden stalks with full heavy golden ears.

DO NOT: no text, no labels, no ground beyond the small soil mound, no
shadows on the background, no anti-aliasing or blur, nothing touching
the cell edges, no cyan in the plants.
```
