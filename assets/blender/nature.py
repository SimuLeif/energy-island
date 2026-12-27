"""Plants and stones in metres. Every kind is its own node; the game draws many copies.
Kept light, because there are hundreds of them."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401

import bmesh  # noqa: E402  (after kit, which loads Blender)

k = Kit(seed=91)
rnd = k.rnd
for n, c, r in [('bark', '#6b5442', .95), ('birch', '#eeeae0', .9), ('needle', '#3d6e47', .95), ('leaf', '#6f9f45', .95),
                ('bushleaf', '#5d8a3e', .95), ('granite', '#a8958a', .95), ('lichen', '#c9c8a4', 1.), ('stem', '#5c8a3c', 1.),
                ('petal', '#ffffff', .9), ('reed', '#b9a869', 1.), ('cattail', '#6e4a2c', 1.)]:
    k.material(n, c, r)
slot = 0


def kind(name):
    global slot
    slot += 1
    at = (slot * 12, 0, 0)
    k.node(name, at)
    return T(at)


def green(v=.12):
    a = k.jitter(v)
    return a * k.jitter(.05), a, a * .92


def leaves(mat, centre, r, n, size, low=-.35):
    """Small leaves all over a blob, so it looks leafy and not like plastic."""
    b = bmesh.new()
    lay = b.loops.layers.color.new('Tint')
    for _ in range(n):
        while True:
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
            if d.z > low:
                break
        c = centre @ (d * r * (.9 + .24 * rnd.random()))
        side = d.cross(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))).normalized()
        out = (d.cross(side) + d * (.35 + rnd.random() * .5)).normalized()
        s = size * (.7 + .6 * rnd.random())
        f = b.faces.new([b.verts.new(v) for v in (c - out * s * .5, c + side * s * .3, c + out * s * .6, c - side * s * .3)])
        t = (.72 + .42 * max(0, d.z + .3)) * k.jitter(.2)
        for l in f.loops:
            l[lay] = (t * k.jitter(.06), t, t * .82, 1)
    dst = k.bm(mat)
    dl = dst.loops.layers.color['Tint']
    for f in b.faces:
        nf = dst.faces.new([dst.verts.new(v.co) for v in f.verts])
        for a, c in zip(nf.loops, f.loops):
            a[dl] = c[lay]
    b.free()


def pine(name, h, r0, tiers):
    M = kind(name)
    k.cyl('bark', .15, .05, h * .8, M, 9, cuts=3)
    for t in range(tiers):
        f = t / (tiers - 1)
        r, z = r0 * (1 - f) ** .82 + .16, h * (.17 + .72 * f)
        teeth, ph, tone = 13 if f < .6 else 9, rnd.random() * 6, k.jitter(.08)
        rise = h * .2 * (1 - .35 * f)

        def tier(u, v, r=r, z=z, ph=ph, teeth=teeth, rise=rise):
            a = 6.2832 * u
            tip = abs(math.sin(a * teeth / 2 + ph))
            rr = (.04 + (r - .04) * v) * (1 - .24 * v * (1 - tip) + .1 * v * math.sin(a * 3 + ph))
            return math.cos(a) * rr, math.sin(a) * rr, z + rise * (1 - v) ** 1.15 - .11 * r * v ** 4 * tip

        def tint(c, z=z, r=r, tone=tone):
            q = min(1, math.hypot(c.x - slot * 12, c.y) / r)
            t_ = tone * (.62 + .5 * q ** 1.5)
            return t_ * (1 + .16 * q), t_ * (1 + .06 * q), t_
        k.grid('needle', teeth * 3, 3, tier, M, tint)
    k.cyl('needle', .06, .005, .45, M @ T((0, 0, h * .93)), 7, 1.1)


pine('pine_a', 5.6, 1.45, 8)
pine('pine_b', 4.5, 1.25, 7)

M = kind('birch')
pts = [(0, 0, 0), (.05, .02, .8), (.02, -.03, 1.7), (.1, .02, 2.6), (.06, .0, 3.6)]
for i, (a, b) in enumerate(zip(pts, pts[1:])):
    k.tube('birch', [M @ Vector(a), M @ (Vector(a).lerp(Vector(b), .5)), M @ Vector(b)], .11 - i * .02, 9)
for i in range(16):
    z = .15 + i * .17
    a = rnd.random() * 6.28
    k.box('bark', (.09, .012, .02 + rnd.random() * .025), M @ T((.03 + math.cos(a) * (.102 - z * .018), math.sin(a) * (.102 - z * .018), z)) @ R(a + 1.57, 4, 'Z'))
for i in range(4):
    a = i * 1.7
    k.tube('birch', [M @ Vector((.04, 0, 1.7 + i * .35)), M @ Vector((math.cos(a) * .45, math.sin(a) * .45, 2.3 + i * .35)), M @ Vector((math.cos(a) * .8, math.sin(a) * .8, 2.65 + i * .3))], .028, 6)
for i in range(17):
    a, q = i * 2.4, ((i + .5) / 17) ** .55
    zz = 3.2 + 1.3 * math.cos(q * 2.6) * (.55 + .45 * rnd.random())
    s = .48 + rnd.random() * .22
    at = M @ T((math.cos(a) * 1.0 * q, math.sin(a) * 1.0 * q, zz)) @ Matrix.Diagonal((1, 1, .84, 1))
    k.blob('leaf', s * .9, at, 1, .4, 2.6, tuple(v * .72 for v in green()))
    leaves('leaf', at, s * 1.02, 105, .15, -.85)

for name, n, spread in (('bush_a', 5, .3), ('bush_b', 6, .42)):
    M = kind(name)
    for i in range(n):
        a = i * 2.4
        q = 0 if i == 0 else spread * (.7 + .5 * rnd.random())
        s = (.38 if i == 0 else .24) + rnd.random() * .07
        at = M @ T((math.cos(a) * q, math.sin(a) * q, s * .62)) @ Matrix.Diagonal((1, 1, .86, 1))
        k.blob('bushleaf', s * .9, at, 2 if i == 0 else 1, .4, 2.8, tuple(v * .68 for v in green()))
        leaves('bushleaf', at, s, 210 if i == 0 else 100, .095)

for name, s, d in (('rock_a', .62, (1.35, 1, .62)), ('rock_b', .5, (1.05, 1.3, .8))):
    M = kind(name)
    k.blob('granite', s, M @ T((0, 0, s * .12)) @ Matrix.Diagonal((*d, 1)), 3, .62, 1.2, lambda c: 1 + .2 * noise.noise(c * 5))
    for i in range(3):
        a = i * 2.2 + .5
        k.blob('granite', s * (.2 + rnd.random() * .12), M @ T((math.cos(a) * s * 1.5, math.sin(a) * s * 1.35, .02)) @ Matrix.Diagonal((1.2, 1, .7, 1)), 2, .5, 2, k.jitter(.1))


def blade(mat, M, h, w, lean, tint, segs=3):
    def f(u, v):
        return (u - .5) * w * (1 - v) ** .7, lean * v * v, h * v
    k.grid(mat, 1, segs, f, M, lambda c: tint * (.55 + .6 * min(1, max(0, c.z) / h)))


for name, n, h, spread in (('grass_a', 9, .24, .1), ('grass_b', 7, .16, .12)):
    M = kind(name)
    for i in range(n):
        a = rnd.random() * 6.28
        q = spread * rnd.random() ** .6
        blade('stem', M @ T((math.cos(a) * q, math.sin(a) * q, -.01)) @ R(rnd.random() * 6.28, 4, 'Z'), h * (.6 + .6 * rnd.random()), .02, .09 * rnd.random() + .02, k.jitter(.12))

M = kind('lupin')
for j, (x, y, h) in enumerate(((0, 0, .5), (.09, .05, .4), (-.06, .08, .34))):
    S = M @ T((x, y, 0)) @ R((j - 1) * .09, 4, 'X')
    k.cyl('stem', .008, .005, h, S, 5)
    for i in range(9):
        z = h * (.42 + .6 * i / 9)
        s = .033 * (1 - i / 11)
        for q in range(3):
            a = q * 2.094 + i * .9
            k.blob('petal', s * .62, S @ T((math.cos(a) * s * .75, math.sin(a) * s * .75, z)), 1, .2, 3, tint=.8 + .25 * i / 9)
    for q in range(6):
        a = q * 1.047 + j
        blade('stem', S @ T((0, 0, h * .14 + .02 * (q % 2))) @ R(a, 4, 'Z') @ R(-1.05, 4, 'X'), .13, .035, .05, k.jitter(.1), 2)
M = kind('daisy')
for j in range(4):
    x, y, h = rnd.gauss(0, .07), rnd.gauss(0, .07), .1 + rnd.random() * .07
    k.cyl('stem', .004, .003, h, M @ T((x, y, 0)), 4)
    k.lathe('petal', [(.026, h + .004), (.012, h + .002), (0, h + .002)], M @ T((x, y, 0)), 8)
    k.blob('reed', .0095, M @ T((x, y, h + .006)), 1, 0, tint=(1.3, .9, .2))
M = kind('reeds')
for i in range(26):
    a, q = rnd.random() * 6.28, .42 * rnd.random() ** .6
    h = 1.0 + rnd.random() * .6
    B = M @ T((math.cos(a) * q, math.sin(a) * q, -.25)) @ R(rnd.random() * 6.28, 4, 'Z')
    blade('reed', B, h, .03, .18 * rnd.random(), k.jitter(.14))
    if i % 4 == 0:
        k.cyl('reed', .006, .004, h, B, 4)
        k.cyl('cattail', .02, .02, .16, B @ T((0, 0, h * .84)), 7)
k.export(sys.argv[1], ao_distance=.7, ao_strength=.8, samples=48)
