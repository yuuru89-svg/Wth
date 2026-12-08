#!/usr/bin/env python3
"""
Builds the FLAT version of the game: every file in one folder, no sub-folders.

Why: the GitHub website on a phone cannot upload folders. A flat copy can be
uploaded by selecting all files at once. The game code is identical; only
import paths and asset paths are rewritten.

Usage:   python3 tools/make_flat.py [output_dir]      (default: ../life-rpg-flat)
Result:  output_dir/ plus output_dir.zip
"""
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(ROOT), "life-rpg-flat")

# Folders/files that belong in the game (tests and tools are development-only).
INCLUDE_DIRS = ["src", "assets", "lib"]
INCLUDE_FILES = ["index.html", "style.css", ".nojekyll"]
SKIP_NAMES = {".gitkeep", "__pycache__"}

files = []
for d in INCLUDE_DIRS:
    for base, dirs, names in os.walk(os.path.join(ROOT, d)):
        dirs[:] = [x for x in dirs if x not in SKIP_NAMES]
        for n in names:
            if n not in SKIP_NAMES:
                files.append(os.path.join(base, n))
files += [os.path.join(ROOT, f) for f in INCLUDE_FILES if os.path.exists(os.path.join(ROOT, f))]

names = [os.path.basename(f) for f in files]
dupes = {n for n in names if names.count(n) > 1}
if dupes:
    sys.exit("Cannot flatten: duplicate file names: %s" % ", ".join(sorted(dupes)))

# 'from "../x/Y.js"'  /  import("../x/Y.js")  ->  './Y.js'
IMPORT_RE = re.compile(r"""((?:from|import\()\s*)(['"])((?:\.{1,2}/)[^'"]+)\2""")
# 'assets/tiles/tileset.png', 'lib/phaser.min.js', 'src/main.js' -> 'tileset.png' ...
PATH_RE = re.compile(r"""(?<![\w./-])(?:assets|lib|src)/(?:[\w.-]+/)*([\w.-]+\.\w+)""")


def flatten_text(text, is_js):
    if is_js:
        text = IMPORT_RE.sub(lambda m: "%s%s./%s%s" % (m.group(1), m.group(2), os.path.basename(m.group(3)), m.group(2)), text)
    return PATH_RE.sub(lambda m: m.group(1), text)


shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
for f in files:
    name = os.path.basename(f)
    dst = os.path.join(OUT, name)
    if name.endswith((".js", ".html", ".css")) and name != "phaser.min.js":
        with open(f, encoding="utf-8") as fh:
            text = fh.read()
        with open(dst, "w", encoding="utf-8") as fh:
            fh.write(flatten_text(text, name.endswith(".js")))
    elif name == "town.json":
        with open(f, encoding="utf-8") as fh:
            text = fh.read()
        with open(dst, "w", encoding="utf-8") as fh:        # tileset image path inside the map
            fh.write(text.replace("../tiles/tileset.png", "tileset.png"))
    else:
        shutil.copyfile(f, dst)

with open(os.path.join(OUT, "README.md"), "w", encoding="utf-8") as fh:
    fh.write("# Life RPG (flat layout)\n\n"
             "Same game as the folder version, but every file sits in one folder so it can be uploaded to\n"
             "GitHub from a phone. Upload ALL files in this folder to the root of your repository,\n"
             "then enable GitHub Pages (Settings > Pages > Deploy from a branch > main / root).\n\n"
             "Before Phase 3, switching to the folder version is recommended: it keeps the project organised\n"
             "(src/scenes, src/systems, src/ui, ...). See README in the folder version.\n")

zip_path = OUT + ".zip"
if os.path.exists(zip_path):
    os.remove(zip_path)
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
    for n in sorted(os.listdir(OUT)):
        z.write(os.path.join(OUT, n), n)

print("flat build: %d files -> %s" % (len(os.listdir(OUT)), zip_path))
