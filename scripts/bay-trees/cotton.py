"""Cottonwood bark, a leaf spray and the ground under the wild trees. Everything is made from numbers; no photos are read.
Usage: python cotton.py <folder of the game's textures>"""
import numpy as np, cv2, sys, os
from PIL import Image
OUT = sys.argv[1]; rng = np.random.default_rng(29); N = 1024
col = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
F = np.fft.fftfreq(N) * N; FX, FY = np.meshgrid(F, F)
def field(amp):  # tiling noise with this spectrum
    z = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N)) + 1j * rng.standard_normal((N, N))) * amp); return z / np.sqrt((abs(z) ** 2).mean())
def soft(b, lo, hi, ax=1.0):
    r = np.hypot(FX * ax, FY / ax); z = field(np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** b, 0)).real; return z / z.std()
def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l, dy / l, 1 / l], 2) * .5 + .5
def save(n, a, q=84, size=N):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, n + '.webp'), quality=q, method=6)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# --- bark, 1.6 m square. Long straps that lean, split and join again: a wave with about 14 crests across, whose defects are the forks.
# The straps nearly touch, one edge lifted over the next, with thin dark furrows between them and short cracks across
z = field(np.exp(-((FX - 14) / 4.6) ** 2 - (FY / 4.6) ** 2)); amp = abs(z) / abs(z).mean()
ph = np.angle(z) + .34 * soft(1.0, 8, 110, .8)
wave = .5 + .5 * np.cos(ph); strap = ss(.015, .30, wave) * ss(.0, .34, amp)
lift = .5 + .5 * np.sin(ph) * ss(.1, .6, wave)                       # one side stands higher
def lines(fx, fy, sx, sy, w, jag):                                   # thin crooked lines from the zero crossings of a wave
    q = field(np.exp(-((FX - fx) / sx) ** 2 - ((abs(FY) - fy) / sy) ** 2)); d = np.abs(np.sin((np.angle(q) + jag * soft(.8, 14, 200)) / 2)); return (1 - ss(w * .3, w, d)) * ss(.35, .9, abs(q) / abs(q).mean())
split = lines(30, 0, 9, 8, .24, .3); cross = lines(5, 17, 6, 7, .20, .25)
grain = soft(.8, 22, 420, 2.4 ** -1); chip = soft(1.1, 10, 220, .9); big = soft(1.6, 1, 14)
h = strap * (.66 + .30 * lift + .06 * chip) * (1 - .42 * split) * (1 - .5 * cross) + .035 * grain * (.4 + .6 * strap)
h = np.clip(h, 0, 1.2); h = (h - h.min()) / (h.max() - h.min())
ao = ss(.03, .50, cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.3)); lip = np.clip(strap * (1 - strap) * 4, 0, 1)
c = col('#2b2622') * (1 - ao[..., None]) + col('#7d7368') * ao[..., None]
c = c + (grain * .026 + chip * .03 + big * .024 + (lift - .5) * .10 * strap + lip * .03)[..., None] * np.array([1, .96, .90])
c *= (1 - .55 * np.maximum(split, cross) * strap)[..., None]
save('cotbark_c', c, 82); save('cotbark_n', normal(cv2.GaussianBlur(h, (0, 0), 1.0), 8), 86); save('cotbark_h', np.repeat(cv2.GaussianBlur(h, (0, 0), 3)[..., None], 3, 2), 80, 512)

# --- one hanging spray of cottonwood: thin forked twigs, heart shaped leaves on long stalks, most of them seen a little edge on
S = 768; K = 2; A = np.zeros((S * K, S * K, 4), np.float32)
def put(pts, c): cv2.fillPoly(A, [np.int32(np.array(pts) * K * 8)], [*np.clip(c, 0, 1).tolist(), 1.], cv2.LINE_AA, 3)
def line(a, b, w, c): cv2.line(A, tuple(np.int32(np.array(a) * K * 8)), tuple(np.int32(np.array(b) * K * 8)), [*c.tolist(), 1.], max(1, int(w * K)), cv2.LINE_AA, 3)
GREEN = ['#6b8050', '#778c58', '#5f7446', '#859a66', '#718658', '#90a272', '#54693e']; LIGHT = ['#a6b276', '#b3bb7c', '#99a868']; GOLD = ['#c9a63c', '#d3b24a', '#b99a40']
def leaf(x, y, a, L, sq, c):
    # outline of a cottonwood leaf: wide flat base, long point
    o = np.array([(0, 0), (.02, .30), (.12, .47), (.27, .50), (.45, .40), (.63, .26), (.82, .11), (1, 0)]); o = np.concatenate([o, (o * [1, -1])[::-1]]) * [L, L * sq]
    r = np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]); t = o @ r + [x, y]; n = len(o) // 2
    put(t[:n], c * 1.07); put(t[n:], c * .9); tip = np.array([L, 0]) @ r + [x, y]; line((x, y), tip, .8, np.clip(c * 1.3, 0, 1))
leaves = []
def twig(x, y, a, L, w, lv):
    n = int(L / 15) + 1
    for i in range(n):
        x1, y1 = x + np.cos(a) * 15, y + np.sin(a) * 15; line((x, y), (x1, y1), max(.8, w * (1 - i / n * .6)), col('#5c5145')); x, y = x1, y1; a += rng.normal(0, .13)
        for s in (-1, 1):
            if rng.random() < .97 and i > (1 if lv else 0):
                b = a + s * rng.uniform(.55, 1.5); st = rng.uniform(8, 20); leaves.append((x, y, x + np.cos(b) * st, y + np.sin(b) * st, b + rng.normal(0, .45)))
        if lv and i > 0 and rng.random() < .60: twig(x, y, a + rng.choice([-1, 1]) * rng.uniform(.5, 1.05), L * rng.uniform(.4, .62), w * .6, lv - 1)
