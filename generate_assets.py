#!/usr/bin/env python3
"""
Placeholder asset + map generator for Life RPG (Phase 1).

Produces:
  assets/tiles/tileset.png        32x32 tileset (margin 1, spacing 2, edge-extruded)
  assets/maps/town.json           Tiled-compatible JSON map (embedded tileset)
  assets/characters/player.png    4x4 spritesheet (32x32 frames)

The game does NOT need Python to run. The generated files are committed, so
this script is only needed if you want to regenerate / tweak the placeholder
art or the test town layout. You can also open assets/maps/town.json directly
in the Tiled editor and edit it by hand.

Requires: Pillow  (pip install pillow)
"""
import json
import os
import random
from collections import deque

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = 32                      # tile size
COLS, ROWS = 8, 5           # tileset grid
MARGIN, SPACING = 1, 2      # tileset margin / spacing (extruded to stop seams)
W, H = 60, 40               # map size in tiles
rng = random.Random(7)


# --------------------------------------------------------------------------
# Tile drawing helpers
# --------------------------------------------------------------------------
def new_tile(fill=None):
    im = Image.new("RGBA", (T, T), fill if fill else (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def speckle(im, colors, n):
    px = im.load()
    for _ in range(n):
        px[rng.randrange(T), rng.randrange(T)] = rng.choice(colors) + (255,)


def t_grass():
    im, d = new_tile((88, 165, 72, 255))
    speckle(im, [(78, 150, 64), (98, 178, 82)], 46)
    return im


def t_grass_tuft():
    im = t_grass()
    d = ImageDraw.Draw(im)
    for x, y in ((7, 9), (21, 15), (12, 25)):
        d.line([(x, y), (x - 2, y - 4)], fill=(66, 134, 54, 255))
        d.line([(x, y), (x, y - 5)], fill=(66, 134, 54, 255))
        d.line([(x, y), (x + 2, y - 4)], fill=(66, 134, 54, 255))
    return im


def t_flowers():
    im = t_grass()
    d = ImageDraw.Draw(im)
    for _ in range(6):
        x, y = rng.randrange(3, 28), rng.randrange(3, 28)
        c = rng.choice([(250, 250, 250), (250, 220, 70), (240, 120, 170), (200, 140, 240)])
        d.rectangle([x, y, x + 1, y + 1], fill=c + (255,))
    return im


def road_base():
    im, d = new_tile((78, 80, 90, 255))
    speckle(im, [(70, 72, 82), (86, 88, 98)], 50)
    return im


LINE = (228, 228, 212, 255)


def t_road():
    return road_base()


def t_dash(box):
    def f():
        im = road_base()
        ImageDraw.Draw(im).rectangle(box, fill=LINE)
        return im
    return f


def t_zebra_h():
    im = road_base()
    d = ImageDraw.Draw(im)
    for y in (4, 20):
        d.rectangle([0, y, 31, y + 7], fill=LINE)
    return im


def t_zebra_v():
    im = road_base()
    d = ImageDraw.Draw(im)
    for x in (4, 20):
        d.rectangle([x, 0, x + 7, 31], fill=LINE)
    return im


def t_sidewalk():
    im, d = new_tile((198, 198, 204, 255))
    speckle(im, [(190, 190, 196), (206, 206, 212)], 30)
    d.line([(31, 0), (31, 31)], fill=(166, 166, 176, 255))
    d.line([(0, 31), (31, 31)], fill=(166, 166, 176, 255))
    return im


def t_plaza():
    im, d = new_tile((205, 176, 140, 255))
    line = (178, 148, 114, 255)
    d.line([(0, 0), (31, 0)], fill=line)
    d.line([(0, 16), (31, 16)], fill=line)
    d.line([(0, 0), (0, 15)], fill=line)
    d.line([(16, 17), (16, 31)], fill=line)
    speckle(im, [(212, 184, 148)], 20)
    return im


def t_dirt():
    im, d = new_tile((156, 116, 72, 255))
    speckle(im, [(140, 102, 62), (170, 130, 84), (128, 92, 56)], 70)
    return im


def t_water():
    im, d = new_tile((58, 124, 196, 255))
    for x, y in ((3, 8), (17, 14), (8, 24), (22, 27)):
        d.line([(x, y), (x + 6, y)], fill=(120, 178, 234, 255))
    speckle(im, [(70, 136, 206)], 30)
    return im


BUILDINGS = [
    # roof, roof-dark, wall, wall-dark
    ((176, 70, 62), (140, 52, 48), (236, 222, 196), (206, 190, 160)),
    ((70, 104, 170), (52, 80, 140), (226, 232, 238), (190, 200, 212)),
    ((120, 96, 72), (92, 70, 52), (244, 214, 160), (212, 180, 124)),
]


def t_roof(i):
    def f():
        roof, dark, _, _ = BUILDINGS[i]
        im, d = new_tile(roof + (255,))
        for y in (7, 15, 23):
            d.line([(0, y), (31, y)], fill=dark + (255,))
        d.rectangle([0, 28, 31, 31], fill=dark + (255,))
        return im
    return f


def wall_base(i):
    _, _, wall, wd = BUILDINGS[i]
    im, d = new_tile(wall + (255,))
    for x in (0, 16):
        d.line([(x, 0), (x, 31)], fill=wd + (255,))
    return im


def t_wall(i):
    return lambda: wall_base(i)


def t_win(i):
    def f():
        im = wall_base(i)
        d = ImageDraw.Draw(im)
        d.rectangle([7, 6, 24, 23], fill=(70, 56, 44, 255))
        d.rectangle([9, 8, 22, 21], fill=(150, 205, 235, 255))
        d.line([(15, 8), (15, 21)], fill=(70, 56, 44, 255))
        d.line([(9, 14), (22, 14)], fill=(70, 56, 44, 255))
        d.line([(10, 9), (13, 9)], fill=(220, 240, 250, 255))
        return im
    return f


def t_door(i):
    def f():
        im = wall_base(i)
        d = ImageDraw.Draw(im)
        d.rectangle([7, 4, 24, 31], fill=(80, 50, 26, 255))
        d.rectangle([9, 6, 22, 31], fill=(124, 78, 42, 255))
        d.rectangle([19, 18, 21, 20], fill=(240, 200, 80, 255))
        d.rectangle([5, 30, 26, 31], fill=(150, 150, 156, 255))
        return im
    return f


def t_trunk():
    im, d = new_tile()
    d.ellipse([5, 22, 27, 31], fill=(0, 0, 0, 60))
    d.rectangle([12, 0, 19, 27], fill=(104, 70, 40, 255))
    d.rectangle([12, 0, 14, 27], fill=(124, 86, 52, 255))
    d.rectangle([17, 0, 19, 27], fill=(84, 54, 30, 255))
    return im


def t_canopy():
    im, d = new_tile()
    d.ellipse([1, 1, 31, 31], fill=(46, 124, 56, 255))
    d.ellipse([4, 3, 28, 26], fill=(60, 148, 68, 255))
    d.ellipse([7, 5, 17, 14], fill=(88, 176, 90, 255))
    for x, y in ((20, 12), (12, 20), (22, 21)):
        d.ellipse([x, y, x + 4, y + 3], fill=(42, 112, 50, 255))
    return im


def t_bush():
    im, d = new_tile()
    d.ellipse([3, 20, 29, 31], fill=(0, 0, 0, 50))
    d.ellipse([3, 10, 28, 28], fill=(50, 130, 60, 255))
    d.ellipse([6, 12, 20, 22], fill=(72, 158, 78, 255))
    d.ellipse([9, 13, 13, 16], fill=(120, 190, 110, 255))
    return im


def t_fence_h():
    im, d = new_tile()
    wood, dark = (166, 118, 68, 255), (128, 88, 50, 255)
    d.rectangle([0, 13, 31, 16], fill=wood)
    d.rectangle([0, 21, 31, 24], fill=wood)
    d.rectangle([0, 16, 31, 16], fill=dark)
    d.rectangle([0, 24, 31, 24], fill=dark)
    d.rectangle([0, 9, 3, 29], fill=dark)
    return im


def t_fence_v():
    im, d = new_tile()
    wood, dark = (166, 118, 68, 255), (128, 88, 50, 255)
    d.rectangle([12, 0, 15, 31], fill=wood)
    d.rectangle([20, 0, 23, 31], fill=wood)
    d.rectangle([15, 0, 15, 31], fill=dark)
    d.rectangle([23, 0, 23, 31], fill=dark)
    d.rectangle([9, 0, 26, 3], fill=dark)
    return im


def t_lamp():
    im, d = new_tile()
    d.ellipse([6, 0, 25, 18], fill=(255, 240, 170, 60))
    d.rectangle([15, 10, 16, 29], fill=(60, 62, 72, 255))
    d.rectangle([11, 28, 20, 31], fill=(60, 62, 72, 255))
    d.ellipse([11, 4, 20, 12], fill=(255, 240, 170, 255))
    return im


def t_bench():
    im, d = new_tile()
    d.ellipse([2, 22, 29, 30], fill=(0, 0, 0, 45))
    wood, dark = (170, 120, 70, 255), (120, 80, 46, 255)
    d.rectangle([3, 9, 28, 13], fill=wood)
    d.rectangle([3, 14, 28, 19], fill=dark)
    d.rectangle([3, 20, 28, 22], fill=wood)
    d.rectangle([5, 22, 7, 27], fill=(70, 70, 78, 255))
    d.rectangle([24, 22, 26, 27], fill=(70, 70, 78, 255))
    return im


def t_flowerbed():
    im, d = new_tile()
    d.rectangle([2, 8, 29, 28], fill=(110, 72, 40, 255))
    d.rectangle([4, 10, 27, 26], fill=(84, 58, 36, 255))
    for _ in range(9):
        x, y = rng.randrange(5, 25), rng.randrange(11, 24)
        c = rng.choice([(250, 90, 100), (250, 220, 70), (240, 130, 190), (250, 250, 250)])
        d.rectangle([x, y, x + 2, y + 2], fill=c + (255,))
        d.point((x + 1, y + 3), fill=(60, 140, 60, 255))
    return im


# --------------------------------------------------------------------------
# Tile table. Order defines the tile ids (0-based) in the tileset.
# --------------------------------------------------------------------------
TILES = []   # (name, drawfn, collides)


def add(name, fn, collides=False):
    TILES.append((name, fn, collides))
    return len(TILES) - 1


GRASS = add("grass", t_grass)
GRASS_TUFT = add("grass_tuft", t_grass_tuft)
FLOWERS = add("flowers", t_flowers)
ROAD = add("road", t_road)
DASH_B = add("road_dash_b", t_dash([8, 30, 23, 31]))
DASH_T = add("road_dash_t", t_dash([8, 0, 23, 1]))
DASH_R = add("road_dash_r", t_dash([30, 8, 31, 23]))
DASH_L = add("road_dash_l", t_dash([0, 8, 1, 23]))
ZEBRA_H = add("zebra_h", t_zebra_h)
ZEBRA_V = add("zebra_v", t_zebra_v)
SIDEWALK = add("sidewalk", t_sidewalk)
PLAZA = add("plaza", t_plaza)
DIRT = add("dirt", t_dirt)
WATER = add("water", t_water, True)
ROOF = [add("roof_%s" % "abc"[i], t_roof(i), True) for i in range(3)]
WALL = [add("wall_%s" % "abc"[i], t_wall(i), True) for i in range(3)]
WIN = [add("window_%s" % "abc"[i], t_win(i), True) for i in range(3)]
DOOR = [add("door_%s" % "abc"[i], t_door(i), True) for i in range(3)]
TRUNK = add("tree_trunk", t_trunk, True)
CANOPY = add("tree_canopy", t_canopy)
BUSH = add("bush", t_bush, True)
FENCE_H = add("fence_h", t_fence_h, True)
FENCE_V = add("fence_v", t_fence_v, True)
LAMP = add("lamp", t_lamp, True)
BENCH = add("bench", t_bench, True)
FLOWERBED = add("flowerbed", t_flowerbed, True)

GROUND_GRASS = (GRASS, GRASS_TUFT, FLOWERS)
assert len(TILES) <= COLS * ROWS


# --------------------------------------------------------------------------
# Tileset image (margin + spacing + 1px edge extrusion)
# --------------------------------------------------------------------------
def build_tileset():
    sw = MARGIN * 2 + COLS * T + (COLS - 1) * SPACING
    sh = MARGIN * 2 + ROWS * T + (ROWS - 1) * SPACING
    sheet = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    for idx, (name, fn, _) in enumerate(TILES):
        tile = fn()
        c, r = idx % COLS, idx // COLS
        x = MARGIN + c * (T + SPACING)
        y = MARGIN + r * (T + SPACING)
        padded = Image.new("RGBA", (T + 2, T + 2), (0, 0, 0, 0))
        padded.paste(tile, (1, 1))
        px, tp = padded.load(), tile.load()
        for i in range(T):                       # extrude edges
            px[i + 1, 0] = tp[i, 0]
            px[i + 1, T + 1] = tp[i, T - 1]
            px[0, i + 1] = tp[0, i]
            px[T + 1, i + 1] = tp[T - 1, i]
        px[0, 0], px[T + 1, 0] = tp[0, 0], tp[T - 1, 0]
        px[0, T + 1], px[T + 1, T + 1] = tp[0, T - 1], tp[T - 1, T - 1]
        sheet.paste(padded, (x - 1, y - 1))
    return sheet


# --------------------------------------------------------------------------
# Town map
# --------------------------------------------------------------------------
ground = [[GRASS] * W for _ in range(H)]
objects = [[-1] * W for _ in range(H)]
above = [[-1] * W for _ in range(H)]
reserved = set()      # tiles trees/bushes must not use


def inb(x, y):
    return 0 <= x < W and 0 <= y < H


def reserve(x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            reserved.add((x, y))


# grass variety
for y in range(H):
    for x in range(W):
        r = rng.random()
        ground[y][x] = FLOWERS if r < 0.04 else GRASS_TUFT if r < 0.16 else GRASS

# roads: horizontal (rows 19-20) and vertical (cols 29-30)
for x in range(1, W - 1):
    ground[19][x] = DASH_B if x % 2 == 0 else ROAD
    ground[20][x] = DASH_T if x % 2 == 0 else ROAD
for y in range(1, H - 1):
    if y in (19, 20):
        continue
    ground[y][29] = DASH_R if y % 2 == 0 else ROAD
    ground[y][30] = DASH_L if y % 2 == 0 else ROAD

# sidewalks along both roads
for x in range(1, W - 1):
    if x in (29, 30):
        continue
    ground[18][x] = SIDEWALK
    ground[21][x] = SIDEWALK
for y in range(1, H - 1):
    if y in (19, 20):
        continue
    ground[y][28] = SIDEWALK
    ground[y][31] = SIDEWALK

# crosswalks
for y in (19, 20):
    ground[y][28] = ZEBRA_H
    ground[y][31] = ZEBRA_H
for x in (29, 30):
    ground[18][x] = ZEBRA_V
    ground[21][x] = ZEBRA_V

reserve(1, 18, W - 2, 21)
reserve(28, 1, 31, H - 2)


def place_building(x0, y_bottom, w, color):
    """4 rows tall: 2 roof rows, window row, door row. Door is centered."""
    door_x = x0 + w // 2
    for i in range(w):
        x = x0 + i
        objects[y_bottom - 3][x] = ROOF[color]
        objects[y_bottom - 2][x] = ROOF[color]
        objects[y_bottom - 1][x] = WIN[color] if i % 2 == 0 else WALL[color]
        objects[y_bottom][x] = DOOR[color] if x == door_x else (WIN[color] if i % 2 == 1 else WALL[color])
    reserve(x0 - 1, y_bottom - 4, x0 + w, y_bottom + 2)
    return door_x


def door_path(door_x, y_from, y_to):
    for y in range(y_from, y_to + 1):
        ground[y][door_x] = PLAZA
        reserved.add((door_x, y))
        reserved.add((door_x - 1, y))
        reserved.add((door_x + 1, y))


def fence_row(y, x0, x1, gaps):
    for x in range(x0, x1 + 1):
        if x in gaps:
            continue
        objects[y][x] = FENCE_H
        reserved.add((x, y))


# ---- North blocks: buildings facing the main road (door row = 15) ----------
nw = [(4, 6, 0), (12, 7, 1), (21, 6, 2)]
ne = [(34, 8, 2), (45, 7, 0)]
for gaps_block, specs, fx0, fx1 in ((None, nw, 3, 27), (None, ne, 32, 57)):
    gaps = set()
    for x0, w, color in specs:
        dx = place_building(x0, 15, w, color)
        door_path(dx, 16, 17)
        gaps.add(dx)
    fence_row(17, fx0, fx1, gaps)
    for x in range(fx0, fx1 + 1):          # front lawn
        reserved.add((x, 16))
        if ground[16][x] == GRASS_TUFT and rng.random() < 0.5:
            ground[16][x] = FLOWERS

# ---- NE pond ---------------------------------------------------------------
for y in range(2, 10):
    for x in range(44, 56):
        if ((x - 49.5) / 5.2) ** 2 + ((y - 5.5) / 2.8) ** 2 <= 1.0:
            ground[y][x] = WATER
            reserved.add((x, y))
reserve(43, 1, 56, 10)

# ---- SE block: two buildings, inner footpath on row 33 --------------------
se = [(34, 7, 1), (44, 8, 0)]
for x in range(32, 58):
    ground[33][x] = PLAZA
reserve(32, 32, 57, 34)
for x0, w, color in se:
    dx = place_building(x0, 31, w, color)
    door_path(dx, 32, 32)

# ---- SW park ---------------------------------------------------------------
for y in range(26, 34):                     # plaza
    for x in range(10, 20):
        ground[y][x] = PLAZA
reserve(9, 25, 20, 34)
for y in range(22, 26):                     # path north to the sidewalk
    for x in (14, 15):
        ground[y][x] = DIRT
reserve(13, 22, 16, 26)
for x in range(20, 28):                     # path east to the sidewalk
    for y in (29, 30):
        ground[y][x] = DIRT
reserve(20, 28, 28, 31)
for x in range(3, 10):                      # path west
    for y in (29, 30):
        ground[y][x] = DIRT
reserve(3, 28, 9, 31)
for x, y in ((14, 29), (15, 29), (14, 30), (15, 30)):   # fountain
    ground[y][x] = WATER
objects_fixed = [
    (12, 29, BENCH), (17, 30, BENCH), (14, 27, BENCH), (15, 32, BENCH),
    (10, 26, LAMP), (19, 26, LAMP), (10, 33, LAMP), (19, 33, LAMP),
    (11, 27, FLOWERBED), (18, 27, FLOWERBED), (11, 32, FLOWERBED), (18, 32, FLOWERBED),
]
for x, y, tid in objects_fixed:
    objects[y][x] = tid

# ---- Street furniture along the sidewalks ---------------------------------
for x, y, tid in [(5, 18, LAMP), (24, 18, LAMP), (36, 18, LAMP), (54, 18, LAMP),
                  (6, 21, LAMP), (24, 21, LAMP), (36, 21, LAMP), (54, 21, LAMP),
                  (9, 21, BENCH), (40, 21, BENCH), (48, 18, BENCH), (28, 8, LAMP),
                  (31, 8, LAMP), (28, 30, LAMP), (31, 28, LAMP)]:
    objects[y][x] = tid

# ---- World border: a ring of trees ----------------------------------------
for x in range(W):
    objects[0][x] = TRUNK
    objects[H - 1][x] = TRUNK
    if x:
        above[H - 2][x] = CANOPY
for y in range(H):
    objects[y][0] = TRUNK
    objects[y][W - 1] = TRUNK
    if y:
        above[y - 1][0] = CANOPY
        above[y - 1][W - 1] = CANOPY
# keep the road ends readable: no canopy over the two roads' last tile
for x in (29, 30):
    above[H - 2][x] = -1
for y in (19, 20):
    above[y][0] = above[y][W - 1] = -1
    above[y - 1][0] = above[y - 1][W - 1] = -1 if y == 19 else above[y - 1][0]

# ---- Random trees and bushes ----------------------------------------------
def free_for_tree(x, y):
    if not (2 <= x <= W - 3 and 3 <= y <= H - 3):
        return False
    for cx, cy in ((x, y), (x, y - 1)):
        if (cx, cy) in reserved or objects[cy][cx] != -1 or above[cy][cx] != -1:
            return False
    for nx, ny in ((x - 1, y), (x + 1, y), (x, y + 1), (x - 1, y - 1), (x + 1, y - 1)):
        if inb(nx, ny) and ground[ny][nx] not in GROUND_GRASS:
            return False
        if inb(nx, ny) and objects[ny][nx] in (WALL + WIN + DOOR + ROOF):
            return False
    return ground[y][x] in GROUND_GRASS


trees = 0
for _ in range(6000):
    if trees >= 85:
        break
    x, y = rng.randrange(2, W - 2), rng.randrange(3, H - 2)
    if free_for_tree(x, y):
        objects[y][x] = TRUNK
        above[y - 1][x] = CANOPY
        trees += 1
bushes = 0
for _ in range(4000):
    if bushes >= 40:
        break
    x, y = rng.randrange(2, W - 2), rng.randrange(2, H - 2)
    if (x, y) not in reserved and objects[y][x] == -1 and above[y][x] == -1 and ground[y][x] in GROUND_GRASS:
        objects[y][x] = BUSH
        bushes += 1

# ---- Spawn + sanity checks -------------------------------------------------
SPAWN = (31, 23)
collide_ids = {i for i, (_, _, c) in enumerate(TILES) if c}


def blocked(x, y):
    return ground[y][x] in collide_ids or objects[y][x] in collide_ids


assert not blocked(*SPAWN)
seen = {SPAWN}
q = deque([SPAWN])
while q:
    cx, cy = q.popleft()
    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
        if inb(nx, ny) and (nx, ny) not in seen and not blocked(nx, ny):
            seen.add((nx, ny))
            q.append((nx, ny))
for y in range(H):
    for x in range(W):
        if ground[y][x] in (ROAD, DASH_B, DASH_T, DASH_R, DASH_L, SIDEWALK, PLAZA, DIRT, ZEBRA_H, ZEBRA_V) \
                and not blocked(x, y):
            assert (x, y) in seen, "unreachable walkable tile at %d,%d" % (x, y)


# --------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------
def flat(grid):
    return [(v + 1) for row in grid for v in row]    # gid = id + 1, 0 = empty


def tilelayer(i, name, grid):
    return {"id": i, "name": name, "type": "tilelayer", "width": W, "height": H,
            "x": 0, "y": 0, "opacity": 1, "visible": True, "data": flat(grid)}


sheet = build_tileset()
os.makedirs(os.path.join(ROOT, "assets", "tiles"), exist_ok=True)
sheet.save(os.path.join(ROOT, "assets", "tiles", "tileset.png"))

tile_props = [{"id": i, "properties": [{"name": "collides", "type": "bool", "value": True}]}
              for i, (_, _, c) in enumerate(TILES) if c]
tiled_map = {
    "compressionlevel": -1, "height": H, "width": W, "infinite": False,
    "orientation": "orthogonal", "renderorder": "right-down",
    "tilewidth": T, "tileheight": T, "type": "map", "version": "1.10",
    "tiledversion": "1.10.2", "nextlayerid": 5, "nextobjectid": 2,
    "layers": [
        tilelayer(1, "ground", ground),
        tilelayer(2, "objects", objects),
        tilelayer(3, "above", above),
        {"id": 4, "name": "spawns", "type": "objectgroup", "draworder": "topdown",
         "opacity": 1, "visible": True, "x": 0, "y": 0,
         "objects": [{"id": 1, "name": "player", "type": "spawn", "point": True,
                      "x": SPAWN[0] * T + T // 2, "y": SPAWN[1] * T + T // 2,
                      "width": 0, "height": 0, "rotation": 0, "visible": True}]},
    ],
    "tilesets": [{
        "firstgid": 1, "name": "town-tiles", "image": "../tiles/tileset.png",
        "imagewidth": sheet.width, "imageheight": sheet.height,
        "margin": MARGIN, "spacing": SPACING, "tilewidth": T, "tileheight": T,
        "tilecount": COLS * ROWS, "columns": COLS, "tiles": tile_props,
    }],
}
os.makedirs(os.path.join(ROOT, "assets", "maps"), exist_ok=True)
with open(os.path.join(ROOT, "assets", "maps", "town.json"), "w") as fh:
    json.dump(tiled_map, fh, separators=(",", ":"))


# --------------------------------------------------------------------------
# Player spritesheet: 4 cols (idle, step A, idle, step B) x 4 rows
# rows: 0 down, 1 left, 2 right, 3 up
# --------------------------------------------------------------------------
def draw_player_frame(d, ox, oy, facing, step):
    skin, hair = (240, 202, 160, 255), (74, 52, 36, 255)
    shirt, pants, shoe = (66, 128, 214, 255), (52, 56, 82, 255), (40, 34, 34, 255)
    bob = 1 if step in (1, 3) else 0
    # shadow
    d.ellipse([ox + 9, oy + 27, ox + 22, oy + 31], fill=(0, 0, 0, 60))
    # legs
    lift_l = 2 if step == 1 else 0
    lift_r = 2 if step == 3 else 0
    if facing in ("down", "up"):
        d.rectangle([ox + 11, oy + 21 - lift_l, ox + 14, oy + 28 - lift_l], fill=pants)
        d.rectangle([ox + 17, oy + 21 - lift_r, ox + 20, oy + 28 - lift_r], fill=pants)
        d.rectangle([ox + 11, oy + 27 - lift_l, ox + 14, oy + 29 - lift_l], fill=shoe)
        d.rectangle([ox + 17, oy + 27 - lift_r, ox + 20, oy + 29 - lift_r], fill=shoe)
    else:
        sh = {1: -2, 3: 2}.get(step, 0)
        d.rectangle([ox + 13 + sh, oy + 21, ox + 17 + sh, oy + 28], fill=pants)
        d.rectangle([ox + 14 - sh, oy + 21, ox + 18 - sh, oy + 28], fill=(44, 48, 72, 255))
        d.rectangle([ox + 13 + sh, oy + 27, ox + 18 + sh, oy + 29], fill=shoe)
        d.rectangle([ox + 14 - sh, oy + 27, ox + 19 - sh, oy + 29], fill=shoe)
    # torso
    d.rectangle([ox + 10, oy + 12 + bob, ox + 21, oy + 21 + bob], fill=shirt)
    # arms
    if facing in ("down", "up"):
        d.rectangle([ox + 8, oy + 13 + bob, ox + 9, oy + 20 + bob], fill=skin)
        d.rectangle([ox + 22, oy + 13 + bob, ox + 23, oy + 20 + bob], fill=skin)
    else:
        d.rectangle([ox + 14, oy + 13 + bob, ox + 17, oy + 20 + bob], fill=(54, 108, 188, 255))
    # head
    d.rectangle([ox + 10, oy + 2 + bob, ox + 21, oy + 12 + bob], fill=skin)
    if facing == "down":
        d.rectangle([ox + 10, oy + 2 + bob, ox + 21, oy + 5 + bob], fill=hair)
        d.rectangle([ox + 12, oy + 8 + bob, ox + 13, oy + 9 + bob], fill=(30, 30, 40, 255))
        d.rectangle([ox + 18, oy + 8 + bob, ox + 19, oy + 9 + bob], fill=(30, 30, 40, 255))
    elif facing == "up":
        d.rectangle([ox + 10, oy + 2 + bob, ox + 21, oy + 10 + bob], fill=hair)
    elif facing == "left":
        d.rectangle([ox + 10, oy + 2 + bob, ox + 21, oy + 5 + bob], fill=hair)
        d.rectangle([ox + 17, oy + 5 + bob, ox + 21, oy + 9 + bob], fill=hair)
        d.rectangle([ox + 11, oy + 8 + bob, ox + 12, oy + 9 + bob], fill=(30, 30, 40, 255))
    else:
        d.rectangle([ox + 10, oy + 2 + bob, ox + 21, oy + 5 + bob], fill=hair)
        d.rectangle([ox + 10, oy + 5 + bob, ox + 14, oy + 9 + bob], fill=hair)
        d.rectangle([ox + 19, oy + 8 + bob, ox + 20, oy + 9 + bob], fill=(30, 30, 40, 255))


player = Image.new("RGBA", (T * 4, T * 4), (0, 0, 0, 0))
pd = ImageDraw.Draw(player)
for row, facing in enumerate(("down", "left", "right", "up")):
    for col in range(4):
        draw_player_frame(pd, col * T, row * T, facing, col)
os.makedirs(os.path.join(ROOT, "assets", "characters"), exist_ok=True)
player.save(os.path.join(ROOT, "assets", "characters", "player.png"))

print("tileset %dx%d, map %dx%d, trees=%d, bushes=%d, reachable tiles=%d"
      % (sheet.width, sheet.height, W, H, trees, bushes, len(seen)))
