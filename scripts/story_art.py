"""Story art: cuts the 4-panel intro sheet into its panels (finding the cream gutters) and shrinks the ending photos.
Run with the scratchpad venv (Pillow + numpy): python scripts/story_art.py"""
from pathlib import Path
import numpy as np
from PIL import Image

SRC, OUT = Path('art/source'), Path('public/story')


def runs(mask: np.ndarray, min_len: int = 50) -> list:
    """Start/end pairs of True runs at least min_len long."""
    out, start = [], None
    for i, m in enumerate(list(mask) + [False]):
        if m and start is None: start = i
        if not m and start is not None:
            if i - start >= min_len: out.append((start, i))
            start = None
    return out


def panels(path: Path) -> list:
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    cream = (a.min(-1) > 225)  # the gutters and page margin are near-white cream
    rows = runs(cream.mean(1) < 0.9)
    found = []
    for y0, y1 in rows:
        for x0, x1 in runs(cream[y0:y1].mean(0) < 0.9):
            found.append((x0, y0, x1, y1))
    return found


def save(im: Image.Image, path: Path, width: int):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.convert('RGB').resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(path, quality=86)
    print('wrote', path, im.size)


if __name__ == '__main__':
    boxes = panels(SRC / 'story-intro.png')
    assert len(boxes) == 4, boxes
    sheet = Image.open(SRC / 'story-intro.png')
    for i, (x0, y0, x1, y1) in enumerate(boxes, 1):
        save(sheet.crop((x0 + 6, y0 + 6, x1 - 6, y1 - 6)), OUT / f'intro-{i}.jpg', 600)  # trim the thin dark frame
    for name in ('win', 'lose'):
        save(Image.open(SRC / f'story-{name}.png'), OUT / f'{name}.jpg', 800)
