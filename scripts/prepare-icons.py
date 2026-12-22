#!/usr/bin/env python3
"""Ensure game icon is a valid 512x512 RGBA PNG for electron-builder on Windows & Linux."""
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_ICON = ROOT / "src" / "assets" / "icon.png"


def resize_with_pillow(path: Path, size: int = 512) -> bool:
    try:
        from PIL import Image
    except ImportError:
        return False
    with Image.open(path) as img:
        img = img.convert("RGBA")
        if img.size != (size, size):
            img = img.resize((size, size), Image.Resampling.LANCZOS)
        img.save(path, format="PNG")
    print(f"Prepared {path} -> {size}x{size} RGBA PNG via Pillow")
    return True


def verify_png_dimensions(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path} is not a valid PNG file")
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def main() -> int:
    if not SRC_ICON.exists():
        print(f"Missing icon file: {SRC_ICON}", file=sys.stderr)
        return 1
    if not resize_with_pillow(SRC_ICON, 512):
        w, h = verify_png_dimensions(SRC_ICON)
        print(f"Pillow unavailable; verified existing PNG {SRC_ICON} is {w}x{h}")
        if w < 256 or h < 256:
            print("Icon must be at least 256x256 for electron-builder", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
