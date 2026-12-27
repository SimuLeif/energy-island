"""Hospital. Lights: window_0..3, `cross` (sign), `siren` (ambulances)."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402

k = Kit(seed=51)
rnd = k.rnd
p = parts(k, 4)
k.material('cross', '#d0302a', .5, ao=False)
k.material('siren', '#3a62c8', .3, ao=False)
k.material('stucco', '#f1eee6', .85, ao=False)  # flat walls: corner shading per vertex would darken them
k.material('roofing', '#9a9b97', 1., ao=False)
k.material('accent', '#79b5a8', .7)
k.material('ambulance', '#f7f6f0', .4)
k.material('hi_vis', '#d6e23c', .5)
p.plot()
p.slab(-.84, .84, -.2, -.02)
p.slab(-.17, .13, -.02, .1, n=3)
no = 0


def strip_window(F, x, z, w=.07, h=.052):
    global no
    g = no * 3 % 4
    no += 1
    W = F @ T((x, 0, z))
    k.box(f'window_{g}', (w, .003, h), W @ T((0, -.0025, 0)))
    for s in (-1, 1):
        k.box('metal', (.0045, .011, h + .008), W @ T((s * w / 2, -.005, 0)), .0008)
        k.box('metal', (w + .008, .011, .0045), W @ T((0, -.005, s * h / 2)), .0008)
    k.box('metal', (.003, .008, h), W @ T((w * .16, -.004, 0)))
    k.box('curtain', (w * .22, .0015, h * .94), W @ T((-w * .36, -.0045, 0)))


def block(x, y, w, d, floors, fh=.1, skip=lambda side, i, f: False):
    H = T((x, y, Z))
    h = floors * fh + .02
    k.box('stucco', (w, d, h), H @ T((0, 0, h / 2)), .004, cuts=8)
    for f in range(floors + 1):  # floor bands
        k.box('concrete' if f in (0, floors) else 'accent', (w + .012, d + .012, .012 if f else .024), H @ T((0, 0, f * fh + (.012 if f == 0 else .014))), .002, cuts=6)
    for side, l in (('front', w), ('right', d), ('back', w), ('left', d)):
        F = p.facade(H, w, d, side)
        n = max(1, round(l / .098))
        for f in range(floors):
            for i in range(n):
                if not skip(side, i, f):
                    strip_window(F, -l / 2 + l * (i + .5) / n, f * fh + .068)
    # parapet
    for s in (-1, 1):
        k.box('stucco', (w + .012, .012, .03), H @ T((0, s * d / 2, h + .012)), .002, cuts=6)
        k.box('stucco', (.012, d + .012, .03), H @ T((s * w / 2, 0, h + .012)), .002, cuts=4)
    k.box('roofing', (w - .01, d - .01, .004), H @ T((0, 0, h + .002)))
    return H, h


# main building, taller tower, low wing
MAIN, mh = block(-.22, .33, .78, .32, 3, skip=lambda s, i, f: s == 'front' and f == 0 and i in (3, 4, 5))
WING, wh = block(.5, .36, .42, .28, 2, skip=lambda s, i, f: s == 'left')
TOW, th = block(-.43, .42, .24, .2, 5, skip=lambda s, i, f: f < 3)

# entrance: glass doors under a canopy
F = p.facade(MAIN, .78, .32, 'front')
E = F @ T((.055, 0, 0))
k.box('window_0', (.2, .004, .086), E @ T((0, -.006, .055)))
for i in range(6):
    k.box('metal', (.005, .012, .09), E @ T((-.1 + i * .04, -.01, .055)), .001)
k.box('metal', (.21, .012, .006), E @ T((0, -.01, .1)), .001)
k.box('accent', (.32, .13, .016), E @ T((0, -.06, .116)), .004, seg=2)
k.box('concrete', (.3, .115, .004), E @ T((0, -.06, .1065)), .001)
for s in (-1, 1):
    k.cyl('steel', .006, .006, .1, E @ T((s * .14, -.112, .008)), 12)
k.box('lamp', (.2, .008, .004), E @ T((0, -.075, .1035)))


def cross(M, s, mat='cross'):
    k.box(mat, (s, .008, s * .32), M, .001)
    k.box(mat, (s * .32, .0082, s), M, .001)


# big sign on the tower and a small one by the road
TF = p.facade(TOW, .24, .2, 'front')
k.box('trim', (.13, .014, .13), TF @ T((0, -.012, th - .11)), .01, seg=3)
cross(TF @ T((0, -.022, th - .11)), .094)
SG = T((-.66, -.15, Z))
for s in (-1, 1):
    k.cyl('metal', .004, .004, .06, SG @ T((s * .05, 0, 0)), 8)
k.box('sign_blue', (.14, .01, .05), SG @ T((0, 0, .08)), .003)
cross(SG @ T((-.045, -.007, .08)), .026, 'trim')
for i in range(3):
    k.box('trim', (.07 - i * .012, .003, .005), SG @ T((.022 - i * .006, -.006, .092 - i * .012)))

# helipad on the wing
HP = WING @ T((0, 0, wh + .012))
for x in (-.1, .1):
    for y in (-.08, .08):
        k.cyl('metal', .006, .006, .03, HP @ T((x, y, 0)), 8)
k.lathe('concrete', [(.135, .03), (.14, .036), (.138, .042), (0, .042)], HP, 48)
k.lathe('trim', [(.118, .0428), (.11, .0432), (.106, .0428)], HP, 48)
for s in (-1, 1):
    k.box('trim', (.013, .1, .0016), HP @ T((s * .032, 0, .0432)))
k.box('trim', (.052, .013, .0016), HP @ T((0, 0, .0433)))
for i in range(10):
    a = i / 10 * 6.283
    k.box('lamp', (.006, .006, .006), HP @ T((math.cos(a) * .131, math.sin(a) * .131, .045)), .001)
# roof equipment
for x, y, s in ((-.1, .02, 1), (.06, .04, .8), (.24, -.02, 1.1)):
    M = MAIN @ T((x, y, mh + .004))
    k.box('steel', (.07 * s, .05, .034), M @ T((0, 0, .017)), .003)
    p.vent(M @ T((0, -.026, .018)), .05 * s, .02)
    k.cyl('rubber', .015, .015, .003, M @ T((0, 0, .0345)), 18)


def ambulance(M):
    k.box('ambulance', (.11, .054, .056), M @ T((-.012, 0, .044)), .006, seg=2)
    k.box('ambulance', (.045, .052, .036), M @ T((.06, 0, .034)), .008, seg=2)
    k.box('rubber', (.018, .046, .017), M @ T((.052, 0, .054)) @ R(.55, 4, 'Y'), .002)
    k.box('hi_vis', (.112, .0555, .011), M @ T((-.012, 0, .034)), .0005)
    for i in range(5):
        k.box('red', (.011, .0562, .0112), M @ T((-.055 + i * .022, 0, .034)), .0003)
    for s in (-1, 1):
        cross(M @ T((-.02, s * .0275, .056)), .018, 'red')
        k.box('rubber', (.02, .002, .014), M @ T((.056, s * .0262, .046)), .001)
        k.box('siren', (.012, .012, .008), M @ T((.026, s * .015, .076)), .002)
        k.box('lamp', (.003, .01, .006), M @ T((.083, s * .018, .03)))
        for x in (-.042, .054):
            k.cyl('rubber', .0125, .0125, .01, M @ T((x, s * .0235 + .005, .0125)) @ R(math.pi / 2, 4, 'X'), 16)
            k.cyl('steel', .006, .006, .0115, M @ T((x, s * .0242 + .0058, .0125)) @ R(math.pi / 2, 4, 'X'), 10)


ambulance(T((.05, -.105, Z + .009)) @ R(math.pi, 4, 'Z'))
ambulance(T((.44, .1, Z)) @ R(-math.pi / 2, 4, 'Z'))
for i in range(5):  # parking lines
    k.box('trim', (.004, .1, .001), T((.3 + i * .09, -.09, Z + .0105)))
p.slab(.36, .56, -.02, .2)
p.tree(-.75, .1, .15, .085)
p.tree(-.76, .5, .17, .09)
p.tree(.79, .06, .13, .075)
for i in range(9):
    p.bush(-.62 + i * .048, .1, .027)
for i in range(4):
    p.bush(.18 + i * .045, .1, .025)
p.flowers(-.45, .045, 34, .2)
p.flowers(.66, .06, 20, .07)
for x in (-.5, -.2, .2, .74):
    p.lamp_post(x, -.03 if x != .74 else -.17, .17)
p.blades(700, lambda x, y: y > 0 and not (-.63 < x < .72 and y > .16) and not .34 < x < .58 and not -.18 < x < .14)
k.export(sys.argv[1])
