# コマ送りの絵は、1コマごとに位置や大きさが少しずれていると、動かしたときにがたがたして見える。
# この道具は、各コマの「頭のまん中」と「足もと」をそろえ直して、新しい1枚にする。
# 使い方: python3 align_frames.py <元の絵> <出力.png> <列> <行> <出力1コマの幅> <出力1コマの高さ> [scale] [keep-y] [frames=0,1,4,5]
#   scale   = コマごとの背の高さもそろえる（歩く絵で、コマによって体の大きさが違うとき）
#   keep-y  = 上下の位置は元のまま（うさぎの「ぴょん」のように、浮くコマを残したいとき）
#   frames= = 使うコマだけを、この順に並べる
import sys
from PIL import Image


def main_run(counts, need):
    """数の列から、いちばん長い「絵がある」つながりを返す（となりのコマからはみ出た点を無視する）。"""
    best, start = (0, 0), None
    for index, count in enumerate(list(counts) + [0]):
        if count >= need and start is None:
            start = index
        elif count < need and start is not None:
            if index - start > best[1] - best[0]:
                best = (start, index)
            start = None
    return best


def body_box(cell):
    alpha = cell.getchannel('A').point(lambda v: 1 if v > 40 else 0)
    width, height = alpha.size
    data = list(alpha.getdata())
    rows = [sum(data[y * width:(y + 1) * width]) for y in range(height)]
    top, bottom = main_run(rows, 3)
    cols = [sum(data[y * width + x] for y in range(top, bottom)) for x in range(width)]
    left, right = main_run(cols, 2)
    # 頭（上から3割）の左右のまん中を、体のまん中として使う。手足の振りに引っぱられない。
    head_bottom = top + max(1, round((bottom - top) * .3))
    head_cols = [sum(data[y * width + x] for y in range(top, head_bottom)) for x in range(left, right)]
    head_left, head_right = main_run(head_cols, 2)
    return (left, top, right, bottom), left + (head_left + head_right) / 2


def main():
    src, out = sys.argv[1], sys.argv[2]
    cols, rows, cell_w, cell_h = (int(v) for v in sys.argv[3:7])
    options = sys.argv[7:]
    scale_on, keep_y = 'scale' in options, 'keep-y' in options
    image = Image.open(src).convert('RGBA')
    src_w, src_h = image.width / cols, image.height / rows
    order = list(range(cols * rows))
    for option in options:
        if option.startswith('frames='):
            order = [int(v) for v in option[7:].split(',')]
    cells = []
    for index in order:
        c, r = index % cols, index // cols
        cell = image.crop((round(c * src_w), round(r * src_h), round((c + 1) * src_w), round((r + 1) * src_h)))
        box, head_x = body_box(cell)
        cells.append((cell, box, head_x))
    heights = sorted(box[3] - box[1] for _, box, _ in cells)
    target_h = heights[len(heights) // 2]
    baseline = max(box[3] for _, box, _ in cells) if keep_y else None
    sheet = Image.new('RGBA', (cell_w * len(cells), cell_h), (0, 0, 0, 0))
    fit = min(1, (cell_h - 8) / max(heights))
    for slot, (cell, box, head_x) in enumerate(cells):
        part = cell.crop(box)
        ratio = fit * (target_h / part.height if scale_on else 1)
        part = part.resize((max(1, round(part.width * ratio)), max(1, round(part.height * ratio))), Image.LANCZOS)
        x = slot * cell_w + cell_w / 2 - (head_x - box[0]) * ratio
        if keep_y:
            y = cell_h - 4 - (baseline - box[1]) * ratio
        else:
            y = cell_h - 4 - part.height
        x = min(max(x, slot * cell_w), (slot + 1) * cell_w - part.width)
        sheet.alpha_composite(part, (round(x), round(y)))
    if out.endswith('.webp'):
        sheet.save(out, 'WEBP', quality=90, method=6)
    else:
        sheet.save(out, optimize=True)
    print(out, sheet.size, 'コマ', len(cells))


main()
