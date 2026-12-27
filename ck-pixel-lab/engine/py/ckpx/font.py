"""CK Pixel - original bitmap typeface. 'body' 5x7, 'title' = scaled + bevel, outline, drop shadow."""
import numpy as np
from .raster import Spr
from .palette import R, INK
_G = {
'A':"01110 11011 11011 11111 11011 11011 11011",'B':"11110 11011 11011 11110 11011 11011 11110",
'C':"01111 11000 11000 11000 11000 11000 01111",'D':"11110 11011 11011 11011 11011 11011 11110",
'E':"11111 11000 11000 11110 11000 11000 11111",'F':"11111 11000 11000 11110 11000 11000 11000",
'G':"01111 11000 11000 11011 11011 11011 01111",'H':"11011 11011 11011 11111 11011 11011 11011",
'I':"111 111 111 111 111 111 111",'J':"00011 00011 00011 00011 00011 11011 01110",
'K':"11011 11011 11110 11100 11110 11011 11011",'L':"11000 11000 11000 11000 11000 11000 11111",
'M':"1100011 1110111 1111111 1101011 1100011 1100011 1100011",'N':"1100011 1110011 1111011 1101111 1100111 1100011 1100011",
'O':"01110 11011 11011 11011 11011 11011 01110",'P':"11110 11011 11011 11110 11000 11000 11000",
'Q':"01110 11011 11011 11011 11011 11110 01101",'R':"11110 11011 11011 11110 11110 11011 11011",
'S':"01111 11000 11000 01110 00011 00011 11110",'T':"111111 001100 001100 001100 001100 001100 001100",
'U':"11011 11011 11011 11011 11011 11011 01110",'V':"11011 11011 11011 11011 11011 01110 00100",
'W':"1100011 1100011 1100011 1101011 1111111 1110111 1100011",'X':"11011 11011 01110 00100 01110 11011 11011",
'Y':"110011 110011 011110 001100 001100 001100 001100",'Z':"11111 00011 00110 01100 11000 11000 11111",
'0':"01110 11011 11011 11011 11011 11011 01110",'1':"0110 1110 0110 0110 0110 0110 1111",
'2':"11110 00011 00011 01110 11000 11000 11111",'3':"11110 00011 00011 01110 00011 00011 11110",
'4':"11011 11011 11011 11111 00011 00011 00011",'5':"11111 11000 11110 00011 00011 11011 01110",
'6':"01110 11000 11110 11011 11011 11011 01110",'7':"11111 00011 00110 00110 01100 01100 01100",
'8':"01110 11011 11011 01110 11011 11011 01110",'9':"01110 11011 11011 01111 00011 00011 01110",
'!':"11 11 11 11 11 00 11",'?':"11110 00011 00011 01110 01100 00000 01100",'.':"00 00 00 00 00 11 11",
"'":"11 11 01 00 00 00 00",'-':"0000 0000 0000 1111 0000 0000 0000",'+':"000000 001100 001100 111111 001100 001100 000000",
'/':"00011 00011 00110 00110 01100 11000 11000",':':"00 11 11 00 11 11 00",' ':"000 000 000 000 000 000 000",'%':"11001 11011 00110 00100 01100 11011 10011",
}
def glyph(c): return np.array([[int(b) for b in r] for r in _G[c].split()], bool)
def mask(t, gap=1):
    gs = [glyph(c) for c in t.upper()]; W = sum(g.shape[1]+gap for g in gs)-gap; m = np.zeros((7, W), bool); x = 0
    for g in gs: m[:, x:x+g.shape[1]] = g; x += g.shape[1]+gap
    return m
def _smooth(m, s):
    """integer upscale with cut corners (EPX-like) so big type looks drawn, not magnified"""
    b = np.kron(m, np.ones((s, s), bool)); H, W = m.shape; c = max(1, s//3); p = np.pad(m, 1)
    for y in range(H):
        for x in range(W):
            n, S, w, e = p[y, x+1], p[y+2, x+1], p[y+1, x], p[y+1, x+2]
            for (v, h, oy, ox, dg) in ((n, w, 0, 0, p[y, x]), (n, e, 0, 1, p[y, x+2]), (S, w, 1, 0, p[y+2, x]), (S, e, 1, 1, p[y+2, x+2])):
                fillc = s > 3 and (not m[y, x]) and v and h; cut = m[y, x] and not v and not h and not dg
                if not (fillc or cut): continue
                for i in range(c):
                    for j in range(c-i):
                        b[y*s+(s-1-i if oy else i), x*s+(s-1-j if ox else j)] = fillc
    return b
def body(t, c=None, shadow=INK, pad=1):
    m = mask(t); s = Spr(m.shape[1]+pad*2+1, 7+pad*2+1); M = np.zeros((s.h, s.w), bool); M[pad:pad+7, pad:pad+m.shape[1]] = m
    s.fill(M, c or R["grey"][5])
    if shadow: s.outline(None, shadow, diag=True)
    return s
def title(t, ramp="red", s=5, face=None, gap=1, key=None):
    """arcade logo lettering: bevelled face, dark core outline, long drop shadow"""
    b = _smooth(mask(t, gap), s); H, W = b.shape; o = Spr(W+10, H+13); M = np.zeros((o.h, o.w), bool); M[4:4+H, 4:4+W] = b
    r = R[ramp]; hi = r[-1]; mid = r[-2]; lo = r[-3]
    yy = (np.mgrid[:o.h, :o.w][0]-4)/H
    o.grad(M, [mid, mid, lo], yy, .0)
    o.fill(M & (np.abs(yy-.5) < .5/H*1.1), hi); band = M & (yy > .5) & (yy < .5+1.6/H); o.fill(band, lo)
    o.fill(o.edge_in(M, 0, -1) | o.edge_in(M, -1, 0), hi); o.fill(o.edge_in(M, 0, 1) | o.edge_in(M, 1, 0), r[0])
    o.outline(diag=True); base = o.a[..., 3] > 0; sh = np.zeros_like(base)
    for k in range(1, 5): sh[k:, k//2:] |= base[:-k, :base.shape[1]-k//2]
    o.fill(sh & ~base, r[0]); o.outline(None, key or INK)
    if key: o.outline()
    return o
