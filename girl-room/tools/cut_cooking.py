# 料理のゲームの絵（緑の背景で、ますめに並べて作った絵）を、1個ずつの WebP に切り出す。
# 使い方: python3 cut_cooking.py <下書きのフォルダ> <出力のフォルダ>
# 「同じなべの 前・後」のように重ねて切り替える絵は、同じ枠・同じ大きさで切って、ぴったり重なるようにする。
import importlib.util
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
source = open(os.path.join(HERE, 'cut_green.py'), encoding='utf-8').read().replace('\nmain()\n', '\n')
tools = {}
exec(source, tools)  # cut_green.py の「緑を透明にする」処理をそのまま使う

# 名前: (列, 行, 出力の高さ, 同じ枠で切る組)
SHEETS = {
    'ingredients': ('ing', 3, 3, 260, []),
    'curry': ('curry', 5, 1, 420, [[1, 2], [3, 4, 5]]),
    'onigiri': ('onigiri', 4, 1, 420, [[1, 2], [3, 4]]),
    'pancake': ('pancake', 5, 1, 420, [[1, 2], [3, 4, 5]]),
    'tools': ('tool', 4, 1, 380, []),
}


def main():
    src_dir, out_dir = sys.argv[1], sys.argv[2]
    for name, (prefix, cols, rows, height, groups) in SHEETS.items():
        image = tools['key'](Image.open(os.path.join(src_dir, name + '-src.png')))
        cell_w, cell_h = image.width // cols, image.height // rows
        cells = [image.crop((c * cell_w, r * cell_h, (c + 1) * cell_w, (r + 1) * cell_h)) for r in range(rows) for c in range(cols)]
        boxes = [tools['solid_box'](cell) for cell in cells]
        for group in groups:
            union = (min(boxes[i - 1][0] for i in group), min(boxes[i - 1][1] for i in group),
                     max(boxes[i - 1][2] for i in group), max(boxes[i - 1][3] for i in group))
            for i in group:
                boxes[i - 1] = union
        for index, (cell, box) in enumerate(zip(cells, boxes)):
            part = cell.crop(box)
            scale = height / part.height
            part = part.resize((round(part.width * scale), height), Image.LANCZOS)
            out = os.path.join(out_dir, '%s-v1-%d.webp' % (prefix, index + 1))
            part.save(out, 'WEBP', quality=88, method=6)
            print(out, part.size)
    kitchen = Image.open(os.path.join(src_dir, 'kitchen-src.png')).convert('RGB')
    kitchen.save(os.path.join(out_dir, 'kitchen-v1.webp'), 'WEBP', quality=84, method=6)


main()
