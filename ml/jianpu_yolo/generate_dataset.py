import io
import math
import os
import random
from pathlib import Path
from typing import List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CLASSES = [
    "0", "1", "2", "3", "4", "5", "6", "7",
    "bar", "dash", "dot", "underline", "sharp", "flat",
]

FONT_PATHS = [
    r"C:\Windows\Fonts\simsun.ttc",
    r"C:\Windows\Fonts\times.ttf",
    r"C:\Windows\Fonts\timesbd.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\cour.ttf",
]

CN_TITLES = [
    "晋城往事", "茉莉花", "送别", "月亮代表我的心", "沧海一声笑",
    "青花瓷", "梁祝", "赛马", "二泉映月", "成都", "传奇",
]
CN_SUBS = [
    "1=bB  4/4  (26弦)", "1=C  4/4  Moderato", "1=G  3/4  抒情地",
    "J=80  二胡用CG定调", "陈飞 作曲  龙文 编辑", "简谱练习曲",
]
CN_LYRICS = list("长亭外古道边芳草碧连天晚风拂柳笛声残夕阳山外山春天在哪里呀在青翠的山林里")
BOWING_MARKS = ["Π", "V", "一", "二", "三", "四", "mp", "mf", "p", "f"]

IMG_SIZE = 640


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def clamp_box(x1: float, y1: float, x2: float, y2: float, w: int, h: int) -> Tuple[float, float, float, float]:
    return max(0.0, min(w - 1.0, x1)), max(0.0, min(h - 1.0, y1)), max(0.0, min(w - 1.0, x2)), max(0.0, min(h - 1.0, y2))


def draw_text_tight(
    draw: ImageDraw.ImageDraw,
    x: float,
    y: float,
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: int,
) -> Tuple[float, float, float, float]:
    bbox = draw.textbbox((x, y), text, font=font)
    draw.text((x, y), text, font=font, fill=fill)
    return float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])


