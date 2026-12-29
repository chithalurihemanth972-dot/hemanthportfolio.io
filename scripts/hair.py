"""Strand hair for the hero: a short, messy crop, grown as loose strips over one of MakeHuman's CC0 hair shapes."""
import cv2, numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def normals(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def grow(v, uv, f, alpha, ear, count=2300, seed=11, line=0):
    """v, uv, f, alpha: the smooth hair underneath. ear: height of the ears. Up and across on top, short and flat at the sides, the front ends breaking over the hairline."""
    rn = np.random.default_rng(seed); tris = np.array([[q[0] for q in t[1:]] for t in f]); mid = v[tris].mean(1); n = normals(v, tris); lo, hi, zf = v[:, 1].min(), v[:, 1].max(), v[:, 2].max()
    c = np.array([0, hi - .85, np.median(v[:, 2])]); n *= np.sign(((mid - c) * n[tris].mean(1)).sum(1).mean()); h, w = alpha.shape
    area = np.linalg.norm(np.cross(v[tris[:, 1]] - v[tris[:, 0]], v[tris[:, 2]] - v[tris[:, 0]]), axis=1); outer = (n[tris].mean(1) * (mid - c)).sum(1) > .2; mu = uv[np.array([[q[1] for q in t[1:]] for t in f])].mean(1)
    solid = alpha[np.clip(((1 - mu[:, 1]) * h).astype(int), 0, h - 1), np.clip((mu[:, 0] * w).astype(int), 0, w - 1)] > .7; up = lambda y: step(hi - .95, hi - .4, y)
    fr = solid & outer & (abs(mid[:, 0]) < .62) & (mid[:, 2] > zf - .45); xs = np.linspace(-.6, .6, 9); low = np.array([np.percentile(mid[fr & (abs(mid[:, 0] - x) < .12), 1], 6) if (fr & (abs(mid[:, 0] - x) < .12)).sum() > 3 else np.nan for x in xs]); ok = ~np.isnan(low); brow = lambda x: np.interp(x, xs[ok], low[ok]) - line
    p = area * outer * solid * (.55 + 1.1 * up(mid[:, 1])) * (1 + 1.6 * step(zf - .7, zf - .1, mid[:, 2])); roots = rn.choice(len(tris), count, p=p / p.sum()); roots = roots[np.argsort(up(mid[roots, 1]) + rn.normal(0, .1, count))]
    pick = rn.choice(len(tris), 40000, p=area * outer / (area * outer).sum()); bc = rn.dirichlet([1, 1, 1], 40000)[:, :, None]; hull = (v[tris[pick]] * bc).sum(1); bn = (n[tris[pick]] * bc).sum(1); bn /= np.linalg.norm(bn, axis=1, keepdims=True); tree = cKDTree(hull)
    clump = rn.normal(0, 1, (90, 3)); ct = cKDTree(mid[rn.choice(len(tris), 90, p=p / p.sum())]); vs, ts, ns, fs = [], [], [], []; K = 6
    for q0 in roots:
        b = rn.dirichlet([1, 1, 1]); q = b @ v[tris[q0]]; m = b @ n[tris[q0]]; m /= np.linalg.norm(m); k = up(q[1]); front = step(zf - .7, zf - .1, q[2]); fall = front * k > .5 and rn.random() < .45
        top = np.array([.55, .35, -.45]) if not fall else np.array([.45, -.15, .5]); side = np.array([0, -.8, -.75]); go = top * k + side * (1 - k) + clump[ct.query(q)[1]] * (.08 + .3 * k) + rn.normal(0, .08 + .1 * k, 3); go -= m * (go @ m); go /= np.linalg.norm(go) + 1e-6
        long = (.17 + .36 * k + .1 * front * k) * rn.uniform(.7, 1.2); lift = (.06 + .6 * k + .3 * front * k) * rn.uniform(.6, 1.25); wide = rn.uniform(.024, .044) * (1 + .3 * k); edge = rn.normal(0, .05); wild = rn.random() < .03 * k; path = [q - m * .03]; d = go + m * lift * (1.6 if wild else 1); d /= np.linalg.norm(d)
        for i in range(K - 1):
            d = d - m * lift * (.12 if wild else .36) + np.array([0, -.06, 0]) + go * .1; d /= np.linalg.norm(d); e = path[-1] + d * long / (K - 1); _, j = tree.query(e); gap = (e - hull[j]) @ bn[j]; need = .015 + .03 * k * (i + 1) / K
            if gap < need: e = e + bn[j] * (need - gap)
            if k < .5 and e[1] < ear + rn.uniform(-.05, .05) and e[2] > 0: break
            if e[2] > zf - .5 and abs(e[0]) < .62: e[1] = max(e[1], brow(e[0]) + edge - .05)
            path.append(e)
        if len(path) < 3: continue
        path = np.array(path); path[1:-1] = (path[:-2] + path[1:-1] * 2 + path[2:]) / 4; tang = np.gradient(path, axis=0); o = path - c; o /= np.linalg.norm(o, axis=1, keepdims=True); across = np.cross(tang, o + rn.normal(0, .25, 3)); across /= np.linalg.norm(across, axis=1, keepdims=True) + 1e-9; s = len(vs); col = rn.integers(8); t = np.linspace(0, 1, len(path))
        for i in range(len(path)):
            g = wide * (1 - .4 * t[i] ** 2)
            for e, u in ((-1, .06), (1, .94)): vs.append(path[i] + across[i] * g * e); ts.append([(col + u) / 8, 1 - (.02 + .96 * t[i])]); nn = o[i] * .7 + m * .3 + across[i] * e * .5; ns.append(nn / np.linalg.norm(nn))
        for i in range(len(path) - 1): a = s + i * 2; fs += [(None, (a, a), (a + 1, a + 1), (a + 3, a + 3)), (None, (a, a), (a + 3, a + 3), (a + 2, a + 2))]
    vs = np.array(vs); t0 = vs[[fs[0][1][0], fs[0][2][0], fs[0][3][0]]]
    if np.cross(t0[1] - t0[0], t0[2] - t0[0]) @ ns[0] < 0: fs = [(None, x, z, y) for _, x, y, z in fs]
    return vs, np.array(ts), fs, np.array(ns)

def strands(colour, w=768, h=256):
    """Eight painted locks side by side, root at the top, thinning to loose tips."""
    rn = np.random.default_rng(3); big = 3; al = np.zeros((h * big, w * big), 'uint8'); lum = np.full((h * big, w * big), 60, 'uint8'); cw = w * big / 8
    for c in range(8):
        for i in range(46):
            x0 = rn.uniform(.1, .9); x1 = .5 + (x0 - .5) * rn.uniform(.3, .85) + rn.normal(0, .05); bow = rn.normal(0, .07); end = rn.uniform(.62, 1); t = np.linspace(0, end, 26); x = (c + np.clip(x0 + (x1 - x0) * t ** 1.4 + bow * np.sin(t * np.pi), .04, .96)) * cw; y = t * h * big; tone = int(rn.uniform(5, 100) + (rn.random() < .22) * 130)
            for a in range(25): z = max(1, int(round(8.5 * (1 - .75 * a / 25)))); p, q = (int(x[a]), int(y[a])), (int(x[a + 1]), int(y[a + 1])); cv2.line(al, p, q, 255, z, cv2.LINE_AA); cv2.line(lum, p, q, tone, z, cv2.LINE_AA)
    f = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA) / 255.; a, l = f(al), f(lum); y = np.linspace(0, 1, h)[:, None]; out = np.ones((h, w, 4)); out[..., :3] = np.array(colour) * (.25 + 3.4 * l * (.55 + .6 * y))[..., None]; out[..., 3] = np.clip(a * 1.25, 0, 1); return out
