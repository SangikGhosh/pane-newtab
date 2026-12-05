"""Generates the bundled wallpapers, their thumbnails and the extension icons.

Wallpapers are domain-warped colour fields rendered at low resolution, upscaled in
float precision and dithered with fine grain so smooth gradients never band.
Run: python3 scripts/generate-assets.py
"""

import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

PROJECT = Path(__file__).resolve().parent.parent
ROOT = PROJECT / "public"
META_PATH = PROJECT / "src" / "features" / "wallpaper" / "bundled.json"
OUT_W, OUT_H = 2880, 1800
WORK_W, WORK_H = 720, 450

WALLPAPERS = {
    "dusk": (11, ["#0b1026", "#24195a", "#6a3a8c", "#d4707e", "#f6c29a"], (0.35, 1.0)),
    "tide": (23, ["#03182a", "#0a4466", "#1c8399", "#86cbc9", "#e6f1ec"], (-0.4, 1.0)),
    "dune": (37, ["#6d4a5c", "#b56c5d", "#dc9f7c", "#ecccad", "#f6ece0"], (0.2, -1.0)),
    "graphite": (41, ["#08090b", "#15171b", "#262930", "#3d414b", "#686c77"], (0.6, 1.0)),
    "bloom": (53, ["#24092a", "#7b2552", "#d4506a", "#f39c70", "#fde0c0"], (-0.3, 1.0)),
    "mist": (67, ["#5f74a8", "#8aa2ca", "#b4c6df", "#d6e0ec", "#eef2f7"], (0.3, -1.0)),
}


def hex_rgb(value: str) -> np.ndarray:
    return np.array([int(value[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0


def srgb_to_linear(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def noise(rng: np.random.Generator, cells: int) -> np.ndarray:
    small = rng.random((max(2, round(cells * WORK_H / WORK_W)), cells)).astype(np.float32)
    return np.asarray(Image.fromarray(small, "F").resize((WORK_W, WORK_H), Image.BICUBIC))


def sample(field: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    h, w = field.shape
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    top = field[y0, x0] * (1 - fx) + field[y0, x0 + 1] * fx
    bottom = field[y0 + 1, x0] * (1 - fx) + field[y0 + 1, x0 + 1] * fx
    return top * (1 - fy) + bottom * fy


def render(seed: int, palette: list[str], direction: tuple[float, float]) -> Image.Image:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:WORK_H, 0:WORK_W].astype(np.float32)

    warp_x, warp_y = noise(rng, 3) - 0.5, noise(rng, 3) - 0.5
    base = noise(rng, 3) * 0.7 + noise(rng, 5) * 0.3
    warped = sample(base, xx + warp_x * WORK_W * 0.35, yy + warp_y * WORK_H * 0.35)

    dx, dy = direction
    ramp = (xx / WORK_W - 0.5) * dx + (yy / WORK_H - 0.5) * dy
    ramp = (ramp - ramp.min()) / (ramp.max() - ramp.min())

    field = ramp * 0.62 + warped * 0.38
    field = (field - field.min()) / (field.max() - field.min())
    field = field * field * (3 - 2 * field)

    stops = np.stack([srgb_to_linear(hex_rgb(c)) for c in palette])
    pos = field * (len(stops) - 1)
    idx = np.clip(pos.astype(int), 0, len(stops) - 2)
    t = (pos - idx)[..., None]
    linear = stops[idx] * (1 - t) + stops[idx + 1] * t

    channels = []
    grain_rng = np.random.default_rng(seed + 1000)
    for ch in range(3):
        up = Image.fromarray(linear[..., ch].astype(np.float32), "F").resize((OUT_W, OUT_H), Image.BICUBIC)
        srgb = linear_to_srgb(np.asarray(up)) * 255.0
        srgb += grain_rng.normal(0.0, 0.9, srgb.shape).astype(np.float32)
        channels.append(np.clip(np.round(srgb), 0, 255).astype(np.uint8))
    return Image.fromarray(np.stack(channels, axis=-1), "RGB")


def lightness(y: float) -> float:
    """CIE L* scaled to 0..1, matching src/lib/image.ts."""
    return (116 * y ** (1 / 3) - 16) / 100 if y > 0.008856 else (903.3 * y) / 100


def analyze(image: Image.Image) -> dict:
    """Same metrics as analyzeBitmap() in src/lib/image.ts."""
    small = srgb_to_linear(np.asarray(image.resize((48, 30), Image.BILINEAR), dtype=np.float32) / 255.0)
    luma = small @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    center = luma[6:24, 10:38]
    tint = linear_to_srgb(small.reshape(-1, 3).mean(axis=0)) * 255
    buffer = io.BytesIO()
    image.resize((32, 20), Image.LANCZOS).save(buffer, "JPEG", quality=70)
    return {
        "lightness": round(lightness(float(luma.mean())), 3),
        "centerLightness": round(lightness(float(center.mean())), 3),
        "tint": [int(round(c)) for c in tint],
        "placeholder": "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode(),
    }


def superellipse_mask(size: int, exponent: float = 5.0) -> np.ndarray:
    coords = (np.arange(size) + 0.5) / size * 2 - 1
    xx, yy = np.meshgrid(coords, coords)
    return (np.abs(xx) ** exponent + np.abs(yy) ** exponent <= 1).astype(np.float32)


def icon(size: int) -> Image.Image:
    scale = 8
    s = size * scale
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32) / s
    t = (xx + yy) / 2
    top, bottom = hex_rgb("#7fb0ff"), hex_rgb("#4a4fd6")
    rgb = top * (1 - t[..., None]) + bottom * t[..., None]

    outer = superellipse_mask(s)
    inset = int(s * 0.26)
    inner = np.zeros((s, s), np.float32)
    inner[inset : s - inset, inset : s - inset] = superellipse_mask(s - 2 * inset)
    glass = 0.82 - 0.22 * yy
    rgb = rgb * (1 - inner[..., None] * glass[..., None]) + inner[..., None] * glass[..., None]

    rgba = np.dstack([rgb * 255, outer * 255]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA").resize((size, size), Image.LANCZOS)


def main() -> None:
    (ROOT / "wallpapers" / "thumbs").mkdir(parents=True, exist_ok=True)
    (ROOT / "icons").mkdir(parents=True, exist_ok=True)

    meta = []
    for name, (seed, palette, direction) in WALLPAPERS.items():
        image = render(seed, palette, direction)
        meta.append({"id": name, "name": name.capitalize(), **analyze(image)})
        # 4:4:4 JPEG keeps the dithering grain intact; lossy WebP smooths it away and the gradients band.
        image.save(ROOT / "wallpapers" / f"{name}.jpg", "JPEG", quality=88, subsampling=0, optimize=True, progressive=True)
        image.resize((480, 300), Image.LANCZOS).save(ROOT / "wallpapers" / "thumbs" / f"{name}.webp", "WEBP", quality=82)
        print("wallpaper", name)

    META_PATH.parent.mkdir(parents=True, exist_ok=True)
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")

    for size in (16, 32, 48, 128):
        icon(size).save(ROOT / "icons" / f"icon-{size}.png")
    print("icons done")


if __name__ == "__main__":
    main()
