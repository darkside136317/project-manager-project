"""The app icon, drawn with Pillow (no Frappe here: scripts/dev/default_icons.py uses it too).

The default icon is three bars of a schedule on a rounded square of the brand colour. A company that uploads its
own icon gets it fitted into the same sizes. Sizes for the PWA manifest and the page: 192 and 512 px (rounded
corners, transparent outside), a 512 px "maskable" one (full square, the drawing inside the 80 % safe zone, for
Android's own masks) and 180 px for iOS (full square, no transparency: iOS rounds it itself).
"""

import io

from PIL import Image, ImageDraw

SIZES = {"192": 192, "512": 512, "maskable": 512, "apple": 180}
DEFAULT_ACCENT = "#f59e0b"
# the three bars: left and right ends, and vertical centre, as fractions of the side
BARS = ((0.198, 0.521, 0.276), (0.354, 0.802, 0.505), (0.292, 0.703, 0.677))
BAR_HEIGHT = 0.068
CORNER = 0.21
SUPERSAMPLE = 4


def _rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def default_icon(kind: str, background: str, ink: str = "#ffffff", accent: str | None = None) -> Image.Image:
    """The default drawing at one of SIZES: bars of `ink`, the middle one in `accent`, on `background`."""
    side = SIZES[kind]
    big = side * SUPERSAMPLE
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    full = kind in ("maskable", "apple")
    if full:
        draw.rectangle((0, 0, big, big), fill=_rgb(background))
    else:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=int(big * CORNER), fill=_rgb(background))
    scale = 0.8 if kind == "maskable" else 1.0  # keep the drawing inside the safe zone of a maskable icon
    offset = big * (1 - scale) / 2
    height = big * BAR_HEIGHT * scale
    colours = (ink, accent or DEFAULT_ACCENT, ink)
    for (left, right, middle), colour in zip(BARS, colours):
        x0, x1 = offset + left * big * scale, offset + right * big * scale
        y = offset + middle * big * scale
        draw.rounded_rectangle((x0, y - height / 2, x1, y + height / 2), radius=height / 2, fill=_rgb(colour))
    image = image.resize((side, side), Image.LANCZOS)
    return image.convert("RGB") if kind == "apple" else image


def fitted_icon(source: Image.Image, kind: str, background: str = "#ffffff") -> Image.Image:
    """A company's own picture at one of SIZES, kept whole (contained) and centred."""
    side = SIZES[kind]
    picture = source.convert("RGBA")
    full = kind in ("maskable", "apple")
    box = int(side * (0.8 if kind == "maskable" else 1.0))
    picture.thumbnail((box, box), Image.LANCZOS)
    canvas = Image.new("RGBA", (side, side), (*_rgb(background), 255) if full else (0, 0, 0, 0))
    canvas.alpha_composite(picture, ((side - picture.width) // 2, (side - picture.height) // 2))
    return canvas.convert("RGB") if kind == "apple" else canvas


def png(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, format="PNG", optimize=True)
    return out.getvalue()
