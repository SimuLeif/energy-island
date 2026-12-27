"""Biopower: chip store, conveyor, boiler house with a visible fire, fuel silo, chimney.
Lights: `fire` (behind the glass), window_0..1. The game moves wood chips along the conveyor."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402

k = Kit(seed=21)
rnd = k.rnd
p = parts(k, 2)
k.material('fire', '#5a2a14', .8, ao=False)
k.material('chips', '#cf9f5a', 1.)
k.material('sheet', '#7f9c84', .6)
p.plot()
p.slab(-.84, .84, -.2, .06, mat='concrete')
p.slab(-.84, -.3, .06, .56, mat='concrete')


def ribbed(size, M, mat='sheet', pitch=.017, tint=1.):
    """Wall of corrugated sheet: x along, -y outward."""
    w, h = size
    k.box(mat, (w, .008, h), M @ T((0, .003, 0)), tint=tint, cuts=6)
    n = round(w / pitch)
    for i in range(n):
        k.box(mat, (pitch * .45, .007, h), M @ T((-w / 2 + w * (i + .5) / n, -.002, 0)), .0015, tint * k.jitter(.03), cuts=3)


def hall(x, y, w, d, h, rise, mat='sheet', back=True):
    H = T((x, y, Z))
    for side, l, off in (('front', w, d), ('right', d, w), ('back', w, d), ('left', d, w)):
        F = p.facade(H, w, d, side)
        ribbed((l, h), F @ T((0, 0, h / 2)), mat)
        k.box('concrete', (l + .008, .014, .03), F @ T((0, -.003, .012)), .002)
    # mono-pitch roof
    a = math.atan2(rise, d)
    M = H @ T((0, 0, h + rise / 2 + .006)) @ R(a, 4, 'X')
    L = math.hypot(rise, d) + .04
    k.box('metal', (w + .04, L, .012), M, .002, cuts=6)
    n = round(w / .03)
    for i in range(n + 1):
        k.box('metal', (.004, L, .009), M @ T((-w / 2 + w * i / n, 0, .009)), .001, tint=1.12, cuts=4)
    for s in (-1, 1):
        k.prism(mat, [(-d / 2, 0), (d / 2, 0), (d / 2, rise)], .012, H @ T((s * (w / 2 - .006), 0, h)) @ R(math.pi / 2, 4, 'Z'), cuts=2)
    k.box(mat, (w, .012, rise), H @ T((0, d / 2 - .006, h + rise / 2)), cuts=5)
    return H


# --- chip store: open shed with a big pile
S = T((-.57, .3, Z))
for x in (-.25, 0, .25):
    for y, h in ((-.23, .33), (.21, .27)):
        k.box('wood', (.022, .022, h), S @ T((x, y, h / 2)), .003, k.jitter(.08), cuts=4)
        k.box('concrete', (.036, .036, .02), S @ T((x, y, .008)), .003)
    k.box('wood', (.02, .46, .022), S @ T((x, -.01, .305)) @ R(-.135, 4, 'X'), .002, cuts=4)
for y, z in ((-.23, .33), (.21, .272)):
    k.box('wood', (.56, .022, .024), S @ T((0, y, z)), .003, cuts=6)
RM = S @ T((0, -.01, .335)) @ R(-.135, 4, 'X')
k.box('tile_red', (.62, .54, .01), RM, .002, tint=.8, cuts=6)
for i in range(22):
    k.box('tile_red', (.006, .54, .009), RM @ T((-.3 + i * .0286, 0, .008)), .001, tint=k.jitter(.05) * .86, cuts=4)
for z in range(6):  # plank walls
    k.box('wood', (.52, .012, .033), S @ T((0, .215, .025 + z * .036)), .002, k.jitter(.12), cuts=6)
    k.box('wood', (.012, .4, .033), S @ T((-.255, .0, .025 + z * .036)), .002, k.jitter(.12), cuts=6)


def pile(u, v):
    a, r = 6.2832 * u, v
    n = noise.noise(Vector((math.cos(a) * r * 3, math.sin(a) * r * 3, 5)))
    return math.cos(a) * r * .235, math.sin(a) * r * .185, .19 * (1 - r ** 1.5) * (1 + .22 * n) + .006 * noise.noise(Vector((u * 60, v * 20, 0))) + .001


k.grid('chips', 60, 22, pile, S @ T((-.01, .0, 0)), lambda c: k.jitter(.12))
for _ in range(520):
    a, r = rnd.random() * 6.28, rnd.random() ** .6
    x, y, z = pile(a / 6.2832, r)
    if rnd.random() < .18:
        x, y, z = x * 1.15, y * 1.25 - .02, .002
    k.box('chips', (.013, .006, .003), S @ T((x - .01, y, z + .003)) @ R(rnd.random() * 6, 4, 'Z') @ R(rnd.random() * .9, 4, 'X'), 0, k.jitter(.2))

# --- conveyor from the pile up to the silo
P0, P1 = Vector((-.36, .16, Z + .05)), Vector((-.045, .245, Z + .405))
d = P1 - P0
L = d.length
yaw, pit = math.atan2(d.y, d.x), math.asin(d.z / L)
C = T(P0) @ R(yaw, 4, 'Z') @ R(-pit, 4, 'Y')
k.box('rubber', (L, .044, .006), C @ T((L / 2, 0, .002)), .001, cuts=14)
for s in (-1, 1):
    k.box('orange', (L + .02, .006, .026), C @ T((L / 2, s * .027, .004)), .0015, cuts=12)
    for i in range(12):
        k.box('metal', (.004, .004, .04), C @ T((L * (i + .5) / 12, s * .024, -.02)) @ R(.7 if i % 2 else -.7, 4, 'Y'))
    k.box('metal', (L, .004, .004), C @ T((L / 2, s * .024, -.037)), cuts=8)
for f in (.35, .7):
    q = P0 + d * f
    for s in (-1, 1):
        k.box('metal', (.009, .009, q.z - Z - .04), T((q.x, q.y + s * .03, Z + (q.z - Z - .04) / 2)), .001, cuts=3)
    k.box('metal', (.006, .06, .006), T((q.x, q.y, (q.z + Z) / 2)))
k.box('orange', (.07, .075, .065), T(P0 + Vector((-.01, 0, -.012))), .006)
for f in (0, 1):
    k.cyl('steel', .014, .014, .058, C @ T((L * f, .029, -.006)) @ R(math.pi / 2, 4, 'X'), 14)

# --- boiler house: big glass front with the fire inside
H = hall(.02, .22, .4, .34, .3, .06)
F = p.facade(H, .4, .34, 'front')
gw, gh, gx = .235, .165, -.055
G = F @ T((gx, 0, .135))
k.box('rubber', (gw, .004, gh), G @ T((0, -.004, 0)))
k.box('metal', (gw + .03, .02, .014), G @ T((0, -.012, gh / 2 + .006)), .002)
k.box('metal', (gw + .03, .024, .014), G @ T((0, -.013, -gh / 2 - .006)), .002)
for s in (-1, 1):
    k.box('metal', (.014, .02, gh + .02), G @ T((s * (gw / 2 + .007), -.012, 0)), .002)


def flames(u, v):
    x = (u - .5) * gw * .94
    top = .5 + .33 * math.sin(u * 19) * math.sin(u * 7 + 1) + .17 * math.sin(u * 41)
    return x, -.008 - .002 * math.sin(u * 30), -gh / 2 + .004 + v * gh * (.42 + .42 * top)


k.grid('fire', 60, 8, flames, G, tint=lambda c: (1, 1 - .0 * c.z, 1))
for i in range(5):  # grate and logs
    k.cyl('bark', .011, .011, .07, G @ T((-.09 + i * .043, -.012, -gh / 2 + .012)) @ R(1.4 + rnd.random() * .3, 4, 'Y'), 8, .5)
for s in (-.33, 0, .33):
    k.box('metal', (.006, .008, gh), G @ T((s * gw, -.016, 0)), .001)
k.box('metal', (gw, .008, .006), G @ T((0, -.016, .01)), .001)
p.door(F, .125, .012, 'orange', .07, .15)
p.window(p.facade(H, .4, .34, 'right'), 0, .19, .1, .07, group=1)
k.box('lamp', (.05, .02, .012), F @ T((.125, -.012, .2)), .002)
# hatch where the conveyor drops the chips into the boiler
k.box('orange', (.1, .1, .1), T((-.01, .25, Z + .365)), .008, seg=2)
k.box('metal', (.115, .115, .012), T((-.01, .25, Z + .42)), .003)
# pipes on the roof
k.tube('steel', [(.1, .16, Z + .3), (.1, .16, Z + .42), (.12, .19, Z + .45), (.2, .27, Z + .45), (.235, .3, Z + .43)], .02, 14)

# --- chimney
Q = T((.29, .32, Z))
k.lathe('concrete', [(.07, 0), (.066, .03), (.0, .03)], Q, 24)
k.lathe('steel', [(.047, .03), (.043, .3), (.037, .62), (.034, .9), (.031, .9), (.029, .86)], Q, 24)
for z in (.2, .4, .6):
    k.lathe('steel', [(.049 - z * .015, z), (.049 - z * .015, z + .008)], Q, 24, .8)
for z in (.7, .8):
    k.lathe('red', [(.0385 - (z - .6) * .014, z), (.0385 - (z - .6) * .014 - .0005, z + .045)], Q, 24)
for i in range(26):  # ladder
    k.box('metal', (.022, .002, .002), Q @ T((0, -.052 + i * .0007, .06 + i * .03)))
for s in (-1, 1):
    k.tube('metal', [(.29 + s * .011, .268, Z + .04), (.29 + s * .011, .286, Z + .84)], .0018, 5)

# --- fuel silo with green dome
V = T((.6, .27, Z))
k.lathe('concrete', [(.2, 0), (.2, .02), (0, .02)], V, 40)
k.lathe('sheet', [(.175, .02), (.175, .4)], V, 48)
for i in range(9):
    k.lathe('sheet', [(.178, .05 + i * .042), (.178, .056 + i * .042)], V, 48, .85)
k.lathe('green', [(.184, .4), (.182, .415), (.15, .46), (.09, .495), (.03, .508), (0, .508)], V, 48, .9)
k.cyl('metal', .022, .022, .03, V @ T((0, 0, .5)), 14)
for i in range(20):
    a = i / 20 * 6.283
    k.box('steel', (.004, .007, .38), V @ R(a, 4, 'Z') @ T((0, -.177, .21)), .001)
LF = V @ R(-.5, 4, 'Z') @ T((0, -.182, .25)) @ R(math.pi / 2, 4, 'X')


def leafshape(u, v):
    w = math.sin(math.pi * v) ** .8 * .05
    return (u - .5) * 2 * w, (v - .5) * .15, .002 + .004 * (1 - abs(u - .5) * 2)


k.grid('green', 8, 14, leafshape, LF @ R(.5, 4, 'Z'), .75)

# --- ash skip, logs, barrel, plants, lights
k.prism('orange', [(-.075, .0), (.06, .0), (.085, .06), (-.085, .06)], .09, T((-.08, -.07, Z + .012)), cuts=2)
for r_, n in enumerate((6, 5, 4)):
    for i in range(n):
        M = T((.4 + r_ * .013 + i * .027, -.05, Z + .022 + r_ * .023)) @ R(math.pi / 2, 4, 'X')
        k.cyl('bark', .0128, .0128, .13, M, 10, k.jitter(.15))
        k.cyl('wood', .0112, .0112, .132, M @ T((0, 0, -.001)), 10, k.jitter(.1) * 1.15)
p.lamp_post(-.24, -.14, .23)
p.lamp_post(.72, -.14, .23)
for x, y, s in ((-.78, .02, .035), (.8, .5, .05), (.42, .53, .045), (.32, .55, .035), (.79, -.0, .035)):
    p.bush(x, y, s)
p.tree(-.2, .53, .16, .08)
p.blades(500, lambda x, y: y > .1 and x > -.28)
k.export(sys.argv[1])
