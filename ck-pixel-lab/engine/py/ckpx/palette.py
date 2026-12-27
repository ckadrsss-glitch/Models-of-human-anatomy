"""CK PIXEL ENGINE master palette. Every sprite pixel must be one of these colours.
Ramps run dark -> light with hue shift (shadows cool, lights warm)."""
_h = dict(
 night="0d0b1e 17143a 241f52 352e73 4b4596 6b67b8 9c9be0",
 skin="4a1f3d 7d3346 b1534f d97f63 f2ab80 ffd3a6 ffeccb",
 hair="1c1030 33194a 56285f 8a3f6a c26a72",
 teal="0b2b45 10486a 16708c 24a0a8 5fd6c4 b4f5dd",
 couch="2c0f38 4d1750 7a2560 a83c6c d2607a f0959a",
 lamp="8a3a2c c9622e f79d3c ffd166 fff0b8",
 bone="4b3b55 7d6470 b0958a d9c2a2 f3e4c3 fffbe6",
 muscle="3d0c2b 6d1534 a2263f cf4350 ee7768 ffb19a",
 cyan="0d3b66 147a9c 2ec4c9 8cf0e0 e0fff8",
 green="0b4d3a 16965a 3ee06f b6ff9e",
 red="6b0f2a c81d3b ff3b4e ff8a80",
 mint="1f3a54 2f5b70 4b8094 7fb5b8 b5dcd2 e3f5e9",
 grey="1e1b33 36334f 5a5878 8f90ad c5c9da f4f6ff",
 wood="2a1430 4a2138 74363c a55a44 d08a58",
)
def hexrgb(s): return tuple(int(s[i:i+2],16) for i in (0,2,4))
R = {k:[hexrgb(c) for c in v.split()] for k,v in _h.items()}
INK = R["night"][0]
PAL = sorted({c for v in R.values() for c in v})
