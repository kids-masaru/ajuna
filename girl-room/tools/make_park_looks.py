# Codex が緑の背景で作った「着替え版」のぶらんこ・すべりだいの絵を、
# 元の絵（classic-<遊び>-v3.webp）と同じ大きさ・同じ位置のまま切り抜いて WebP にする。
# 使い方: python3 make_park_looks.py  （girl-room/assets/_gen/<遊び>-<髪型>-<服>.png を読む）
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'assets', '_gen')
MOTION = os.path.join(ROOT, 'assets', 'character', 'motion')


def key(image):
    # cut_green.py と同じ切り抜き（あちらは実行すると動き出すので、ここに同じ処理を置く）。
    from PIL import ImageChops
    image = image.convert('RGB')
    r, g, b = image.split()
    other = ImageChops.lighter(r, b)
    green = ImageChops.subtract(g, other)
    alpha = green.point(lambda v: 255 if v < 28 else (0 if v > 96 else int(255 - (v - 28) * 255 / 68)))
    edge = alpha.point(lambda v: 255 if v < 250 else 0)
    g = Image.composite(ImageChops.darker(g, other), g, edge)
    return Image.merge('RGBA', (r, g, b, alpha))


for pose in ('swing', 'slide'):
    base = Image.open(os.path.join(MOTION, 'classic-%s-v3.webp' % pose)).convert('RGBA')
    size = base.size
    base_box = base.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    for hair in ('long', 'braids', 'halfup'):
        for outfit in range(5):
            src = os.path.join(GEN, '%s-%s-%d.png' % (pose, hair, outfit))
            if not os.path.exists(src):
                continue
            out = os.path.join(MOTION, 'classic-%s-%s-%d-v1.webp' % (pose, hair, outfit))
            # 絵がある範囲の高さを元の絵にそろえ、上はしと左右のまん中を合わせて置く。
            art = key(Image.open(src))
            box = art.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
            art = art.crop(box)
            # 広げた手がはみ出すときは、幅に合わせて少し小さくする（手が切れないように）。
            scale = min((base_box[3] - base_box[1]) / art.height, size[0] / art.width)
            art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
            canvas = Image.new('RGBA', size, (0, 0, 0, 0))
            canvas.alpha_composite(art, (max(0, (base_box[0] + base_box[2] - art.width) // 2), base_box[1]), (0, 0, min(art.width, size[0]), art.height))
            canvas.save(out, 'WEBP', quality=86, method=6)
            print(os.path.basename(out), size, os.path.getsize(out) // 1024, 'KB')
