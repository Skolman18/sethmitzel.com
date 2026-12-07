"""One-off: split the base64 headshot cutouts out of coaching-photos-local.json and coaching-photos-local2.json
into one small webp per coach, so a card downloads only the one face it shows.

  photos/<slug>.webp     longest side SIZE px, webp with transparency kept (~10-25 KB each)
  photos/manifest.json   {"files": {coach name: "photos/<slug>.webp"}, "extra": [non-NFL coaches with a cutout]}

The slug comes from the same key the JSON files use (the coach's name): lowercase, anything that isn't a letter or
digit becomes "-". Two names that would land on the same slug get "-2", "-3"... in sorted-name order, so the mapping
is deterministic and collision-free (the script stops if that ever changes an existing file's name).

  python scripts/coaching-staffs/split_local_photos.py [--size 200] [--quality 82]
"""
import base64
import io
import json
import pathlib
import re
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCES = ['coaching-photos-local.json', 'coaching-photos-local2.json']
OUT = ROOT / 'photos'
SIZE = 200
QUALITY = 82


def arg(name, default):
    return type(default)(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else default


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def main():
    size, quality = arg('--size', SIZE), arg('--quality', QUALITY)
    photos = {}
    for f in SOURCES:
        p = ROOT / f
        if not p.exists():
            sys.exit(f'{f} is missing; nothing to split')
        for name, uri in json.loads(p.read_text())['photos'].items():
            if name in photos:
                sys.exit(f'{name} is in both source files')
            photos[name] = uri
    meta = json.loads((ROOT / 'coaching-photos.json').read_text())
    extra = sorted(n for n in meta.get('extra', []) if n in photos)

    OUT.mkdir(exist_ok=True)
    files, used, total = {}, {}, 0
    for name in sorted(photos):
        s = slug(name) or 'coach'
        n = used.get(s, 0) + 1
        used[s] = n
        s = s if n == 1 else f'{s}-{n}'
        head, b64 = photos[name].split(',', 1)
        if 'base64' not in head:
            sys.exit(f'{name}: not a base64 data URI')
        im = Image.open(io.BytesIO(base64.b64decode(b64)))
        im = im.convert('RGBA')
        im.thumbnail((size, size), Image.LANCZOS)
        path = OUT / f'{s}.webp'
        im.save(path, 'WEBP', quality=quality, method=6)
        files[name] = f'photos/{s}.webp'
        total += path.stat().st_size
    manifest = {'note': 'Local headshot cutouts, one webp per coach. Made by scripts/coaching-staffs/split_local_photos.py.',
                'size': size, 'files': files, 'extra': extra}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=0, ensure_ascii=False, sort_keys=True) + '\n')
    print(f'{len(files)} cutouts -> photos/ ({total / 1024:.0f} KB total, {total / 1024 / max(1, len(files)):.1f} KB average); '
          f'{len(extra)} non-NFL; slugs with a suffix: {[k for k, v in used.items() if v > 1]}')


if __name__ == '__main__':
    main()
