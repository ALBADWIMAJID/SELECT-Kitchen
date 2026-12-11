"""Prepare small card derivatives from the ten identified original PDF photographs."""
from collections import deque
from hashlib import sha256
from pathlib import Path
import json

from PIL import Image, ImageChops, ImageDraw

ROOT = Path("app/review-public")
DISPLAY = json.loads(Path("app/src/features/catalog/display-photos.json").read_text("utf8"))



def cutout(image, plu):
    if plu == "78037901":
        return image  # The pizza already has its original PDF soft mask.
    if plu == "78038429":
        # The food outline against the kraft board, in native source coordinates.
        mask = Image.new("L", image.size)
        ImageDraw.Draw(mask).polygon([(36,17),(184,16),(187,68),(35,69),(34,64)], fill=255)
    else:
        # Only the near-white exterior connected to the photograph boundary.
        # Enclosed rice, cheese, highlights and the original contact shadow stay opaque.
        pixels = image.load()
        width, height = image.size
        mask = Image.new("L", image.size, 255)
        alpha = mask.load()
        queue = deque([(x,y) for x in range(width) for y in (0,height-1)]
                      + [(x,y) for y in range(height) for x in (0,width-1)])
        while queue:
            x,y = queue.popleft()
            if not (0 <= x < width and 0 <= y < height) or not alpha[x,y]:
                continue
            if min(pixels[x,y][:3]) < 245:
                continue
            alpha[x,y] = 0
            queue.extend(((x-1,y),(x+1,y),(x,y-1),(x,y+1)))
    image.putalpha(ImageChops.multiply(mask, image.getchannel("A")))
    return image


def main():
    directory = ROOT / "categories"
    directory.mkdir(exist_ok=True)
    data = json.loads((ROOT / "review/content.json").read_text("utf8"))
    for plu in DISPLAY["categories"] + DISPLAY["sourceAlpha"]:
        photo = next(p for p in data["photos"] if p["plu"] == plu)
        source = Path(photo["path"])
        assert sha256(source.read_bytes()).hexdigest() == photo["sha256"]
        result = Image.open(source).convert("RGBA")
        if plu in DISPLAY["sourceAlpha"]:
            assert result.getchannel("A").getextrema()[0] == 0
            result.thumbnail((240, 240), Image.Resampling.LANCZOS)
        else:
            result = cutout(result, plu)
        result.crop(result.getbbox()).save(directory / (plu + ".webp"), lossless=True, method=6)


if __name__ == "__main__":
    main()
