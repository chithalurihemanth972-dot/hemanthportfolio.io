"""Builds the site's people from MakeHuman's CC0 body, clothes, hair and skins.
   python -I scripts/bake-people.py <assets folder> <raw output folder> [names]
   then: node scripts/pack-people.mjs <raw output folder>
Assets folder: src/ (base.obj, t/*.target, rigs/) and x/ (the unpacked CC0 asset packs)."""
import json, os, sys, glob
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = sys.argv[1], sys.argv[2]
SYS = f'{SRC}/x/makehuman_system_assets/'
os.makedirs(OUT, exist_ok=True)

def obj(path):
    v, vt, f = [], [], []
    group = None
    for l in open(path, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] in 'go': group = p[1] if len(p) > 1 else None
        elif p[0] == 'f':
            c = [tuple(int(x) - 1 for x in q.split('/')[:2]) for q in p[1:]]
            for i in range(1, len(c) - 1): f.append((group, c[0], c[i], c[i + 1]))
    return np.array(v), np.array(vt), f

BASE_V, BASE_T, BASE_F = obj(f'{SRC}/src/base.obj')
BASE_F = [t for t in BASE_F if t[0] == 'body']
RIG = json.load(open(f'{SRC}/src/rigs/default.mhskel'))
WEI = json.load(open(f'{SRC}/src/rigs/w.mhw'))['weights']
MHB = list(RIG['bones'])
BW = np.zeros((len(BASE_V), len(MHB)))
for b, l in WEI.items():
    for i, w in l: BW[i, MHB.index(b)] = w
BW /= np.maximum(BW.sum(1, keepdims=True), 1e-9)

def target(v, name, k):
    if abs(k) < 1e-4: return
    f = f'{SRC}/src/t/{name}.target'
    d = np.array([[float(x) for x in l.split()[:4]] for l in open(f) if l.strip() and l[0] != '#'])
    if len(d): v[d[:, 0].astype(int)] += d[:, 1:4] * k

def clothes(folder, body):
    m = glob.glob(f'{folder}/*.mhclo')[0]
    idx, wt, off, scale, hide = [], [], [], np.ones(3), set()
    mode = None
    for l in open(m, encoding='utf8', errors='ignore'):
        p = l.split()
        if not p or p[0][0] == '#': continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            a = 'xyz'.index(p[0][0]); scale[a] = abs(body[int(p[1])][a] - body[int(p[2])][a]) / float(p[3])
        elif p[0] == 'obj_file': o = p[1]
        elif p[0] == 'verts': mode = 'v'
        elif p[0] == 'delete_verts': mode = 'd'
        elif mode == 'v' and p[0].lstrip('-').isdigit():
            if len(p) == 1: idx.append([int(p[0])] * 3); wt.append([1, 0, 0]); off.append([0, 0, 0])
            else: idx.append([int(x) for x in p[:3]]); wt.append([float(x) for x in p[3:6]]); off.append([float(x) for x in p[6:9]] if len(p) > 8 else [0, 0, 0])
        elif mode == 'd':
            q = l.replace(' - ', '-').split()
            for r in q:
                if '-' in r: a, b = r.split('-'); hide.update(range(int(a), int(b) + 1))
                elif r.isdigit(): hide.add(int(r))
        elif p[0] == 'weights': mode = None
    idx, wt, off = np.array(idx), np.array(wt), np.array(off)
    v = (body[idx] * wt[:, :, None]).sum(1) + off * scale
    w = np.clip((BW[idx] * wt[:, :, None]).sum(1), 0, None); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    _, vt, f = obj(os.path.join(folder, o))
    return v, vt, f, w, hide

BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'thighL', 'shinL', 'footL', 'armL', 'foreL', 'handL', 'thighR', 'shinR', 'footR', 'armR', 'foreR', 'handR']
PARENT = [None, 'hips', 'spine', 'chest', 'neck', 'head', 'hips', 'thighL', 'shinL', 'chest', 'armL', 'foreL', 'hips', 'thighR', 'shinR', 'chest', 'armR', 'foreR']
def simple(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b[:-2] if s else b
    if n.startswith(('root', 'pelvis', 'spine05')): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n.startswith(('spine', 'breast', 'clavicle', 'shoulder')): return 'chest'
    if n.startswith('neck'): return 'neck'
    if n in ('jaw', 'special04', 'oris01', 'oris02', 'oris06', 'oris07') or n.startswith('tongue'): return 'jaw' if n != 'oris06' or s else 'head'
    if n.startswith('upperarm'): return 'arm' + s
    if n.startswith('lowerarm'): return 'fore' + s
    if n.startswith(('wrist', 'metacarpal', 'finger')): return 'hand' + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith('lowerleg'): return 'shin' + s
    if n.startswith(('foot', 'toe')): return 'foot' + s
    return 'head'
MERGE = np.zeros((len(MHB), len(BONES)))
for i, b in enumerate(MHB): MERGE[i, BONES.index(simple(b))] = 1

unit = lambda a: a / np.linalg.norm(a)
def turn(a, b): # smallest rotation taking a to b
    a, b = unit(a), unit(b); c = np.cross(a, b); d = a @ b
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
def spin(axis, t):
    x, y, z = unit(axis); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

def repose(body, curl):
    """Arms down, legs straight, fingers bent. Returns bone matrices for the detailed rig and the new joints."""
    J = lambda n: body[RIG['joints'][n]].mean(0)
    head = {b: J(RIG['bones'][b]['head']) for b in MHB}
    R = {}
    for s, k in (('L', 1), ('R', -1)):
        h = lambda n: head[f'{n}.{s}']
        A = turn(h('lowerarm01') - h('upperarm01'), [k * .078, -.25, -.012]); F = turn(h('wrist') - h('lowerarm01'), [k * .046, -.205, .034])
        R[f'upperarm01.{s}'], R[f'lowerarm01.{s}'] = A, F
        T = turn(h('lowerleg01') - h('upperleg01'), [k * .012, -.41, .005]); S = turn(h('foot') - h('lowerleg01'), [k * .008, -.41, -.02])
        R[f'upperleg01.{s}'], R[f'lowerleg01.{s}'], R[f'foot.{s}'] = T, S, np.eye(3)
        row = h('finger5-1') - h('finger2-1'); bend = curl[0 if s == 'L' else 1]
        for f in range(1, 6):
            acc = F
            for n in range(1, 4):
                b = f'finger{f}-{n}.{s}'; d = J(RIG['bones'][b]['tail']) - head[b]
                palm = np.cross(d, row); palm *= np.sign(-palm[1]) # palms face down in the source pose
                a = np.radians(bend[n - 1] * (0.35 if f == 1 else 1 + .06 * (f - 3))); acc = acc @ spin(np.cross(d, palm), a); R[b] = acc
    G, P = {}, {}
    def go(b):
        if b in G: return
        p = RIG['bones'][b]['parent']
        if p is None: G[b], P[b] = np.eye(3), head[b]
        else: go(p); P[b] = P[p] + G[p] @ (head[b] - head[p]); G[b] = R.get(b, G[p])
    for b in MHB: go(b)
    M = np.array([np.c_[G[b], P[b] - G[b] @ head[b]] for b in MHB])
    return M, P, G, head

def skin(v, w, M): return np.einsum('vb,bij,vj->vi', w, M, np.c_[v, np.ones(len(v))])

def smooth(v, tris):
    n = np.zeros_like(v); a, b, c = v[tris[:, 0]], v[tris[:, 1]], v[tris[:, 2]]; f = np.cross(b - a, c - a)
    for i in range(3): np.add.at(n, tris[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

# ---- textures ----
rgb = lambda p, s=None: np.asarray((lambda i: i.resize(s, Image.LANCZOS) if s else i)(Image.open(p).convert('RGBA'))).astype(float) / 255
grey = lambda a: (a[..., :3] @ [.3, .59, .11])[..., None]
CELL = {'body': (0, 0, 1024, 1024), 'head': (1024, 0, 1024, 1024), 'cloth': (0, 1024, 1024, 1024), 'shoes': (1024, 1024, 512, 512), 'hair': (1536, 1024, 512, 512), 'eye': (1024, 1536, 256, 256), 'teeth': (1280, 1536, 256, 256), 'brow': (1536, 1536, 256, 256), 'pack': (1792, 1536, 256, 256), 'glass': (1024, 1792, 256, 256), 'lash': (1024, 1792, 256, 256), 'lock': (1280, 1792, 768, 256), 'face': (1024, 0, 1024, 1024)}
SIZE = 2048
OWN = {'body': (0, 0, 512, 1024), 'head': (512, 0, 512, 1024)} # his face takes the big square for itself
FACE = (.797, .402, .16) # where it is on MakeHuman's skin
def bleed(a, n=10): # fills transparent edges so mip levels do not pull in black
    im = a.copy(); m = im[..., 3:] > .5
    for r in (2, 4, 8, 16)[:max(1, n // 3)]:
        c = np.dstack([np.asarray(Image.fromarray((im[..., i] * m[..., 0] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))) for i in range(3)]) / 255.; k = np.asarray(Image.fromarray((m[..., 0] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))[..., None] / 255.
        im[..., :3] = np.where(m, im[..., :3], np.where(k > .02, c / np.maximum(k, .02), im[..., :3]))
        m = m | (k > .02)
    return im

SKINS = {}
def skin_tex(mix):
    out = 0
    for name, k in mix.items():
        f = [p for p in glob.glob(f'{SYS}skins/{name}/*.png')][0]; out = out + SKINS.setdefault(f, rgb(f, (2048, 2048))) * k
    return out
WOUND = None

def build(name, p):
    global WOUND
    rng = np.random.default_rng(p.get('seed', 1))
    v = BASE_V.copy(); sex = p['sex']
    for age, ka in p['age'].items():
        for race, kr in p['race'].items(): target(v, f'macrodetails__{race}-{sex}-{age}', ka * kr)
        for (mu, we), k in p['build'].items(): target(v, f'macrodetails__universal-{sex}-{age}-{mu}-{we}', ka * k)
        h = p.get('height', 0); target(v, f'macrodetails__height__{sex}-{age}-averagemuscle-averageweight-{"max" if h > 0 else "min"}height', abs(h) * ka)
    for t, k in p.get('face', {}).items(): target(v, t, k)
    fine = p.get('fine')
    M, P, G, head = repose(v, p['curl'])
    parts = []
    hidden = set()
    for folder, kind in p['wear']:
        cv, vt, f, w, hide = clothes(folder, v); hidden |= hide if kind in ('cloth', 'shoes') else set()
        if kind in ('hair', 'eye', 'brow', 'lash'): w = np.zeros_like(w); w[:, MHB.index('head')] = 1
        if kind == 'hair' and p.get('hairlift'): cv = cv + (cv - cv.mean(0)) * p['hairlift']
        if kind == 'hair' and fine: # strands over the smooth shape, which is drawn in a little to sit under them
            from hair import grow; al = rgb(glob.glob(f'{folder}/*_diffuse.png')[0])[..., 3]; ear = v[RIG['joints'][RIG['bones']['eye.L']['head']]].mean(0)[1] - .12; cv = cv - smooth(cv, np.array([[c[0] for c in t[1:]] for t in f])) * .02
            lv, lt, lf, ln = grow(cv, vt, f, al, ear, line=p.get('fringe', 0)); parts.append(('lock', lv, lt, lf, np.tile(w[:1], (len(lv), 1)), np.array([[c[0] for c in t[1:]] for t in lf])))
        tr = np.array([[c[0] for c in t[1:]] for t in f]); parts.append((kind, cv, vt, f, w, tr))
    # skin: hidden parts are dropped, or pulled in under clothes that have holes
    bv = v.copy(); tr = np.array([[c[0] for c in t[1:]] for t in BASE_F]); hid = np.zeros(len(v), bool); hid[[h for h in hidden if h < len(v)]] = True
    if p.get('holes'): bv -= smooth(v, tr) * hid[:, None] * .1; limb = (BW @ MERGE)[:, [BONES.index(b) for b in ('shinL', 'shinR', 'footL', 'footR', 'foreL', 'foreR', 'handL', 'handR', 'armL', 'armR')]].sum(1) > .9; keep = ~(hid & ~limb)[tr].all(1) if p.get('skinny') else np.ones(len(tr), bool)
    else: keep = ~hid[tr].all(1)
    faces = [t for t, k in zip(BASE_F, keep) if k]
    headish = BW @ MERGE; onhead = (headish[:, 4] + headish[:, 5] + headish[:, 3]) > .6
    hf = [t for t in faces if all(onhead[c[0]] for c in t[1:])]; bf = [t for t in faces if not all(onhead[c[0]] for c in t[1:])]
    uv = np.array([BASE_T[c[1]] for t in hf for c in t[1:]]); lo, hi = uv.min(0), uv.max(0); side = max(hi - lo) * 1.02; lo = (lo + hi) / 2 - side / 2
    if fine: # the face gets a square of the picture to itself; the back of the head shares the body's
        lo, side = np.array([.715, .322]), .34; into = lambda t: all((BASE_T[c[1]] > lo + .002).all() and (BASE_T[c[1]] < lo + side - .002).all() for c in t[1:]); bf += [t for t in hf if not into(t)]; every, hf = hf, [t for t in hf if into(t)]; sq = lambda t: all((abs(BASE_T[c[1]] - FACE[:2] - FACE[2] / 2) < FACE[2] / 2 - .001).all() for c in t[1:]); parts.append(('face', bv, (BASE_T - FACE[:2]) / FACE[2], [t for t in hf if sq(t)], BW, tr)); hf = [t for t in hf if not sq(t)]
    parts += [('head', bv, (BASE_T - lo) / side, hf, BW, tr), ('body', bv, BASE_T, bf, BW, tr)]

    # joints of the simple skeleton
    big = {'hips': 'root', 'spine': 'spine04', 'chest': 'spine02', 'neck': 'neck01', 'head': 'head', 'jaw': 'jaw', **{f'{a}{s}': f'{b}.{s}' for s in 'LR' for a, b in (('thigh', 'upperleg01'), ('shin', 'lowerleg01'), ('foot', 'foot'), ('arm', 'upperarm01'), ('fore', 'lowerarm01'), ('hand', 'wrist'))}}
    joint = {b: P[big[b]].copy() for b in BONES}
    joint['chest'] = (P['spine02'] + P['spine01']) / 2; joint['hips'][1] = (joint['thighL'][1] + joint['thighR'][1]) / 2 + .35
    posed = [(k, skin(cv, w, M), uvs, f, w, t) for k, cv, uvs, f, w, t in parts]
    floor = min(q[1][:, 1].min() for q in posed if q[0] in ('shoes', 'cloth', 'body')); mid = joint['hips'] * [0, 0, 1]
    place = lambda a: (a - [0, floor, 0] - mid) * .1
    eyes = [place(P[f'eye.{s}']) for s in 'LR']
    joint = {b: place(j) for b, j in joint.items()}
    if p.get('pack'): posed += backpack(posed, place)
    V, N, T, I, W, C, seen = [], [], [], [], [], [], {}
    ROUGH = {'head': .52, 'body': .55, 'cloth': .92, 'shoes': .6, 'hair': .5, 'eye': .12, 'teeth': .3, 'brow': .9, 'pack': .85, 'glass': .3, 'lock': .74, 'face': .56, 'lash': .8, **({'hair': .98} if fine else {})}; cells = {**CELL, **OWN} if fine else CELL; locks = None
    mouth = place(skin(v[RIG['joints']['jaw____tail']], BW[RIG['joints']['jaw____tail']], M)).mean(0)
    for n, (kind, pv, uvs, f, w, t) in enumerate(posed):
        pv = pv if kind == 'pack' else place(pv); no = ln if kind == 'lock' else smooth(pv, t); sw = w if kind == 'pack' else w @ MERGE
        cx, cy, cw, ch = cells[kind]
        if kind == 'lock': locks = [len(I), len(f) * 3]
        for tri in f:
            for c in tri[1:]:
                key = (n, *c); k = seen.get(key)
                if k is None:
                    k = seen[key] = len(V); q = pv[c[0]]; V.append(q); N.append(np.r_[no[c[0]], ROUGH[kind]]); u = uvs[c[1]]
                    if kind in ('cloth', 'body'): u = np.clip(u, .001, .999)
                    T.append([(cx + np.clip(u[0], 0, 1) * cw) / SIZE, (cy + (1 - np.clip(u[1], 0, 1)) * ch) / SIZE])
                    top = np.argsort(-sw[c[0]])[:4]; g = sw[c[0]][top]; W.append((top, g / g.sum()))
                    C.append(stain(kind, q, mouth, joint, p))
                I.append(k)
    V, N, T, C = map(np.array, (V, N, T, C)); I = np.array(I, np.uint32)
    print(name, len(V), 'points', len(I) // 3, 'faces', 'height', round(V[:, 1].max(), 3))
    with open(f'{OUT}/{name}.raw', 'wb') as o:
        for a, d in ((V, 'f4'), (N, 'f4'), (T, 'f4'), (C, 'f4'), (np.array([w[0] for w in W]), 'u4'), (np.array([w[1] for w in W]), 'f4'), (I, 'u4')): o.write(np.ascontiguousarray(a, dtype=d).tobytes())
    json.dump({'locks': locks, 'points': len(V), 'index': len(I), 'joints': [[b, PARENT[i], *map(lambda x: round(float(x), 4), joint[b])] for i, b in enumerate(BONES)], 'eyes': [[round(float(x), 4) for x in e] for e in eyes], 'mouth': [round(float(x), 4) for x in mouth]}, open(f'{OUT}/{name}.json', 'w'))
    paint(name, p, lo, side)

def stain(kind, q, mouth, joint, p):
    """blood, dirt, tear, shade for one point"""
    if not p.get('dead') and kind in ('hair', 'lash', 'brow', 'lock', 'eye', 'glass', 'face'): return [0, .06 if kind == 'face' else 0, 0, 1]
    if not p.get('dead'): # cuts: x and y from the mouth, size, how flat. Dirt on the face, more towards the boots.
        cut = sum(max(0, 1 - np.hypot(q[0] - mouth[0] - x, (q[1] - mouth[1] - y) * k) / r) for x, y, r, k in p.get('cuts', [])) * (q[2] > mouth[2] - .09) if kind in ('head', 'cloth') else 0
        return [min(1, cut * 2), p.get('dirt', .25) * (1.3 - min(1, q[1])) if kind != 'head' else .06 + .3 * max(0, min(1, (mouth[1] + .02 - q[1]) * 12)), 0, 1]
    d = np.linalg.norm((q - mouth) * [1, .75, 1]); front = max(0, min(1, q[2] * 8 + .4)); s = p['seed']
    drip = max(0, 1 - np.hypot(q[0] * 7, max(0, abs(q[1] - (mouth[1] - .16)) - .13) * 6)) * front
    blood = max(0, 1 - d / .11) * 1.0 + drip * .72
    for i in range(3): # a few bigger wounds
        a = s * 2.4 + i * 2.1; w = np.array([np.sin(a) * .19, .55 + ((i * .37 + s * .21) % .9), np.cos(a * 1.7) * .1]); blood += max(0, 1 - np.linalg.norm(q - w) / .15) * .7
    for h in ('handL', 'handR'): blood += max(0, 1 - np.linalg.norm(q - joint[h] + [0, .09, 0]) / .17) * .8
    if kind in ('eye', 'teeth'): blood = .35 if kind == 'teeth' else 0
    if kind in ('hair', 'brow'): blood *= .5
    dirt = .45 + .55 * max(0, 1 - q[1] / .7)
    tear = 0
    if kind == 'cloth':
        tear = .16 if p.get('skinny') is None else .02
        for j, r in (('foreL', .2), ('foreR', .24), ('handL', .2), ('shinR', .22), ('footL', .24), ('shinL', .14)): tear += max(0, 1 - np.linalg.norm(q - joint[j]) / r) * (.42 if (len(j) + s) % 2 else .2)
    return [min(1, blood), min(1, dirt), min(1, tear), 1]

def backpack(posed, place):
    """A soft pack on the back and two straps that follow the jacket."""
    cloth = np.concatenate([place(q[1]) for q in posed if q[0] == 'cloth'])
    cw = np.concatenate([q[4] @ MERGE for q in posed if q[0] == 'cloth']); torso = cloth[(cw[:, 9] + cw[:, 15] < .75)]
    out = []
    back = torso[(abs(torso[:, 0]) < .1) & (torso[:, 1] > 1.12) & (torso[:, 1] < 1.42)][:, 2].min()
    def rounded(size, at, e, uvbox, nu=26, nv=18):
        vs, ts, fs = [], [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                a, b = i / nu * 2 * np.pi - np.pi / 4, (j / nv - .5) * np.pi; f = lambda x: np.sign(x) * abs(x) ** e
                q = np.array([f(np.cos(b)) * f(np.cos(a)), f(np.sin(b)), f(np.cos(b)) * f(np.sin(a))]); q[2] *= 1 + .12 * (1 - q[1]) * (q[2] < 0)
                vs.append(np.array(at) + q * size); ts.append([uvbox[0] + (i / nu * 4 % 1.0001) * uvbox[2], uvbox[1] + j / nv * uvbox[3]])
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i; b = a + nu + 1; fs += [(None, (a, a), (b, b), (b + 1, b + 1)), (None, (a, a), (b + 1, b + 1), (a + 1, a + 1))]
        return np.array(vs), np.array(ts), fs
    def add(vs, ts, fs, bone='chest'):
        w = np.zeros((len(vs), len(BONES))); w[:, BONES.index(bone)] = 1; out.append(('pack', vs, ts, fs, w, np.array([[c[0] for c in t[1:]] for t in fs])))
    add(*rounded([.15, .215, .085], [0, 1.235, back - .07], .42, (0, .5, 1, .5)))
    add(*rounded([.115, .085, .04], [0, 1.15, back - .165], .42, (0, .5, 1, .3)))
    add(*rounded([.17, .052, .052], [0, 1.475, back - .06], .75, (0, .02, 1, .4))) # bedroll
    for s in (1, -1):
        rows, prev = [], None
        for i in range(34):
            a = np.radians(-28 + i / 33 * 236); c = np.array([0, 1.30, -.01]); d = np.array([0, np.sin(a), np.cos(a)]); x = s * (.105 + .02 * np.cos(a * 1.0)); r = [0]
            n = np.array([torso[(abs(torso[:, 0] - x - e) < .03)] for e in (0,)][0]); q = n - c; along = q @ d; perp = np.linalg.norm(q[:, 1:] - np.outer(along, d[1:]), axis=1); r = along[perp < .035]
            r = (r.max() if len(r) else prev or .12) + .011; r = r if prev is None else prev * .45 + r * .55; prev = r
            rows.append((c + d * r + [x, 0, 0], d))
        vs, ts, fs = [], [], []
        for i, (q, d) in enumerate(rows):
            for e, lift in ((-.024, -.012), (-.021, .004), (.021, .004), (.024, -.012)): vs.append(q + [e, 0, 0] + d * lift); ts.append([.05 + (e + .024) * 3, .05 + i / 34 * .4])
        for i in range(len(rows) - 1):
            for j in range(3):
                a = i * 4 + j; b = a + 4; t = [(a, a), (a + 1, a + 1), (b + 1, b + 1), (b, b)]
                fs += [(None, t[0], t[1], t[2]), (None, t[0], t[2], t[3])]
        add(np.array(vs), np.array(ts), fs)
    return out

def portrait(a):
    """The face up close: crisper than the source picture, with pores and a little unevenness, so it holds up beside the camera."""
    from scipy.ndimage import gaussian_filter as blur
    c = a[..., :3]; rn = np.random.default_rng(7); soft = np.dstack([blur(c[..., i], 2.5) for i in range(3)]); n = lambda k: (lambda q: q / q.std())(blur(rn.standard_normal(c.shape[:2]), k))[..., None]
    c = c + (c - soft) * .9; c = c * (1 + n(1.3) * .018 + n(4) * .012 + n(40) * .025 * np.array([.6, 1, 1.1])); return np.dstack([np.clip(c, 0, 1), a[..., 3]])

def paint(name, p, lo, side):
    global WOUND
    atlas = np.zeros((SIZE, SIZE, 4)); atlas[..., :3] = .3; atlas[..., 3] = 1
    normal = np.zeros((SIZE, SIZE, 3)); normal[:] = (.5, .5, 1)
    def put(cell, a):
        x, y, w, h = CELL[cell]; atlas[y:y + h, x:x + w] = a
    s = skin_tex(p['skin']); s[..., 3] = 1
    if p.get('dead'):
        if WOUND is None: WOUND = np.clip(rgb(f'{SRC}/x/skins03/skins/naim_abbassi_zombie_skin/Zombie.png', (2048, 2048))[..., :3] / [.9, .86, .78], 0, 1)
        g = grey(s); s[..., :3] = (s[..., :3] * .38 + g * .62) * p['tone']; rn = np.random.default_rng(p['seed'])
        n = sum(np.asarray(Image.fromarray((rn.random((k, k)) * 255).astype('uint8')).resize((2048, 2048), Image.BICUBIC)).astype(float) / 255 * a for k, a in ((14, .45), (46, .33), (180, .22)))[..., None]
        vein = np.exp(-(abs(n - .5) / .012) ** 2) * .3
        s[..., :3] *= .62 + n * .72; s[..., :3] = s[..., :3] * (1 - vein) + s[..., :3] * [.55, .5, .8] * vein
        rot = np.clip((n - .56) * 7, 0, 1); s[..., :3] = s[..., :3] * (1 - rot * .55) + np.array([.23, .15, .12]) * rot * .55
        w = WOUND ** p.get('wound', 1.2); s[..., :3] *= w
    else: s[..., :3] = np.clip(s[..., :3] * p.get('tone', [1, 1, 1]), 0, 1)
    fine = p.get('fine'); cells = {**CELL, **OWN} if fine else CELL; im = Image.fromarray((np.clip(s, 0, 1) * 255).astype('uint8'))
    def square(x, y, side, size): x0, y0, sz = x * len(s), (1 - y - side) * len(s), side * len(s); return np.asarray(im.transform((size, size), Image.EXTENT, (x0, y0, x0 + sz, y0 + sz), Image.BICUBIC)) / 255.
    fit = lambda a, c: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).resize(cells[c][2:], Image.LANCZOS)) / 255.
    def put(cell, a):
        x, y, w, h = cells[cell]; atlas[y:y + h, x:x + w] = a
    put('body', fit(s, 'body')); put('head', fit(square(*lo, side, 1024), 'head'))
    if fine: put('face', portrait(square(*FACE, 1024)))
    atlas[..., 3] = 1
    if fine: from hair import strands; put('lock', strands(p['hair']))
    for folder, kind in p['wear']:
        if kind == 'eye':
            e = rgb(f'{SYS}eyes/materials/brown_eye.png', (256, 256)); e[..., 3] = 1
            if fine: e[..., :3] = np.clip(grey(e) * np.array([1.12, .92, .74]) * .85 + e[..., :3] * [.15, .15, .1], 0, 1) # warm brown
            elif not p.get('dead'): e[..., :3] = np.clip((grey(e) * [1.0, .9, .82] * .8 + e[..., :3] * .2) * 1.12 - .04, 0, 1)
            if p.get('dead'): e[..., :3] = np.clip((grey(e) * .55 + .32) * [1, .95, .78], 0, 1) * (.75 + .25 * e[..., :3])
            put('eye', e); continue
        if kind == 'teeth':
            e = bleed(rgb(f'{SYS}teeth/teeth_base/teeth.png', (256, 256))); e[..., 3] = 1
            if p.get('dead'): e[..., :3] *= [.7, .55, .36]
            put('teeth', e); continue
        f = ([q for q in glob.glob(f'{folder}/*_diffuse.png')] or [q for q in glob.glob(f'{folder}/*.png')])[0]; c = CELL[kind][2:]; e = rgb(f, c)
        if kind == 'cloth':
            alpha = e[..., 3:]; ao = [q for q in glob.glob(f'{folder}/*_ao.png')]; e = bleed(e) if alpha.min() < .5 else e
            if ao: e[..., :3] *= rgb(ao[0], c)[..., :1] ** 1.1
            if 'dye' in p: e = p['dye'](e)
            nm = [q for q in glob.glob(f'{folder}/*_normal.png')]
            if nm: x, y, w, h = CELL['cloth']; normal[y:y + h, x:x + w] = rgb(nm[0], c)[..., :3]
            e[..., 3] = 1
        elif kind in ('hair', 'brow', 'lash'):
            e = bleed(e); e[..., :3] = grey(e) * np.array(p['hair']) * ((.55 if fine else 3.0) if kind == 'hair' else 1.4)
            if fine and kind == 'brow': e[..., 3] = np.clip(e[..., 3] * 1.7, 0, 1)
        else: e[..., 3] = 1; e[..., :3] *= p.get('shoe', [1, 1, 1])
        put(kind, np.clip(e, 0, 1))
    if p.get('pack'):
        rn = np.random.default_rng(4); e = np.ones((256, 256, 4)); yy, xx = np.mgrid[0:256, 0:256]; weave = .86 + .1 * ((xx + yy) % 4 < 2) + rn.random((256, 256)) * .1
        e[..., :3] = np.array(p['pack'])[None, None] * weave[..., None]
        for y in (40, 78, 120): e[y:y + 2, :, :3] *= .45; e[y + 4:y + 5, ::4, :3] *= 1.9
        e[128:246, :, :3] = np.array([.2, .185, .16]) * weave[128:246, :, None]
        put('pack', e)
    Image.fromarray((np.clip(atlas, 0, 1) * 255).astype('uint8')).save(f'{OUT}/{name}.png')
    Image.fromarray((np.clip(normal, 0, 1) * 255).astype('uint8')).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{name}-n.png')

E = 'expression__units__caucasian__'
lr = lambda n, k: {n.replace('*', 'l'): k, n.replace('*', 'r'): k}
def both(n, k): return {n.replace('*', 'left'): k, n.replace('*', 'right'): k}
gaunt = lambda k: {'cheek__l-cheek-volume-decr': k, 'cheek__r-cheek-volume-decr': k, 'cheek__l-cheek-inner-decr': k * .8, 'cheek__r-cheek-inner-decr': k * .8, 'cheek__l-cheek-bones-incr': k * .6, 'cheek__r-cheek-bones-incr': k * .6, 'head__head-fat-decr': k * .7}
C = lambda n: (f'{SYS}clothes/{n}', 'cloth')
BASICS = [(f'{SYS}eyes/low-poly', 'eye'), (f'{SYS}teeth/teeth_base', 'teeth')]
shoes = lambda n: (f'{SYS}clothes/{n}', 'shoes'); hair = lambda n: (f'{SYS}hair/{n}', 'hair'); brow = (f'{SYS}eyebrows/eyebrow012', 'brow')
AV, MIN, MAX = 'averagemuscle', 'minmuscle', 'maxmuscle'; AW, LOW, HIGH = 'averageweight', 'minweight', 'maxweight'
CLAW = ([25, 45, 30], [15, 50, 35]); LOOSE = [14, 26, 18]
def night(e): # jeans to charcoal, jacket to a deep olive
    blue = np.clip((e[..., 2] - e[..., 0]) * 5, 0, 1)[..., None]; e[..., :3] = e[..., :3] * (1 - blue) * [1.0, .97, .82] + grey(e) * np.array([.50, .53, .60]) * blue; red = np.clip((e[..., 0] - e[..., 1]) * 6, 0, 1)[..., None]; e[..., :3] = e[..., :3] * (1 - red) + grey(e) * np.array([1.0, .95, .86]) * red; return e

def faded(e): # old, washed-out clothes; prints and logos fade into the cloth
    e[..., :3] = (e[..., :3] * .42 + grey(e) * .58) * .72; return e
def plain(e):
    logo = np.clip((e[..., 0] - e[..., 2]) * 6, 0, 1)[..., None]; e[..., :3] = e[..., :3] * (1 - logo) + np.array([.10, .22, .48]) * logo; return faded(e)

PEOPLE = {
    # The guide. Not a likeness of anyone: a made-up survivor with a strong jaw, dark brows and messy hair.
    'hemanth': dict(fine=1, sex='male', age={'young': 1}, race={'caucasian': .78, 'african': .22}, build={(AV, AW): .75, (MAX, AW): .25}, height=-.12,
        face={**lr('eyes__*-eye-scale-incr', .6), 'chin__chin-prominent-incr': .35, 'chin__chin-width-incr': .25, 'chin__chin-bones-incr': .4, 'head__head-oval': .45, 'head__head-fat-decr': .5, **lr('cheek__*-cheek-bones-incr', .5), **lr('cheek__*-cheek-volume-decr', .4), 'neck__neck-scale-horiz-incr': .3, 'mouth__mouth-lowerlip-middle-up': .35, 'mouth__mouth-upperlip-middle-down': .3, **both(E + 'eye-*-opened-up', .3)},
        cuts=[(.12, -.3, .1, .7)],
        skin={'young_caucasian_male': .46, 'young_african_male': .54}, tone=[.88, .81, .76], hair=[.043, .039, .039], wear=[C('male_casualsuit05'), shoes('shoes02'), hair('short02'), brow, (f'{SYS}eyelashes/eyelashes01', 'lash')] + BASICS,
        curl=(LOOSE, [62, 78, 48]), dye=night, pack=[.27, .20, .13], dirt=.3),
    'dead-shirt': dict(dead=1, holes=1, dye=faded, seed=1, sex='male', age={'young': .6, 'old': .4}, race={'caucasian': 1}, build={(MIN, LOW): .85, (AV, AW): .15}, height=.12,
        face={**gaunt(1), E + 'mouth-open': .8, **both(E + 'eyebrows-*-down', .6), E + 'mouth-upward-retraction': .5}, skin={'middleage_caucasian_male': 1}, tone=[.80, .87, .74], hair=[.34, .30, .25],
        wear=[C('male_casualsuit03'), shoes('shoes01'), hair('short04'), brow] + BASICS, curl=CLAW, shoe=[.45, .4, .36]),
    'dead-worker': dict(dead=1, holes=1, dye=faded, seed=2, sex='male', age={'old': 1}, race={'caucasian': .6, 'asian': .4}, build={(AV, AW): .5, (MIN, HIGH): .5}, height=-.1,
        face={**gaunt(.6), E + 'mouth-open': 1, E + 'mouth-depression': .4}, skin={'old_caucasian_male': 1}, tone=[.84, .84, .70], hair=[.6, .58, .54], wound=1.6,
        wear=[C('male_worksuit01'), shoes('shoes04')] + BASICS, curl=(CLAW[1], CLAW[0]), shoe=[.6, .55, .5]),
    'dead-suit': dict(dead=1, holes=1, dye=faded, seed=3, sex='male', age={'young': .5, 'old': .5}, race={'african': .7, 'caucasian': .3}, build={(MIN, LOW): .7, (AV, AW): .3}, height=-.1,
        face={**gaunt(.9), E + 'mouth-open': .55, E + 'mouth-retraction': .6}, skin={'middleage_african_male': .75, 'middleage_caucasian_male': .25}, tone=[.95, 1.0, .92], hair=[.1, .1, .1],
        wear=[C('male_elegantsuit01'), shoes('shoes03'), hair('short01'), brow] + BASICS, curl=CLAW),
    'dead-woman': dict(dead=1, holes=1, skinny=1, dye=plain, seed=4, sex='female', age={'young': .75, 'old': .25}, race={'caucasian': .7, 'asian': .3}, build={(MIN, LOW): .8, (AV, AW): .2}, height=.1,
        face={**gaunt(.9), E + 'mouth-open': .9, E + 'mouth-upward-retraction': .4}, skin={'middleage_caucasian_female': 1}, tone=[.82, .87, .78], hair=[.24, .18, .14],
        wear=[C('female_casualsuit01'), shoes('shoes05'), hair('long01'), brow] + BASICS, curl=CLAW, shoe=[.5, .47, .44]),
}
for n in (sys.argv[3:] or PEOPLE): build(n, PEOPLE[n])
