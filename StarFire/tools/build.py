import os, sys, json, base64, io; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract import *; from cfg import S
from PIL import Image
sprites = {}  # name -> list of frames
meta = {}
for k, (sh, boxes, sz, o) in S.items():
    if not isinstance(boxes, list): boxes = [boxes]
    raw = [cut(sh, b, True, fill=o.get('fill', False)) for b in boxes]
    W0 = raw[0].size[0]; H0 = raw[0].size[1]
    s = sz[1] / (W0 if sz[0] == 'w' else H0)
    frs = [scale(r, s=s) for r in raw]
    mw = max(f.size[0] for f in frs); mh = max(f.size[1] for f in frs)
    out = []
    for f in frs:
        c = Image.new('RGBA', (mw, mh)); c.paste(f, ((mw - f.size[0]) // 2, (mh - f.size[1]) // 2)); 
        if o.get('flip'): c = c.transpose(Image.FLIP_LEFT_RIGHT)
        out.append(c)
    sprites[k] = out; meta[k] = {'fps': o.get('fps', 0)}
# shelf pack
items = sorted([(k, i, f) for k, fs in sprites.items() for i, f in enumerate(fs)], key=lambda t: -t[2].size[1])
AW = 1024; x = y = rh = 0; pos = {}
for k, i, f in items:
    w, h = f.size
    if x + w > AW: x = 0; y += rh + 1; rh = 0
    pos[(k, i)] = (x, y, w, h); x += w + 1; rh = max(rh, h)
atlas = Image.new('RGBA', (AW, y + rh))
for k, i, f in items: atlas.paste(f, pos[(k, i)][:2])
pass
A = {k: {'f': [list(pos[(k, i)]) for i in range(len(sprites[k]))], 'fps': meta[k]['fps']} for k in sprites}
# backgrounds
bgs = {}
def fit(im, h):
    w = round(im.size[0] * h / im.size[1]); return scale(im, s=h / im.size[1]) if im.mode == 'RGBA' else im.resize((w, h), Image.LANCZOS)
sc1 = Image.fromarray(SH['6'][12:486, 12:764].astype(np.uint8)); sc2 = Image.fromarray(SH['6'][510:986, 12:764].astype(np.uint8))
stA = cut('5', (8, 6, 1176, 444), largest=False, keep_frac=0.002); stB = cut('7', (3, 3, 1530, 516), largest=False, keep_frac=0.002)
bgs['scene1'] = fit(sc1, 270); bgs['scene2'] = fit(sc2, 270)
bgs['stripA'] = fit(stA, 200); bgs['stripA2'] = fit(stA, 160)
bgs['stripB'] = fit(stB, 230); bgs['stripB2'] = fit(stB, 170)
def uri(im):
    b = io.BytesIO()
    if im.mode == 'RGB': im.save(b, 'JPEG', quality=92); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
    im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
js = "'use strict';\n// generated from the sprite sheets (tools/build.py) - do not edit\nconst GFX_SRC = " + json.dumps({'atlas': uri(atlas), **{k: uri(v) for k, v in bgs.items()}}) + ";\nconst ATLAS = " + json.dumps(A) + ";\n"
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'assets', 'js', 'gfx.js'), 'w').write(js)
print('atlas', atlas.size, 'js bytes', len(js))
for k, v in bgs.items(): print(k, v.size)
