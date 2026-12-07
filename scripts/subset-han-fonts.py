"""Prepare the app's local WOFF2 faces from the six Adobe OTFs documented in THIRD_PARTY_NOTICES.md.

Run with fontTools and Brotli installed: python scripts/subset-han-fonts.py /path/to/original-otfs
"""
import argparse
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "src/web/fonts"
FAMILIES = ("Sans", "Serif", "Mono")
WEIGHTS = {"Regular": 400, "Bold": 700}


def repertoire():
    core = set(range(0x20, 0x100)) | set(range(0x2000, 0x2070))
    core.update(range(0x3000, 0x3040))
    core.update(range(0xFF01, 0xFF61))
    paths = [*(ROOT / "src/web").rglob("*.ts"), ROOT / "src/web/index.html",
             ROOT / "src/seed/vocabulary.ts", ROOT / "src/seed/offered.ts"]
    for path in paths:
        core.update(ord(c) for c in path.read_text(encoding="utf-8") if ord(c) >= 0x20)
    core.update(map(ord, "思源黑体宋体等宽标准粗体芙莉莲葬送的芙莉莲菲伦修塔尔克辛美尔兴趣同好名片示例"))
    common = set()
    # The level-one GB 2312 hanzi occupy rows 16 through 55.
    for lead in range(0xB0, 0xD8):
        for trail in range(0xA1, 0xFF):
            common.update(map(ord, bytes([lead, trail]).decode("gb2312", errors="ignore")))
    catalog = json.loads((ROOT / "src/seed/prefilled-fandoms.json").read_text(encoding="utf-8"))
    for entry in [*catalog["fandoms"], *catalog["characters"]]:
        common.update(map(ord, entry.get("zhName", "")))
    return {"": core, "-common": common - core}


def rename(font, family, style, part):
    family_name = "Fandom Han " + family
    postscript = "FandomHan" + family + "-" + style + ("Common" if part else "")
    names = {1: family_name, 2: style, 3: postscript + ";1", 4: family_name + " " + style,
             6: postscript, 16: family_name, 17: style}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    cff = font["CFF "].cff
    original = cff.fontNames[0]
    cff.fontNames[0] = postscript
    top = cff.topDictIndex[0]
    top.FullName, top.FamilyName = names[4], family_name
    for dictionary in top.FDArray:
        if hasattr(dictionary, "FontName"):
            dictionary.FontName = dictionary.FontName.replace(original, postscript)


def build_face(original, family, style, part, points):
    font = TTFont(original, recalcTimestamp=False)
    weight = WEIGHTS[style]
    assert font["OS/2"].usWeightClass == weight
    mapped = points.intersection(font.getBestCmap())
    options = subset.Options()
    options.name_IDs, options.name_languages = ["*"], ["*"]
    options.layout_languages = ["ZHS ", "dflt"]
    options.layout_features = ["kern", "liga", "ccmp", "locl", "mark", "mkmk", "rlig"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=mapped)
    subsetter.subset(font)
    rename(font, family, style, part)
    font.flavor = "woff2"
    filename = f"han-{family.lower()}-{weight}{part}.woff2"
    font.save(DEST / filename)
    assert set(TTFont(DEST / filename).getBestCmap()) == mapped
    return filename, mapped


def unicode_ranges(points, companion):
    # Unmapped code points can share the same range. Break before each glyph in the other subset.
    ranges = []
    start = end = None
    for point in sorted(points | companion):
        if point in points:
            if start is None:
                start = point
            end = point
        elif start is not None:
            ranges.append((start, end))
            start = None
    if start is not None:
        ranges.append((start, end))
    return ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in ranges)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("originals", type=Path)
    source = args.parse_args().originals
    parts = repertoire()
    coverage = {part: set() for part in parts}
    faces = []
    DEST.mkdir(exist_ok=True)
    for family in FAMILIES:
        for style, weight in WEIGHTS.items():
            region = "SC" if family == "Mono" else "CN"
            original = source / f"SourceHan{family}{region}-{style}.otf"
            for part, points in parts.items():
                filename, mapped = build_face(original, family, style, part, points)
                coverage[part].update(mapped)
                faces.append((family, weight, part, filename))
    ranges = {part: unicode_ranges(points, coverage["" if part else "-common"]) for part, points in coverage.items()}
    css = ["/* Simplified Chinese subsets of Adobe Source Han. License and notices: /fonts/OFL.txt */\n"]
    for family, weight, part, filename in faces:
        css.append(f'''@font-face {{
  font-family: "Fandom Han {family}";
  src: url("/fonts/{filename}") format("woff2");
  font-style: normal;
  font-weight: {weight};
  font-display: swap;
  unicode-range: {ranges[part]};
}}
''')
    (DEST / "han.css").write_text("\n".join(css), encoding="utf-8")


if __name__ == "__main__":
    main()