for k in range(8): twig(S / 2, S / 2, k * .785 + rng.normal(0, .16), S * rng.uniform(.27, .36), 3.0, 1)
order = rng.permutation(len(leaves))
for j, i in enumerate(order):
    x, y, u, v, b = leaves[i]
    if not (22 < u < S - 22 and 22 < v < S - 22): continue
    q = rng.random(); c = col((GOLD if q < .025 else LIGHT if q < .19 else GREEN)[rng.integers(3 if q < .19 else 7)]); d = j / len(order)
    line((x, y), (u, v), .8, col('#8a9350')); L = min(rng.uniform(24, 36), .9 * min(u, v, S - u, S - v)); leaf(u, v, b, L, rng.choice([1, .8, .55, .3], p=[.4, .3, .2, .1]), c * (.60 + .5 * d) + rng.normal(0, .012, 3))
A = np.clip(cv2.resize(A, (S, S), interpolation=cv2.INTER_AREA), 0, 1); al = A[..., 3]; rgb = A[..., :3] / np.maximum(al, 1e-3)[..., None]
known = al > .05
for _ in range(40):  # let the colors run out past the edges so no dark rim shows
    w = cv2.blur(known.astype(np.float32), (5, 5)); b = cv2.blur(np.where(known[..., None], rgb, 0).astype(np.float32), (5, 5)) / np.maximum(w, 1e-4)[..., None]; f = (~known) & (w > 0); rgb[f] = b[f]; known |= f
old = np.asarray(Image.open(os.path.join(OUT, 'leaf_c.webp')).convert('RGBA')).copy(); old[:S, S:] = (np.dstack([rgb, al]) * 255).clip(0, 255).astype(np.uint8)
Image.fromarray(old).save(os.path.join(OUT, 'leaf2_c.webp'), quality=82, method=6)
print('leaf cover', (al > .38).mean().round(3), 'leaves', len(leaves))

# --- the floor under the wild ones, 3 m square: pale packed dirt, fallen leaves, bits of twig. Alpha is how far the dirt reaches between the grass
d = soft(1.4, 2, 300); f = soft(.5, 60, 480); g = np.zeros((N, N, 3), np.float32); g[:] = col('#8f8371'); g += (d * .035 + f * .035)[..., None] * np.array([1, .95, .85]); H = (d * .1 + f * .12).astype(np.float32)
def wrap(x, y, r): return [(x + a, y + b) for a in (0, -N, N) for b in (0, -N, N) if -r < x + a < N + r and -r < y + b < N + r]
for _ in range(900):
    x, y = rng.uniform(0, N, 2); r = rng.uniform(1.2, 5); c = (col('#a59a88') * rng.uniform(.6, 1.1)).tolist()
    for p in wrap(x, y, 8): cv2.circle(g, (int(p[0]), int(p[1])), int(r), c, -1, cv2.LINE_AA); cv2.circle(H, (int(p[0]), int(p[1])), int(r), .5, -1, cv2.LINE_AA)
for _ in range(420):
    x, y = rng.uniform(0, N, 2); a = rng.uniform(0, 6.28); L = rng.uniform(14, 90); w = rng.integers(1, 5); c = (col(['#5d5042', '#74675a', '#8c8072', '#4a3f34'][rng.integers(4)])).tolist()
    for p in wrap(x, y, 95):
        q = (int(p[0] + np.cos(a) * L), int(p[1] + np.sin(a) * L)); p = (int(p[0]), int(p[1])); cv2.line(g, (p[0] + 2, p[1] + 3), (q[0] + 2, q[1] + 3), (.22, .18, .14), int(w) + 1, cv2.LINE_AA); cv2.line(g, p, q, c, int(w), cv2.LINE_AA); cv2.line(H, p, q, .9, int(w), cv2.LINE_AA)
DRY = ['#9d8160', '#ad9068', '#86705a', '#b69c74', '#776654', '#a3927a', '#bfa35c', '#8a8a58']; o = np.array([(0, 0), (.02, .30), (.12, .47), (.27, .50), (.45, .40), (.63, .26), (.82, .11), (1, 0)]); o = np.concatenate([o, (o * [1, -1])[::-1]])
for _ in range(760):
    x, y = rng.uniform(0, N, 2); a = rng.uniform(0, 6.28); L = rng.uniform(17, 34); sq = rng.uniform(.55, 1); r = np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]); t = (o * [L, L * sq]) @ r; c = col(DRY[rng.integers(8)]) * rng.uniform(.62, 1.02)
    for p in wrap(x, y, 40):
        cv2.fillPoly(g, [np.int32((t + p + [2, 3]) * 8)], (.24, .19, .14), cv2.LINE_AA, 3); cv2.fillPoly(g, [np.int32((t + p) * 8)], c.tolist(), cv2.LINE_AA, 3); cv2.fillPoly(H, [np.int32((t + p) * 8)], float(rng.uniform(.6, 1.1)), cv2.LINE_AA, 3)
        e = np.array([L, 0]) @ r + p; cv2.line(g, tuple(np.int32(np.array(p) * 8)), tuple(np.int32(e * 8)), (c * 1.18).clip(0, 1).tolist(), 1, cv2.LINE_AA, 3)
save('cotfloor_c', g, 78); save('cotfloor_n', normal(H, 1.6), 76, 512)
