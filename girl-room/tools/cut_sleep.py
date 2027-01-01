# パジャマの立ち絵と、ベッドの場面（からっぽ・ねころぶ・ふとんをかけて眠る）を切り抜く。
# 使い方: python3 tools/cut_sleep.py <下書きのフォルダ>
#   pajama-<髪型>-src.png → assets/character/outfits/look-<髪型>-5-v1.webp（ほかの服と同じ枠・同じ背の高さ）
#   bed-<髪型>-src.png    → assets/character/care/bed-<髪型>-v1-1〜3.webp（3コマとも同じ枠）
import sys
from pathlib import Path
from PIL import Image
from cut_green import key, solid_box

ROOT = Path(__file__).resolve().parents[1]
GEN = Path(sys.argv[1])
OUTFITS = ROOT / 'assets' / 'character' / 'outfits'
CARE = ROOT / 'assets' / 'character' / 'care'
BED_HEIGHT = 640

for hair in ['long', 'braids', 'halfup']:
    # 立ち絵：はだしの絵（左半分）と同じ背の高さ・同じ足もとに合わせる。右半分（靴の重ね絵）は空にする。
    base = Image.open(OUTFITS / ('look-%s-0-bare-v1.webp' % hair)).convert('RGBA').crop((0, 0, 320, 512))
    left, top, right, bottom = solid_box(base)
    girl = key(Image.open(GEN / ('pajama-%s-src.png' % hair)))
    girl = girl.crop(solid_box(girl))
    scale = (bottom - top) / girl.height
    girl = girl.resize((round(girl.width * scale), bottom - top), Image.LANCZOS)
    sheet = Image.new('RGBA', (640, 512), (0, 0, 0, 0))
    sheet.alpha_composite(girl, ((left + right) // 2 - girl.width // 2, top))
    sheet.save(OUTFITS / ('look-%s-5-v1.webp' % hair), 'WEBP', quality=90, method=6)

    # ベッド：3コマを同じ高さにそろえ、まん中・下ぞろえで同じ枠に置く。
    beds = key(Image.open(GEN / ('bed-%s-src.png' % hair)))
    step = beds.width // 3
    frames = []
    for index in range(3):
        part = beds.crop((index * step, 0, (index + 1) * step, beds.height))
        part = part.crop(solid_box(part))
        frames.append(part.resize((round(part.width * BED_HEIGHT / part.height), BED_HEIGHT), Image.LANCZOS))
    width = max(frame.width for frame in frames) + 8
    for index, frame in enumerate(frames):
        canvas = Image.new('RGBA', (width, BED_HEIGHT), (0, 0, 0, 0))
        canvas.alpha_composite(frame, ((width - frame.width) // 2, 0))
        canvas.save(CARE / ('bed-%s-v1-%d.webp' % (hair, index + 1)), 'WEBP', quality=88, method=6)
    print(hair, width, BED_HEIGHT, [frame.width for frame in frames])
