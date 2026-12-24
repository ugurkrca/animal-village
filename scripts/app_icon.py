"""App icons for the home screen: the pig's first idle frame, pixel-sharp, on the farm's grass green.
The pig fills the middle ~60% so Android's round/squircle crops ("maskable") never cut it. Run: python scripts/app_icon.py"""
from PIL import Image

pig = Image.open('public/sprites/pig.png').convert('RGBA').crop((0, 0, 48, 48))
pig = pig.crop(pig.getbbox())
for size in (512, 192, 180):
    icon = Image.new('RGBA', (size, size), (110, 168, 72, 255))
    scale = max(1, int(size * 0.6 / max(pig.size)))
    big = pig.resize((pig.width * scale, pig.height * scale), Image.NEAREST)
    icon.alpha_composite(big, ((size - big.width) // 2, (size - big.height) // 2))
    icon.convert('RGB').save(f'public/icon-{size}.png')
    print('wrote', size, 'pig x', scale)
