#!/usr/bin/env python3
# G5-68：通用 villager2 小摊的 48×48 吊牌 + 24×40 竖排「杂货」店名。
# 与五章店名同一套做法：Noto Sans CJK Bold 16px 渲染后阈值化成 1-bit，再按 24×40 排两字。
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/01-primary/world"
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"

FRAME = (36, 27, 21, 255)
BOARD = (53, 84, 91, 255)
INNER = (143, 179, 170, 255)
CREAM = (238, 222, 184, 255)
CREAM_HI = (250, 239, 209, 255)
NAIL = (117, 133, 130, 255)

PLATE_BORDER = (23, 32, 35, 255)
PLATE_BG = (79, 106, 114, 255)
PLATE_INNER = (159, 190, 181, 255)
PLATE_TEXT = (245, 231, 200, 255)


def make_sign() -> None:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # 两侧挂钉：和五章吊牌同一位置（x 2–5 / 42–45, y 20–27）
    d.rectangle([2, 20, 5, 27], fill=FRAME)
    d.rectangle([42, 20, 45, 27], fill=FRAME)
    # 木板：外框 40×30，内芯 34×24，顶边留一道高光
    d.rectangle([4, 10, 43, 39], fill=FRAME)
    d.rectangle([6, 12, 41, 37], fill=BOARD)
    d.rectangle([8, 14, 39, 35], fill=INNER)
    d.rectangle([9, 15, 38, 34], fill=BOARD)
    d.line([9, 15, 38, 15], fill=(101, 139, 136, 255))
    d.rectangle([7, 13, 8, 14], fill=NAIL)
    d.rectangle([39, 13, 40, 14], fill=NAIL)
    d.rectangle([7, 35, 8, 36], fill=NAIL)
    d.rectangle([39, 35, 40, 36], fill=NAIL)
    # 三只杂货木箱：中间大箱、左右小箱，奶油色箱体 + 深色箱缝
    d.rectangle([17, 23, 30, 33], fill=FRAME)
    d.rectangle([18, 24, 29, 32], fill=CREAM)
    d.rectangle([18, 24, 29, 27], fill=CREAM_HI)
    d.line([19, 28, 28, 28], fill=(156, 133, 96, 255))
    d.line([24, 24, 24, 32], fill=(156, 133, 96, 255))
    d.rectangle([12, 27, 17, 33], fill=FRAME)
    d.rectangle([13, 28, 16, 32], fill=CREAM)
    d.line([13, 30, 16, 30], fill=(156, 133, 96, 255))
    d.rectangle([30, 27, 36, 33], fill=FRAME)
    d.rectangle([31, 28, 35, 32], fill=CREAM)
    d.line([31, 30, 35, 30], fill=(156, 133, 96, 255))
    im.save(OUT / "shop-sign-generic.png")


def make_name() -> None:
    im = Image.new("RGBA", (24, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 23, 39], fill=PLATE_BORDER)
    d.rectangle([1, 1, 22, 38], fill=PLATE_BG)
    d.rectangle([2, 2, 21, 37], outline=PLATE_INNER)
    font = ImageFont.truetype(FONT, 16, index=2)  # SC face
    for i, ch in enumerate("杂货"):
        cell = Image.new("L", (24, 18), 0)
        cd = ImageDraw.Draw(cell)
        cd.text((12, 9), ch, font=font, fill=255, anchor="mm")
        cell = cell.point(lambda v: 255 if v >= 128 else 0)
        color = Image.new("RGBA", (24, 18), PLATE_TEXT)
        im.paste(color, (0, 2 + i * 18), cell)
    im.save(OUT / "shop-name-generic.png")


if __name__ == "__main__":
    make_sign()
    make_name()
    print("shop-sign-generic.png / shop-name-generic.png")
