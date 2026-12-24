"""Turns the AI-generated sheets in art/source/ into true pixel-art sprites in public/sprites/.

The AI draws each art pixel as a block of screen pixels on a cyan (#00FFFF) background,
with compression blur. For each block this takes the median colour, keys out the cyan,
and reduces the sheet to a small palette.

Needs Pillow and NumPy:  python3 -m pip install pillow numpy
Run from the repo root:  python3 scripts/clean_sprites.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

SRC, OUT = Path('art/source'), Path('public/sprites')
ANIMALS = ['pig', 'cow', 'horse', 'sheep', 'goat', 'donkey', 'rabbit']
CROPS = ['corn', 'carrot', 'apple', 'bean']
STAGES = ['sprout', 'growing', 'mature', 'eaten', 'trampled']
TERRAIN = ['grass', 'overgrown', 'cleared', 'tilled', 'path', 'fence', 'basket', 'lock']
FRAME = 48  # animal frame size in art pixels
BASELINE = FRAME - 3  # feet rest on this row (2 empty rows below)


def is_key(px: np.ndarray) -> np.ndarray:
    """Cyan background, plus the cyan-tinted fringe compression leaves around shapes."""
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    return (np.abs(px - [0, 255, 255]).sum(-1) < 150) | ((g > r + 40) & (b > r + 40))


def to_art_pixels(path: Path, cols: int, rows: int, cell: int, strict: bool = False) -> np.ndarray:
    """Shrinks a sheet of cols×rows cells to true art pixels (RGBA), whatever size the AI delivered."""
    w, h = cols * cell, rows * cell
    im = Image.open(path).convert('RGB')
    scale = round(im.width / w)
    if im.size != (w * scale, h * scale):  # off-size sheet: resample onto the grid first
        im = im.resize((w * scale, h * scale), Image.LANCZOS)
    a = np.asarray(im).astype(int).reshape(h, scale, w, scale, 3).transpose(0, 2, 1, 3, 4).reshape(h, w, -1, 3)
    key = np.abs(a - [0, 255, 255]).sum(-1) < 140 if strict else is_key(a)  # strict: teal art (the truck) isn't background
    out = np.zeros((h, w, 4), np.uint8)
    opaque = key.mean(-1) <= 0.5
    for y, x in zip(*np.nonzero(opaque)):
        out[y, x, :3] = np.median(a[y, x][~key[y, x]], 0)
        out[y, x, 3] = 255
    return out


OUTLINE = (59, 47, 34)  # #3B2F22, the art's outline colour


def neighbours(m: np.ndarray) -> list:
    """The 8 shifted copies of a mask, one per neighbour direction."""
    p = np.pad(m, 1)
    return [p[1 + dy:p.shape[0] - 1 + dy, 1 + dx:p.shape[1] - 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]


def components(mask: np.ndarray) -> np.ndarray:
    """Labels 8-connected blobs of the mask (0 = none)."""
    labels = np.zeros(mask.shape, int)
    n = 0
    for y, x in zip(*np.nonzero(mask)):
        if labels[y, x]:
            continue
        n += 1
        stack = [(y, x)]
        labels[y, x] = n
        while stack:
            cy, cx = stack.pop()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < mask.shape[0] and 0 <= nx < mask.shape[1] and mask[ny, nx] and not labels[ny, nx]:
                        labels[ny, nx] = n
                        stack.append((ny, nx))
    return labels


def redraw_outline(a: np.ndarray, min_size: int = 30) -> np.ndarray:
    """Paints a clean 1-pixel outline on the rim of every shape.

    The AI's grid doesn't line up exactly with ours, so its thin outline comes out dashed
    or missing after shrinking. Small bits (crumbs, sparkles) are left as they are.
    """
    a = a.copy()
    op = a[..., 3] > 0
    labels = components(op)
    sizes = np.bincount(labels.ravel())
    big = op & (sizes[labels] >= min_size)
    rim = big & ~np.logical_and.reduce(neighbours(op))
    a[rim, :3] = OUTLINE
    return a


def reduce_palette(a: np.ndarray, colours: int) -> np.ndarray:
    opaque = a[..., 3] > 0
    pts = Image.fromarray(a[opaque][None, :, :3], 'RGB').quantize(colours, method=Image.Quantize.MAXCOVERAGE, kmeans=3)
    a = a.copy()
    a[opaque, :3] = np.asarray(pts.convert('RGB'))[0]
    return a


def snap_feet(sheet: np.ndarray, rows: range) -> np.ndarray:
    """Moves every frame in the given rows so its lowest pixel sits on BASELINE (stops jitter)."""
    sheet = sheet.copy()
    for r in rows:
        for c in range(4):
            f = sheet[r * FRAME:(r + 1) * FRAME, c * FRAME:(c + 1) * FRAME]
            ys = np.nonzero(f[..., 3])[0]
            if len(ys):
                f[:] = np.roll(f, BASELINE - ys.max(), axis=0)
    return sheet


def drop_crumbs(a: np.ndarray, min_size: int = 40) -> np.ndarray:
    """Removes small loose blobs (the AI likes to add floating hearts and sparkles)."""
    a = a.copy()
    op = a[..., 3] > 0
    labels = components(op)
    sizes = np.bincount(labels.ravel())
    a[op & (sizes[labels] < min_size)] = 0
    return a


def save(a: np.ndarray, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(a, 'RGBA').save(path)
    print('wrote', path)


def main():
    for name in ANIMALS:
        sheet = reduce_palette(redraw_outline(to_art_pixels(SRC / f'{name}.png', 4, 6, FRAME)), 32)
        save(snap_feet(sheet, range(5)), OUT / f'{name}.png')  # row 6 (happy) hops on purpose

    crops = reduce_palette(redraw_outline(to_art_pixels(SRC / 'crops.png', 5, 4, 32)), 32)
    for r, crop in enumerate(CROPS):
        for c, stage in enumerate(STAGES):
            save(crops[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32], OUT / 'crops' / f'{crop}-{stage}.png')

    terrain = to_art_pixels(SRC / 'terrain.png', 4, 2, 32)
    terrain[:32, :, 3] = 255  # ground tiles fill the tile completely
    terrain[32:, :32, 3] = 255
    terrain = reduce_palette(terrain, 24)  # the sheet came off-grid: fewer colours keep the tiles crisp
    terrain[32:, 32:] = redraw_outline(terrain[32:, 32:])  # fence, basket, lock
    for i, name in enumerate(TERRAIN):
        r, c = divmod(i, 4)
        save(terrain[r * 32:(r + 1) * 32, c * 32:(c + 1) * 32], OUT / 'terrain' / f'{name}.png')

    save(reduce_palette(redraw_outline(to_art_pixels(SRC / 'barn.png', 1, 1, 64)), 24), OUT / 'barn.png')

    # winter clothes for the season's end: row 1 idle, row 2 happy hop (same frames as the main sheets)
    for name in ANIMALS[:4]:  # the card animals (goat, donkey, rabbit) have no winter sheets: the game doesn't use them
        sheet = reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(SRC / f'{name}-winter.png', 4, 2, FRAME))), 32)
        save(snap_feet(sheet, range(1)), OUT / f'{name}-winter.png')

    # the old couple: rows idle, talk, rocking, worried (in the chair), cheering hop
    for name in ('grandma', 'grandpa'):
        save(couple(SRC / f'{name}.png', flip=name == 'grandma'), OUT / f'{name}.png')

    save(couple(SRC / 'fox.png', rows=6, still=(5,)), OUT / 'fox.png')  # idle, talk, walk right, rub hands, look around, tantrum
    save(reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(SRC / 'truck.png', 2, 1, 96, strict=True))), 32), OUT / 'truck.png')  # empty, loaded

    # the pond koi, seen from above, facing right: 4 wide frames (2 cells each) of swimming, then 4 of the tapped flick with bubbles
    save(reduce_palette(redraw_outline(to_art_pixels(SRC / 'koi.png', 8, 2, 32), min_size=12), 32), OUT / 'koi.png')
    # emotes over animals' heads: row 1 love, happy note, angry; row 2 unknown, friend, rival (bubble and tail drawn in)
    save(reduce_palette(to_art_pixels(SRC / 'emotes.png', 3, 2, 32), 24), OUT / 'emotes.png')
    # the morning event's sky icon: rain, heat, market, festival, snow. Strict key: the drops and snowflake are pale blue
    save(reduce_palette(to_art_pixels(SRC / 'events.png', 5, 1, 48, strict=True), 32), OUT / 'events.png')
    # grandpa's gadgets, placed on fields: scarecrow, sprinkler, radio, trough, horseshoe, beehive. Strict key: blue water
    save(reduce_palette(to_art_pixels(SRC / 'gadgets.png', 6, 1, 48, strict=True), 32), OUT / 'gadgets.png')
    save(farm_map(SRC / 'farm-map.png'), OUT / 'terrain' / 'farm.png')
    for name, tile in crop_stages(SRC / 'crops-stages.png').items():
        save(tile, OUT / 'crops' / f'{name}.png')
    # the card crops (pick 1 of 3 after a won season): pumpkin, strawberry, wheat
    for name, tile in crop_stages(SRC / 'crops-cards.png', crops=('pumpkin', 'strawberry', 'wheat')).items():
        save(tile, OUT / 'crops' / f'{name}.png')

    # the sky's two faces: row 1 breathing, row 2 sun peeks over its shades / moon yawns
    for name in ('sun', 'moon'):
        save(reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(SRC / f'{name}.png', 4, 2, 64))), 24), OUT / f'{name}.png')


def crop_stages(path: Path, cell: int = 32, crops: tuple = ('corn', 'carrot', 'apple', 'bean')) -> dict:
    """3 stages x 4 crops of single plants -> one 32px row tile per crop and stage (plant bottom-centred, soil on the bottom edge).
    eaten = the growing plant (fruit picked off); trampled = the ripe plant squashed flat."""
    a = drop_crumbs(reduce_palette(to_art_pixels(path, 3, len(crops), cell), 24))
    tiles = {}
    for r, crop in enumerate(crops):
        for c, stage in enumerate(['sprout', 'growing', 'mature']):
            p = a[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell]
            ys, xs = np.nonzero(p[..., 3])
            p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            t = np.zeros((cell, cell, 4), np.uint8)
            h, w = p.shape[:2]
            x0 = (cell - w) // 2
            t[cell - h:, x0:x0 + w] = p
            tiles[f'{crop}-{stage}'] = t
        m = Image.fromarray(tiles[f'{crop}-mature'])
        flat = np.asarray(m.resize((cell, cell // 2), Image.NEAREST)).copy()
        flat[..., :3] = (flat[..., :3] * 0.8).astype(np.uint8)
        t = np.zeros((cell, cell, 4), np.uint8); t[cell // 2:] = flat
        tiles[f'{crop}-trampled'] = t
        tiles[f'{crop}-eaten'] = tiles[f'{crop}-growing']
    return tiles


def couple(path: Path, flip: bool = False, cell: int = 64, rows: int = 5, still: tuple = (4,)) -> np.ndarray:
    """Grandma/grandpa/fox: 4 x `rows` frames of 64px (more face detail than the 48px animals); feet on one line except `still` rows (hops, tantrums)."""
    sheet = reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(path, 4, rows, cell))), 32)
    for r in range(rows):
        for c in range(4):
            f = sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell]
            if flip and r in (2, 3) and c in (2, 3):  # Gemini mirrored these chair frames: flip back so the chair stays put
                f[:] = f[:, ::-1]
            ys = np.nonzero(f[..., 3])[0]
            if r not in still and len(ys):
                f[:] = np.roll(f, cell - 2 - ys.max(), axis=0)
    return sheet


def farm_map(path: Path, w: int = 195, h: int = 260) -> np.ndarray:
    """The farm background: plain block median onto the art grid (no colour key, the pond is cyan-ish), fewer colours."""
    im = Image.open(path).convert('RGB')
    scale = round(im.width / w)
    if im.size != (w * scale, h * scale):
        im = im.resize((w * scale, h * scale), Image.LANCZOS)
    a = np.asarray(im).astype(int).reshape(h, scale, w, scale, 3).transpose(0, 2, 1, 3, 4).reshape(h, w, -1, 3)
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = np.median(a, 2)
    out[..., 3] = 255
    return reduce_palette(out, 40)


if __name__ == '__main__':
    main()
