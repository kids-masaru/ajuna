# 緑（#00FF00）の背景で作った絵を切り抜き、コマを横に並べた WebP にする。
# 使い方: python3 cut_green.py <元の絵> <出力.webp> <コマ数> <1コマの高さ> [sheet|each]
#   sheet = 全コマを同じ枠で切り、横に並べた1枚にする（コマ送り用）
#   each  = コマごとに余白を切り、出力名に -1, -2 … を付けて別々に保存する（道具の絵用）
import sys
from PIL import Image, ImageChops


def key(image):
    """緑を透明にし、ふちに残る緑のにじみを消す。"""
    image = image.convert('RGB')
    r, g, b = image.split()
    other = ImageChops.lighter(r, b)
    green = ImageChops.subtract(g, other)
    alpha = green.point(lambda v: 255 if v < 28 else (0 if v > 96 else int(255 - (v - 28) * 255 / 68)))
    # ふち（半透明の所）だけ、緑を赤・青の明るいほうまで下げる。
    edge = alpha.point(lambda v: 255 if v < 250 else 0)
    g = Image.composite(ImageChops.darker(g, other), g, edge)
    return Image.merge('RGBA', (r, g, b, alpha))


def solid_box(image):
    """うすい点を無視して、絵がある範囲を返す。"""
    return image.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()


def main():
    src, out, count, height = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    mode = sys.argv[5] if len(sys.argv) > 5 else 'sheet'
    image = key(Image.open(src))
    width = image.width // count
    frames = [image.crop((i * width, 0, (i + 1) * width, image.height)) for i in range(count)]
    boxes = [solid_box(frame) for frame in frames]
    if mode == 'each':
        for index, (frame, box) in enumerate(zip(frames, boxes)):
            part = frame.crop(box)
            scale = height / part.height
            part = part.resize((round(part.width * scale), height), Image.LANCZOS)
            name = out.replace('.webp', '-%d.webp' % (index + 1))
            part.save(name, 'WEBP', quality=88, method=6)
            print(name, part.size)
        return
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    scale = height / (box[3] - box[1])
    part_width = round((box[2] - box[0]) * scale)
    # 6番目の引数で1コマの幅を決めると、絵を左右のまん中に置いて余白を足す（絵ごとの大きさをそろえる）。
    frame_width = int(sys.argv[6]) if len(sys.argv) > 6 else part_width
    if part_width > frame_width:
        raise SystemExit('絵の幅 %d が枠 %d より大きい' % (part_width, frame_width))
    sheet = Image.new('RGBA', (frame_width * count, height), (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        part = frame.crop(box).resize((part_width, height), Image.LANCZOS)
        sheet.paste(part, (index * frame_width + (frame_width - part_width) // 2, 0))
    sheet.save(out, 'WEBP', quality=86, method=6)
    print(out, sheet.size, 'frame', frame_width, 'x', height)


if __name__ == '__main__':
    main()
