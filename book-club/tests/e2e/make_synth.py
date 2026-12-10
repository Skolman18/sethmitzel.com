"""Synthetic 'photographed page' images with known text, for OCR checks: sideways, angled (perspective),
dim/low-contrast with a shadow, and a two-page spread. Original text written for the test (no book text)."""
import os, pathlib
HERE = pathlib.Path(__file__).resolve().parent
REPO = str(HERE.parents[2])
DEPS_DIR = os.environ.get('BC_DEPS', '/tmp/bcdeps/node_modules')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
os.chdir(HERE)

import json, os, textwrap, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
PARAS = [
 "Every spring the river rose over the low fields, and the farmers moved their cattle to the ridge before the water came. They had learned to read the color of the sky and the smell of the wind.",
 "The town council argued for three weeks about a new levee. Some said it would protect the houses near the bridge; others said it would only send the flood to the next county downstream.",
 "In the end they built a smaller wall and a pump station, and they planted willows along the bank. The willows grew quickly, and their roots held the soil better than anyone expected.",
 "Years later the children who had watched the planting walked their own children along the path and pointed to the trees that had grown taller than the church steeple.",
]
def page(num, paras, w=1100, h=1500):
    im = Image.new('RGB', (w, h), (246, 242, 232)); d = ImageDraw.Draw(im); f = ImageFont.truetype(F, 30)
    y = 110
    for p in paras:
        for line in textwrap.wrap(p, 52): d.text((90, y), line, font=f, fill=(25, 22, 20)); y += 44
        y += 26
    d.text((w // 2 - 20, h - 90), str(num), font=f, fill=(25, 22, 20))
    return np.array(im)[:, :, ::-1]
def on_table(img, quad_frac, W=1800, H=2300, bg=(60, 48, 40)):
    h, w = img.shape[:2]
    canvas = np.full((H, W, 3), bg, np.uint8)
    dst = np.float32([[x * W, y * H] for x, y in quad_frac])
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), dst)
    warped = cv2.warpPerspective(img, M, (W, H), borderValue=bg)
    mask = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, (W, H))
    canvas[mask > 0] = warped[mask > 0]
    return canvas
os.makedirs('synth', exist_ok=True); os.makedirs('shots', exist_ok=True)
truth = {}
# 0. a plain page used by run.py (original test text, not from any book)
P32 = ["When a country's birth rate stays below the replacement rate for decades, each new generation is smaller than the one before it.",
       "Fewer workers then support each retiree, and towns that once built new schools begin to close them."]
cv2.imwrite('page32.jpg', on_table(page(32, P32), [[.1, .06], [.9, .05], [.91, .94], [.09, .95]]), [cv2.IMWRITE_JPEG_QUALITY, 90])
# 1. straight, but photographed sideways (needs a 90° rotation)
p1 = page(41, PARAS[:3]); img = on_table(p1, [[.12, .08], [.88, .08], [.88, .92], [.12, .92]])
cv2.imwrite('synth/sideways.jpg', cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE), [cv2.IMWRITE_JPEG_QUALITY, 88]); truth['sideways'] = ' '.join(PARAS[:3])
# 2. taken at an angle (perspective)
quad = [[.20, .10], [.86, .05], [.94, .93], [.08, .86]]
cv2.imwrite('synth/angled.jpg', on_table(page(42, PARAS[1:4]), quad), [cv2.IMWRITE_JPEG_QUALITY, 88]); truth['angled'] = ' '.join(PARAS[1:4]); truth['angled_quad'] = quad
# 3. dim, low contrast, with a shadow across it
p3 = page(43, PARAS[:2]).astype(np.float32); p3 = 120 + (p3 - 128) * 0.45
grad = np.linspace(0.55, 1.0, p3.shape[1])[None, :, None]; p3 = np.clip(p3 * grad, 0, 255).astype(np.uint8)
cv2.imwrite('synth/dim.jpg', on_table(p3, [[.1, .06], [.9, .06], [.9, .94], [.1, .94]], bg=(30, 26, 22)), [cv2.IMWRITE_JPEG_QUALITY, 85]); truth['dim'] = ' '.join(PARAS[:2])
# 4. a two-page spread with a dark gutter
L, R = page(44, PARAS[:2], 900, 1300), page(45, PARAS[2:4], 900, 1300)
gut = np.full((1300, 40, 3), 70, np.uint8); spread = np.concatenate([L, gut, R], 1)
cv2.imwrite('synth/spread.jpg', spread, [cv2.IMWRITE_JPEG_QUALITY, 88]); truth['spread_left'] = ' '.join(PARAS[:2]); truth['spread_right'] = ' '.join(PARAS[2:4])
json.dump(truth, open('synth/truth.json', 'w'), indent=1)
print('made', list(truth))
