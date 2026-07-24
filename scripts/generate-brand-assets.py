from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src" / "assets"
STORE_ASSETS = ROOT / "store" / "assets"
STORE_SITE = ROOT / "store" / "site"
SCALE = 8


def point_on_curve(p0, p1, p2, p3, t):
    u = 1 - t
    return (
        u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
        u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
    )


def curve(points, steps=20):
    output = []
    for index in range(0, len(points) - 1, 3):
        p0, p1, p2, p3 = points[index:index + 4]
        output.extend(point_on_curve(p0, p1, p2, p3, step / steps) for step in range(steps))
    output.append(points[-1])
    return output


def scaled(points):
    return [(round(x * SCALE), round(y * SCALE)) for x, y in points]


def create_icon(size=128):
    canvas = Image.new("RGBA", (128 * SCALE, 128 * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    shield = curve([
        (64, 12), (79, 18), (96, 22), (108, 26),
        (108, 62), (103, 91), (64, 116),
        (25, 91), (20, 62), (20, 26),
        (32, 22), (49, 18), (64, 12),
    ])
    draw.polygon(scaled(shield), fill="#15302c", outline="#ffffff", width=3 * SCALE)

    inner_shield = curve([
        (64, 20), (77, 25), (91, 28), (100, 31),
        (100, 61), (95, 84), (64, 106),
        (33, 84), (28, 61), (28, 31),
        (37, 28), (51, 25), (64, 20),
    ])
    draw.polygon(scaled(inner_shield), fill="#159487")

    pin = curve([
        (64, 35), (50, 35), (42, 45), (42, 57),
        (42, 70), (55, 82), (64, 91),
        (73, 82), (86, 70), (86, 57),
        (86, 45), (78, 35), (64, 35),
    ])
    draw.polygon(scaled(pin), fill="#f7faf9")
    draw.ellipse((54 * SCALE, 47 * SCALE, 74 * SCALE, 67 * SCALE), fill="#f06c72")
    draw.ellipse((59 * SCALE, 52 * SCALE, 69 * SCALE, 62 * SCALE), fill="#15302c")

    canvas = canvas.resize((size, size), Image.Resampling.LANCZOS)
    return canvas


def create_promo(icon):
    width, height = 440, 280
    promo = Image.new("RGB", (width, height), "#17201f")

    world = Image.open(ASSETS / "world-map.png").convert("L")
    world = ImageEnhance.Contrast(world).enhance(1.5)
    world = world.resize((560, 280), Image.Resampling.LANCZOS)
    world_layer = Image.new("RGB", world.size, "#223c38")
    dark_layer = Image.new("RGB", world.size, "#101817")
    colored_world = Image.composite(world_layer, dark_layer, world)
    promo.paste(colored_world, (-60, 0))

    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    overlay_draw = ImageDraw.Draw(overlay)
    overlay_draw.rectangle((0, 0, width, height), fill=(16, 24, 23, 76))
    for x, y in [(80, 88), (342, 76), (322, 190), (126, 205)]:
        overlay_draw.ellipse((x - 5, y - 5, x + 5, y + 5), fill="#f06c72", outline="#ffffff", width=2)
    promo = Image.alpha_composite(promo.convert("RGBA"), overlay)

    shadow = Image.new("RGBA", promo.size, (0, 0, 0, 0))
    shadow_icon = icon.resize((154, 154), Image.Resampling.LANCZOS)
    shadow.alpha_composite(shadow_icon, (143, 69))
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    shadow.putalpha(shadow.getchannel("A").point(lambda value: int(value * 0.38)))
    promo = Image.alpha_composite(promo, shadow)

    hero_icon = icon.resize((144, 144), Image.Resampling.LANCZOS)
    promo.alpha_composite(hero_icon, (148, 62))
    return promo.convert("RGB")


def main():
    ASSETS.mkdir(parents=True, exist_ok=True)
    STORE_ASSETS.mkdir(parents=True, exist_ok=True)
    STORE_SITE.mkdir(parents=True, exist_ok=True)
    master = create_icon()
    for size in (16, 32, 64, 128):
        master.resize((size, size), Image.Resampling.LANCZOS).save(ASSETS / f"icon-{size}.png", optimize=True)
    master.save(STORE_ASSETS / "icon-128.png", optimize=True)
    master.save(STORE_SITE / "icon-128.png", optimize=True)
    create_promo(master).save(STORE_ASSETS / "small-promo-440x280.png", optimize=True)


if __name__ == "__main__":
    main()
