"""Harbour and life around the island, in metres. Nodes the game places or moves:
harbour, sailboat, ferry, lighthouse, gull with wing_l and wing_r."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401

from parts import parts  # noqa: E402

k = Kit(seed=101)
rnd = k.rnd
p = parts(k, 1)
k.material('hull', '#f7f6f1', .4)
k.material('sail', '#fdfbf4', .8)
k.material('ferryblue', '#1f5fae', .5)
k.material('ferryyellow', '#ffc72c', .5)
k.material('glass', '#26343f', .15)
k.material('beam', '#fff2c4', .4, ao=False)
S = 5.2  # the boathouse uses the village's parts, which are in table units

# --- red boathouse on posts, jetty and rowing boat. +y points out to sea.
k.node('harbour', (0, 0, 0))
B = Matrix.Scale(S, 4) @ T((-.42, .1, .1))
for x in (-.17, 0, .17):
    for y in (-.2, 0, .2):
        k.cyl('wood', .012, .012, .34, B @ T((x, y, -.33)), 9, .7)
k.box('wood', (.42, .5, .014), B @ T((0, 0, -.004)), .003, .85, cuts=6)
p.walls(B, 'falu', .36, .44, .2, .13, 'batten')
p.roof(B, 'tile_dark', .36, .44, .13, .2)
F = p.facade(B, .36, .44, 'front')
p.window(F, 0, .235, .06, .05, False)
p.door(F, .1, .005, 'trim', .07, .15)
p.window(F, -.075, .11, .08, .075)
for s in ('left', 'right'):
    W = p.facade(B, .36, .44, s)
    for x in (-.11, .11):
        p.window(W, x, .115, .07, .075)
D = p.facade(B, .36, .44, 'back')
for s in (-1, 1):  # big doors toward the water
    k.box('trim', (.1, .01, .165), D @ T((s * .053, -.004, .087)), .002)
    k.box('falu', (.088, .012, .152), D @ T((s * .053, -.005, .087)), .001, .92)
n = 34
for i in range(n):  # jetty
    k.box('wood', (1.5, .2, .06), T((1.0, -.9 + i * .235, .62)), .012, k.jitter(.13))
for x in (.38, 1.62):
    k.box('wood', (.1, n * .235, .12), T((x, -.9 + n * .1175, .53)), .015, .75, cuts=12)
    for i in range(6):
        k.cyl('wood', .075, .075, 2.4, T((x, -.8 + i * 1.5, -1.6 + (.22 if i % 2 else 0))), 10, k.jitter(.1) * .75)
for i in range(3):
    k.box('metal', (.3, .06, .05), T((1.62, 1.6 + i * 2.1, .68)), .015)
k.lathe('orange', [(.2, -.05), (.25, 0), (.2, .05), (.15, 0), (.2, -.05)], T((.42, 3.0, 1.15)) @ R(math.pi / 2, 4, 'Y'), 24)
k.box('trim', (.05, .5, .6), T((.38, 3.0, 1.1)), .01)
k.cyl('trim', .04, .04, .5, T((.38, 3.0, .6)), 8)
for x, y in ((.5, 6.9), (1.5, 6.9)):
    k.cyl('metal', .035, .025, 1.5, T((x, y, .65)), 9)
    k.box('lamp', (.13, .13, .16), T((x, y, 2.2)), .015)
    k.cyl('metal', .13, .02, .1, T((x, y, 2.28)), 9)
for x, y, c in ((.62, .2, 'wood'), (.62, .62, 'falu')):  # fish boxes
    k.box(c, (.36, .3, .2), T((x, y, .75)), .02, k.jitter(.1))


def hull(M, L, W, H, mat, stripe=None, inner='wood'):
    """Boat hull: bow toward +y."""
    def side(u, v):
        t = 2 * u - 1
        w = W / 2 * (1 - max(0, t) ** 2.4) * (1 - .22 * max(0, -t) ** 3)
        a = (v - .5) * math.pi
        return math.sin(a) * w * (.5 + .5 * math.cos(a) ** .35 if abs(a) > 1e-4 else 1), t * L / 2 + .12 * L * max(0, t) ** 2 * abs(math.sin(a)), -H * math.cos(a) ** .8 + H * (.15 + .22 * abs(t) ** 2.5) * abs(math.sin(a))
    k.grid(mat, 26, 14, side, M)


H = T((2.35, 2.6, .05)) @ R(.12, 4, 'Z')
hull(H, 2.6, .95, .32, 'ferryblue')
hull(H @ T((0, 0, .02)) @ Matrix.Diagonal((.92, .95, .86, 1)), 2.6, .95, .32, 'wood')
for y in (-.65, 0, .6):
    k.box('wood', (.82 if y < .5 else .62, .2, .04), H @ T((0, y, -.02)), .01, 1.1)
for s in (-1, 1):
    k.cyl('trim', .022, .022, 1.7, H @ T((s * .2, -.85, .03)) @ R(-math.pi / 2, 4, 'X'), 7)
k.tube('trim', [(1.64, 3.4, .7), (1.9, 3.7, .35), H @ Vector((0, 1.3, .12))], .014, 5)

# --- sailing boat (bow toward +y)
k.node('sailboat', (30, 0, 0))
M = T((30, 0, 0))
hull(M @ T((0, 0, .45)), 8.6, 2.5, 1.0, 'hull')
hull(M @ T((0, 0, .47)) @ Matrix.Diagonal((1.01, 1.005, .32, 1)), 8.6, 2.5, 1.0, 'ferryblue')


def deck(u, v):
    t = 2 * v - 1
    w = 1.25 * (1 - max(0, t) ** 2.4) * (1 - .22 * max(0, -t) ** 3)
    return (u - .5) * 2 * w * .97, t * 4.3 + 1.0 * max(0, t) ** 2, .58 + .22 * abs(t) ** 2.5


k.grid('wood', 6, 24, deck, M, 1.1, False)
k.box('hull', (1.25, 2.4, .55), M @ T((0, .5, .82)), .14, seg=3)
for s in (-1, 1):
    k.box('glass', (.02, 1.6, .16), M @ T((s * .63, .5, .9)), .005)
k.cyl('steel', .07, .045, 10.4, M @ T((0, 1.0, .7)), 10)
k.cyl('steel', .05, .05, 3.9, M @ T((0, 1.0, 1.75)) @ R(math.pi / 2, 4, 'X'), 8)


def main_sail(u, v):
    return .42 * math.sin(math.pi * u) * (1 - v) ** .5 * (1 - .3 * v), 1.0 - .08 - u * 3.7 * (1 - v) ** .92, 1.9 + 8.7 * v


def jib(u, v):
    q = 1 - v
    return .4 * math.sin(math.pi * u) * q, 1.0 + .25 + (3.6 - 0) * q * (1 - u) + .1 * u, 1.2 + 7.9 * v


k.grid('sail', 12, 18, main_sail, M, lambda c: .96 + .04 * math.sin(c.z * 4))
k.grid('sail', 10, 16, jib, M)
for a, b in (((0, 1, 11), (0, 5.2, .95)), ((0, 1, 11), (0, -4.1, .8)), ((0, 1, 9), (1.15, .8, .7)), ((0, 1, 9), (-1.15, .8, .7))):
    k.tube('metal', [M @ Vector(a), M @ Vector(b)], .012, 4)

# --- white and yellow archipelago ferry (bow toward +y)
k.node('ferry', (70, 0, 0))
M = T((70, 0, 0))
hull(M @ T((0, 0, 1.2)), 34, 9, 2.6, 'ferryblue')
hull(M @ T((0, 0, 1.3)) @ Matrix.Diagonal((1.004, 1.002, .55, 1)), 34, 9, 2.6, 'hull')
for z, l, y, w in ((2.6, 26, -1.5, 8.2), (4.9, 20, -1.5, 7.4), (7.0, 9, 3, 6.4)):
    k.box('hull', (w, l, 2.2), M @ T((0, y, z)), .25, cuts=6, seg=2)
    k.box('glass', (w + .04, l - 1.6, .7), M @ T((0, y, z + .25)), .05)
    for i in range(round(l / 1.6)):
        k.box('hull', (w + .08, .22, .75), M @ T((0, y - l / 2 + .8 + i * 1.6, z + .25)))
    k.box('ferryyellow', (w + .06, l + .02, .24), M @ T((0, y, z - .72)), .02)
k.box('glass', (6.0, .1, .9), M @ T((0, 7.52, 7.3)), .02)
k.box('ferryyellow', (2.6, 3.4, 3.2), M @ T((0, -6, 7.4)), .5, seg=3)
k.box('ferryblue', (2.65, 3.45, .7), M @ T((0, -6, 8.3)), .2)
k.cyl('steel', .12, .06, 4.5, M @ T((0, 4, 8.0)), 8)

# --- lighthouse with keeper's house, on a skerry
k.node('lighthouse', (120, 0, 0))
M = T((120, 0, 0))
k.blob('stone', 9, M @ T((0, 0, -1.6)) @ Matrix.Diagonal((1.5, 1.1, .34, 1)), 4, .5, 1.6, lambda c: 1 + .16 * noise.noise(c * .6))
prof = lambda z: 1.75 - z * .075
for i in range(6):
    z = 1 + i * 1.9
    k.lathe('trim' if i % 2 else 'red', [(prof(z), z), (prof(z + 1.9), z + 1.9)], M, 28)
k.lathe('metal', [(1.55, 12.4), (1.6, 12.55), (1.6, 12.7), (0, 12.7)], M, 28)
for i in range(16):
    a = i / 16 * 6.283
    k.cyl('metal', .03, .03, .8, M @ T((math.cos(a) * 1.5, math.sin(a) * 1.5, 12.7)), 5)
k.lathe('metal', [(1.52, 13.48), (1.52, 13.54), (1.47, 13.54), (1.47, 13.48)], M, 28)
k.lathe('beam', [(.75, 12.7), (.75, 14.3)], M, 20)
k.lathe('red', [(1.05, 14.3), (.8, 14.7), (.2, 15.2), (.12, 15.6), (0, 15.6)], M, 24)
HB = M @ T((5.2, -1.2, 1.1)) @ R(.3, 4, 'Z')
k.box('trim', (4.2, 3, 2.2), HB @ T((0, 0, 1.0)), .06)
k.prism('tile_red', [(-1.8, 0), (1.8, 0), (0, 1.5)], 4.6, HB @ T((0, 0, 2.1)) @ R(math.pi / 2, 4, 'Z'))
for x in (-1.2, 0, 1.2):
    k.box('glass', (.55, .05, .7), HB @ T((x, -1.51, 1.2)))

# --- gull; the wings turn around the shoulder
k.node('gull', (160, 0, 0))
M = T((160, 0, 0))
k.lathe('hull', [(0, -.3), (.03, -.27), (.075, -.12), (.085, .02), (.06, .14), (.045, .19), (.05, .235), (.03, .28), (0, .29)], M @ R(-math.pi / 2, 4, 'X'), 12)
k.lathe('orange', [(.016, .28), (.0, .35)], M @ R(-math.pi / 2, 4, 'X'), 6)
k.prism('hull', [(-.07, -.42), (.07, -.42), (.03, -.24), (-.03, -.24)], .012, M @ R(-math.pi / 2, 4, 'X') @ R(math.pi, 4, 'Z') @ R(math.pi, 4, 'Z'))
for name, s in (('wing_l', -1), ('wing_r', 1)):
    k.node(name, (160 + s * .05, .03, .03))

    def wing(u, v, s=s):
        x = u * .78
        chord = .2 * (1 - u) ** .6 + .035
        sweep = -.05 * math.sin(u * 3.1) + .16 * u * u
        return s * (.0 + x), .1 - sweep - v * chord, .05 * math.sin(u * math.pi) - .02 * v
    W = T((160 + s * .05, .03, .03))
    k.grid('steel', 12, 3, wing, W, lambda c: 1.15 if abs(c.x - 160) < .66 else .25)
k.export(sys.argv[1], ao_distance=.9, ao_strength=.7, samples=48)
