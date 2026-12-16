import os, sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
SH = {k: np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art_src', f'{k}.webp')).convert('RGB')).astype(np.int32) for k in ('5', '6', '7')}
def cand_mask(a):
    mx = a.max(2); mn = a.min(2)
    return (mn > 192) & (mx - mn < 28)
BG = {}
for k, a in SH.items():
    c = cand_mask(a)
    lab, n = nd.label(c)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, border[border > 0])
    # enclosed checker pockets: bright, desaturated, not tiny
    sizes = nd.sum(c, lab, range(1, n + 1)); mean = nd.mean(a.min(2), lab, range(1, n + 1))
    pock = [i + 1 for i in range(n) if sizes[i] >= 40 and mean[i] > 224]
    bg |= np.isin(lab, pock)
    BG[k] = bg
def cut(sheet, box, largest=True, keep_frac=0.04, fill=False):
    x0, y0, x1, y1 = box
    a = SH[sheet][y0:y1, x0:x1]; fg = ~BG[sheet][y0:y1, x0:x1]
    fg = nd.binary_opening(fg, iterations=1) | (fg & (a.max(2) < 150))
    lab, n = nd.label(nd.binary_dilation(fg, iterations=2))
    if n == 0: raise Exception('empty ' + str(box))
    sizes = nd.sum(fg, lab, range(1, n + 1))
    if largest: keep = [int(np.argmax(sizes)) + 1]
    else: keep = [i + 1 for i in range(n) if sizes[i] >= sizes.max() * keep_frac]
    m = fg & np.isin(lab, keep)
    if fill:
        m = nd.binary_fill_holes(nd.binary_closing(m, iterations=2))
    # remove light fringe touching background
    for _ in range(2):
        edge = m & ~nd.binary_erosion(m)
        light = (a.min(2) > 200) & (a.max(2) - a.min(2) < 30)
        m &= ~(edge & light)
    ys, xs = np.where(m)
    yy0, yy1, xx0, xx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.zeros((yy1 - yy0, xx1 - xx0, 4), np.uint8)
    rgba[..., :3] = a[yy0:yy1, xx0:xx1]; rgba[..., 3] = m[yy0:yy1, xx0:xx1] * 255
    return Image.fromarray(rgba, 'RGBA')
def scale(im, w=None, h=None, s=None):
    W0, H0 = im.size
    if s is None: s = (w / W0) if w else (h / H0)
    nw, nh = max(1, round(W0 * s)), max(1, round(H0 * s))
    a = np.array(im).astype(np.float32) / 255
    pm = a.copy(); pm[..., :3] *= pm[..., 3:4]
    r = np.array(Image.fromarray((pm * 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.BOX)).astype(np.float32) / 255
    al = r[..., 3]
    out = np.zeros_like(r)
    ok = al > 0.001
    out[..., :3][ok] = np.clip(r[..., :3][ok] / al[ok][:, None], 0, 1)
    out[..., 3] = (al > 0.45).astype(np.float32)
    return Image.fromarray((out * 255).astype(np.uint8), 'RGBA')
