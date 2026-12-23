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
ANIMALS = ['pig', 'cow', 'horse', 'sheep']
CROPS = ['corn', 'carrot', 'apple', 'bean']
STAGES = ['sprout', 'growing', 'mature', 'eaten', 'trampled']
TERRAIN = ['grass', 'overgrown', 'cleared', 'tilled', 'path', 'fence', 'basket', 'lock']
FRAME = 48  # animal frame size in art pixels
BASELINE = FRAME - 3  # feet rest on this row (2 empty rows below)


def is_key(px: np.ndarray) -> np.ndarray:
    """Cyan background, plus the cyan-tinted fringe compression leaves around shapes."""
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    return (np.abs(px - [0, 255, 255]).sum(-1) < 150) | ((g > r + 40) & (b > r + 40))


def to_art_pixels(path: Path, cols: int, rows: int, cell: int) -> np.ndarray:
    """Shrinks a sheet of cols×rows cells to true art pixels (RGBA), whatever size the AI delivered."""
    w, h = cols * cell, rows * cell
    im = Image.open(path).convert('RGB')
    scale = round(im.width / w)
    if im.size != (w * scale, h * scale):  # off-size sheet: resample onto the grid first
        im = im.resize((w * scale, h * scale), Image.LANCZOS)
    a = np.asarray(im).astype(int).reshape(h, scale, w, scale, 3).transpose(0, 2, 1, 3, 4).reshape(h, w, -1, 3)
    key = is_key(a)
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
    for name in ANIMALS:
        sheet = reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(SRC / f'{name}-winter.png', 4, 2, FRAME))), 32)
        save(snap_feet(sheet, range(1)), OUT / f'{name}-winter.png')

    # the sky's two faces: row 1 breathing, row 2 sun peeks over its shades / moon yawns
    for name in ('sun', 'moon'):
        save(reduce_palette(redraw_outline(drop_crumbs(to_art_pixels(SRC / f'{name}.png', 4, 2, 64))), 24), OUT / f'{name}.png')


if __name__ == '__main__':
    main()