def generate_sample(idx: int, out_img: Path, out_lbl: Path) -> None:
    random.seed(idx * 131 + 17)
    np.random.seed(idx * 131 + 17)

    bg_val = random.randint(238, 255)
    img = Image.new("L", (IMG_SIZE, IMG_SIZE), bg_val)

    # 轻微纸张明暗渐变
    if random.random() < 0.45:
        arr = np.array(img, dtype=np.float32)
        gx = np.linspace(random.uniform(-18, 8), random.uniform(-18, 8), IMG_SIZE)
        gy = np.linspace(random.uniform(-18, 8), random.uniform(-18, 8), IMG_SIZE)[:, None]
        arr = np.clip(arr + gx + gy, 190, 255).astype(np.uint8)
        img = Image.fromarray(arr, mode="L")

    draw = ImageDraw.Draw(img)
    ink = random.randint(5, 45)
    font_path = random.choice([p for p in FONT_PATHS if os.path.exists(p)] or FONT_PATHS)
    cn_font_path = r"C:\Windows\Fonts\simsun.ttc" if os.path.exists(r"C:\Windows\Fonts\simsun.ttc") else font_path

    # 决定是整页多行还是局部放大单/双行
    is_zoomed = random.random() < 0.25
    digit_size = random.randint(28, 42) if is_zoomed else random.randint(18, 28)
    font = load_font(font_path, digit_size)
    cn_font = load_font(cn_font_path, max(14, int(digit_size * 0.85)))
    title_font = load_font(cn_font_path, max(18, int(digit_size * 1.2)))
    mark_font = load_font(cn_font_path, max(10, int(digit_size * 0.5)))

    labels: List[Tuple[int, float, float, float, float]] = []
    cur_y = random.randint(18, 36)

    # 1. 可选顶部标题/调号干扰区（不打标签）
    if not is_zoomed and random.random() < 0.65:
        title = random.choice(CN_TITLES)
        draw.text((IMG_SIZE * 0.36, cur_y), title, font=title_font, fill=ink)
        cur_y += int(digit_size * 1.45)
        draw.text((24, cur_y), random.choice(CN_SUBS), font=mark_font, fill=ink)
        cur_y += int(digit_size * 1.35)

    # 2. 绘制多行简谱
    has_lyrics = random.random() < 0.35
    has_bowing = random.random() < 0.45
    line_gap = int(digit_size * (3.1 if has_lyrics or has_bowing else 2.25))

    while cur_y + digit_size * 2.0 < IMG_SIZE - 20:
        cur_x = float(random.randint(20, 42))
        if random.random() < 0.2:
            # 偶尔在行首加装饰括号（不打标签）
            draw.text((cur_x - 8, cur_y - 2), "(", font=font, fill=ink)

        # 生成 2~4 个小节
        num_bars = random.randint(2, 4) if not is_zoomed else random.randint(1, 3)
        for b_idx in range(num_bars):
            if cur_x > IMG_SIZE - 55:
                break
            # 每小节 2~6 个事件
            events_in_bar = random.randint(2, 6)
            underline_group: List[Tuple[float, float, int]] = []  # (x1, x2, count)
            slur_candidates: List[Tuple[float, float]] = []

            for e_idx in range(events_in_bar):
                if cur_x > IMG_SIZE - 45:
                    break
                # 偶尔画休止符 0 或普通音符 1..7
                digit = "0" if random.random() < 0.08 else str(random.randint(1, 7))
                digit_cls = int(digit)

                # 可选升降号 # / b
                if digit != "0" and random.random() < 0.12:
                    acc_sym = random.choice(["#", "b"])
                    acc_cls = 12 if acc_sym == "#" else 13
                    acc_font = load_font(font_path, max(12, int(digit_size * 0.72)))
                    ax1, ay1, ax2, ay2 = draw_text_tight(draw, cur_x, cur_y + digit_size * 0.08, acc_sym, acc_font, ink)
                    labels.append((acc_cls, ax1, ay1, ax2, ay2))
                    cur_x = ax2 + random.uniform(1.0, 3.0)

                dx1, dy1, dx2, dy2 = draw_text_tight(draw, cur_x, cur_y, digit, font, ink)
                labels.append((digit_cls, dx1, dy1, dx2, dy2))
                slur_candidates.append(((dx1 + dx2) * 0.5, dy1))

                # 决定下划线（0/1/2 条）与八度点
                ul_count = random.choices([0, 1, 2], weights=[0.48, 0.40, 0.12])[0]
                oct_mode = random.choices([-1, 0, 1], weights=[0.22, 0.58, 0.20])[0] if digit != "0" else 0
                dot_r = max(1.6, digit_size * 0.085)
                dot_cx = (dx1 + dx2) * 0.5

                # 高音点
                if oct_mode > 0:
                    num_dots = 2 if random.random() < 0.15 else 1
                    for di in range(num_dots):
                        cy_dot = dy1 - max(3.5, digit_size * 0.18) - di * (dot_r * 2.8)
                        draw.ellipse(
                            [dot_cx - dot_r, cy_dot - dot_r, dot_cx + dot_r, cy_dot + dot_r],
                            fill=ink,
                        )
                        labels.append((10, dot_cx - dot_r - 1, cy_dot - dot_r - 1, dot_cx + dot_r + 1, cy_dot + dot_r + 1))

                # 减时线记录（稍后决定单独画还是与前一个连在一起）
                if ul_count > 0:
                    if underline_group and underline_group[-1][2] == ul_count and random.random() < 0.75:
                        prev_x1, _, prev_c = underline_group[-1]
                        underline_group[-1] = (prev_x1, dx2, prev_c)
                    else:
                        underline_group.append((dx1, dx2, ul_count))

                # 低音点（位于减时线下方）
                if oct_mode < 0:
                    num_dots = 2 if random.random() < 0.12 else 1
                    ul_offset = ul_count * max(3.5, digit_size * 0.16)
                    for di in range(num_dots):
                        cy_dot = dy2 + max(4.5, digit_size * 0.22) + ul_offset + di * (dot_r * 2.8)
                        draw.ellipse(
                            [dot_cx - dot_r, cy_dot - dot_r, dot_cx + dot_r, cy_dot + dot_r],
                            fill=ink,
                        )
                        labels.append((10, dot_cx - dot_r - 1, cy_dot - dot_r - 1, dot_cx + dot_r + 1, cy_dot + dot_r + 1))

                next_x = dx2 + random.uniform(digit_size * 0.35, digit_size * 0.85)

                # 可选附点 .
                if ul_count <= 1 and random.random() < 0.15 and next_x < IMG_SIZE - 40:
                    aug_x = dx2 + max(3.0, digit_size * 0.16)
                    aug_y = dy2 - max(2.5, digit_size * 0.15)
                    draw.ellipse([aug_x - dot_r, aug_y - dot_r, aug_x + dot_r, aug_y + dot_r], fill=ink)
                    labels.append((10, aug_x - dot_r - 1, aug_y - dot_r - 1, aug_x + dot_r + 1, aug_y + dot_r + 1))
                    next_x = aug_x + random.uniform(digit_size * 0.3, digit_size * 0.65)

                # 可选延音线 -
                if ul_count == 0 and random.random() < 0.20 and next_x < IMG_SIZE - 45:
                    num_dashes = random.choice([1, 2, 3])
                    for _ in range(num_dashes):
                        if next_x > IMG_SIZE - 40:
                            break
                        dw = max(8.0, digit_size * 0.45)
                        dh = max(1.5, digit_size * 0.08)
                        dy_mid = (dy1 + dy2) * 0.5
                        draw.rectangle([next_x, dy_mid - dh * 0.5, next_x + dw, dy_mid + dh * 0.5], fill=ink)
                        labels.append((9, next_x - 1, dy_mid - dh - 1, next_x + dw + 1, dy_mid + dh + 1))
                        next_x += dw + random.uniform(digit_size * 0.3, digit_size * 0.6)

                cur_x = next_x

            # 实际绘制本小节减时线
            ul_thick = max(1.4, digit_size * 0.065)
            for ux1, ux2, uc in underline_group:
                for ui in range(uc):
                    uy = cur_y + digit_size * 1.02 + ui * max(3.5, digit_size * 0.16)
                    draw.rectangle([ux1 - 1, uy, ux2 + 1, uy + ul_thick], fill=ink)
                    labels.append((11, ux1 - 1, uy - 1.5, ux2 + 1, uy + ul_thick + 1.5))

            # 可选上方连音弧线 & 弓法干扰（不打标签）
            if has_bowing and len(slur_candidates) >= 2 and random.random() < 0.55:
                sx1, sy1 = slur_candidates[0]
                sx2, _ = slur_candidates[-1]
                if sx2 - sx1 > digit_size:
                    arc_top = max(2.0, sy1 - digit_size * 0.72)
                    draw.arc([sx1, arc_top, sx2, sy1 - 2], start=185, end=355, fill=ink, width=max(1, int(digit_size * 0.05)))
                if random.random() < 0.65:
                    draw.text((slur_candidates[0][0], max(2.0, sy1 - digit_size * 1.15)), random.choice(BOWING_MARKS), font=mark_font, fill=ink)

            # 小节线 |
            if cur_x < IMG_SIZE - 22:
                bw = max(1.5, digit_size * 0.07)
                bx = cur_x
                by1 = cur_y - digit_size * 0.08
                by2 = cur_y + digit_size * 1.15
                draw.rectangle([bx, by1, bx + bw, by2], fill=ink)
                labels.append((8, bx - 1.5, by1, bx + bw + 1.5, by2))
                cur_x += bw + random.uniform(digit_size * 0.45, digit_size * 0.85)

        # 可选下方歌词干扰（不打标签）
        if has_lyrics and cur_y + digit_size * 2.2 < IMG_SIZE:
            ly_y = cur_y + digit_size * 1.65
            lx = 26.0
            while lx < cur_x - 20 and lx < IMG_SIZE - 25:
                draw.text((lx, ly_y), random.choice(CN_LYRICS), font=cn_font, fill=ink)
                lx += digit_size * random.uniform(1.1, 1.8)

        cur_y += line_gap

    # 3. 可选轻微旋转 (-1.8° ~ +1.8°)，同步旋转标签框
    if random.random() < 0.4:
        angle = random.uniform(-1.8, 1.8)
        rad = math.radians(-angle)
        cx0, cy0 = IMG_SIZE / 2.0, IMG_SIZE / 2.0
        img = img.rotate(angle, resample=Image.BILINEAR, fillcolor=bg_val)
        cos_a, sin_a = math.cos(rad), math.sin(rad)
        rot_labels: List[Tuple[int, float, float, float, float]] = []
        for cls_id, x1, y1, x2, y2 in labels:
            pts = [(x1, y1), (x2, y1), (x2, y2), (x1, y2)]
            xs, ys = [], []
            for px, py in pts:
                dx, dy = px - cx0, py - cy0
                xs.append(cx0 + dx * cos_a - dy * sin_a)
                ys.append(cy0 + dx * sin_a + dy * cos_a)
            rot_labels.append((cls_id, min(xs), min(ys), max(xs), max(ys)))
        labels = rot_labels

    # 4. 可选轻微模糊 + JPEG 压缩失真模拟
    if random.random() < 0.35:
        img = img.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.3, 0.75)))
    if random.random() < 0.7:
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=random.randint(60, 95))
        buf.seek(0)
        img = Image.open(buf).convert("L")

    img.convert("RGB").save(out_img)

    lines_out: List[str] = []
    for cls_id, x1, y1, x2, y2 in labels:
        cx1, cy1, cx2, cy2 = clamp_box(x1, y1, x2, y2, IMG_SIZE, IMG_SIZE)
        bw = cx2 - cx1
        bh = cy2 - cy1
        if bw < 1.5 or bh < 1.5:
            continue
        xc = ((cx1 + cx2) * 0.5) / IMG_SIZE
        yc = ((cy1 + cy2) * 0.5) / IMG_SIZE
        wn = bw / IMG_SIZE
        hn = bh / IMG_SIZE
        lines_out.append(f"{cls_id} {xc:.6f} {yc:.6f} {wn:.6f} {hn:.6f}")

    out_lbl.write_text("\n".join(lines_out), encoding="utf-8")


def main() -> None:
    root = Path(__file__).resolve().parent / "dataset"
    train_count = 2400
    val_count = 400

    for split, count, offset in [("train", train_count, 0), ("val", val_count, 10000)]:
        img_dir = root / "images" / split
        lbl_dir = root / "labels" / split
        img_dir.mkdir(parents=True, exist_ok=True)
        lbl_dir.mkdir(parents=True, exist_ok=True)
        for i in range(count):
            generate_sample(offset + i, img_dir / f"{split}_{i:04d}.jpg", lbl_dir / f"{split}_{i:04d}.txt")
            if (i + 1) % 400 == 0:
                print(f"[{split}] generated {i + 1}/{count}")

    yaml_content = f"""path: {root.as_posix()}
train: images/train
val: images/val

names:
""" + "\n".join(f"  {i}: {name}" for i, name in enumerate(CLASSES)) + "\n"
    (root / "data.yaml").write_text(yaml_content, encoding="utf-8")
    print("Dataset ready at:", root)


if __name__ == "__main__":
    main()
