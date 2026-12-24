"""The pond's koi: a tiny top-down pixel fish (head to the right), 2 frames of tail wiggle, drawn in code.
Writes public/sprites/koi.png (32x8: two 16x8 frames). Run: python scripts/koi.py"""
from PIL import Image

W, H = 16, 8
WHITE, ORANGE, RED, EYE, EDGE = (250, 246, 236), (240, 120, 40), (214, 70, 30), (30, 24, 20), (120, 52, 24)

def frame(tail):
    im = Image.new('RGBA', (W, H))
    px = im.load()
    body = {(x, y) for x in range(W) for y in range(H) if ((x - 9.5) / 5.6) ** 2 + ((y - 3.5) / 2.1) ** 2 <= 1}
    for x, y in body:
        px[x, y] = WHITE
        if (x - 12.5) ** 2 + (y - 3) ** 2 < 2.2 or (x - 7.5) ** 2 + (y - 4.5) ** 2 < 2.6: px[x, y] = ORANGE  # the patches
    for x, y in tail: px[x, y] = RED
    px[13, 2] = px[13, 5] = EYE
    solid = body | set(tail)
    for x in range(W):  # a dark rim so it reads on blue water
        for y in range(H):
            if (x, y) not in solid and any((x + dx, y + dy) in body for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = EDGE
    return im

sheet = Image.new('RGBA', (W * 2, H))
sheet.paste(frame([(3, 3), (3, 4), (2, 2), (2, 5), (1, 1), (1, 6), (0, 1), (0, 6)]), (0, 0))  # tail spread
sheet.paste(frame([(3, 3), (3, 4), (2, 2), (2, 3), (1, 1), (1, 2), (0, 0), (0, 1)]), (W, 0))  # tail flicked up
sheet.save('public/sprites/koi.png')
print('wrote public/sprites/koi.png')
