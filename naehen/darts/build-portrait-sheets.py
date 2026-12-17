"""Pack verified source portraits named by PDC participant ID into local WebP sheets."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).parent
SOURCE = Path(sys.argv[1])
OUT = ROOT / "art" / "portraits"
N = 112
COLS = 4
SLOTS = COLS * COLS
p = ROOT / "players.json"
players = json.loads(p.read_text())
# Keep existing slots if the roster grows or its source order changes.
used = {tuple(row["tile"]) for row in players.values() if "tile" in row}
next_slot = 0
for id, player in sorted(players.items(), key=lambda it: int(it[0])):
    if "tile" in player:
        continue
    while (next_slot // SLOTS + 1, next_slot % SLOTS) in used:
        next_slot += 1
    player["tile"] = [next_slot // SLOTS + 1, next_slot % SLOTS]
    used.add(tuple(player["tile"]))
assert len(used) == len(players), "duplicate portrait tiles"

def portrait(id):
    with Image.open(SOURCE / id) as source:
        im = ImageOps.exif_transpose(source).convert("RGBA")
    if min(im.size) < 60 or im.getbbox() is None:
        raise ValueError(f"{id}: portrait too small or empty")
    alpha = im.getchannel("A")
    bounds = alpha.point(lambda px: 255 if px > 120 else 0).getbbox()
    if bounds and alpha.getextrema()[0] < 120:
        im = im.crop(bounds)
    # Anchor square crops toward the face on official studio shots.
    tile = ImageOps.fit(im, (N, N), Image.Resampling.LANCZOS, centering=(.5, .15))
    return tile

sheets = {}
for id, player in players.items():
    page, slot = player["tile"]
    assert isinstance(page, int) and page > 0 and isinstance(slot, int) and 0 <= slot < SLOTS
    layer = portrait(id)
    if page not in sheets:
        sheets[page] = Image.new("RGBA", (N * COLS, N * COLS))
    sheets[page].alpha_composite(layer, ((slot % COLS) * N, (slot // COLS) * N))
OUT.mkdir(exist_ok=True)
for page, sheet in sheets.items():
    sheet.save(OUT / f"sheet-{page}.webp", quality=78, method=6)
p.write_text(json.dumps(players, ensure_ascii=False, indent=2) + "\n")
print(f"{len(players)} portraits on {len(sheets)} sheets, total {sum(f.stat().st_size for f in OUT.glob('sheet-*.webp')):,} bytes")
