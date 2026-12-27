"""Hydrogen: water tank, electrolyser, pressure tank, fuel cell (left to right).
Lights: `cells` (electrolyser working), `power` (fuel cell working). Moving part: fan_0.
Pipes, level bar and labels are added by the game (src/stations/models.ts)."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402, F401

k = Kit(seed=71)
rnd = k.rnd
p = parts(k, 0)
k.material('case', '#f0f1ef', .5)
k.material('dark', '#39434d', .55)
k.material('tankwhite', '#fbfbf8', .35)
k.material('water', '#58a9d8', .3)
k.material('cells', '#29424d', .3, ao=False)
k.material('power', '#22402c', .3, ao=False)
p.plot()
p.slab(-.84, .84, -.2, .52)

# --- water tank with a cap and gauge
W = T((-.745, .43, Z + .008))
k.lathe('concrete', [(.088, 0), (.088, .012), (0, .012)], W, 32)
k.lathe('water', [(.074, .012), (.074, .23), (.06, .252), (.02, .262), (0, .262)], W, 36)
for z in (.06, .12, .18):
    k.lathe('steel', [(.0755, z), (.0755, z + .006)], W, 36)
k.cyl('steel', .018, .018, .014, W @ T((0, 0, .258)), 16)
k.tube('steel', [(-.7, .37, Z + .04), (-.68, .34, Z + .04), (-.64, .335, Z + .05)], .009, 10)


def cabinet(x, y, w, d, h, stripe):
    H = T((x, y, Z + .008))
    k.box('concrete', (w + .03, d + .03, .016), H @ T((0, 0, .006)), .003)
    B = H @ T((0, 0, .014))
    k.box('case', (w, d, h), B @ T((0, 0, h / 2)), .01, cuts=6, seg=3)
    k.box(stripe, (w + .003, d + .003, .022), B @ T((0, 0, h - .032)), .003, cuts=5)
    k.box('dark', (w + .012, d + .012, .012), B @ T((0, 0, h + .004)), .004, cuts=5)
    k.box('dark', (w + .004, d + .004, .02), B @ T((0, 0, .01)), .002, cuts=5)
    return B, B @ T((0, -d / 2, 0))


# --- electrolyser: glass front with the round cell stack and glowing cells
E, F = cabinet(-.46, .3, .36, .26, .27, 'orange')
k.box('dark', (.27, .006, .125), F @ T((0, -.002, .095)), .002)
for s in (-1, 1):
    k.box('steel', (.012, .024, .135), F @ T((s * .136, -.012, .095)), .002)
    k.box('steel', (.28, .024, .01), F @ T((0, -.012, .095 + s * .066)), .002)
for i in range(13):
    M = F @ T((-.108 + i * .018, -.008, .095)) @ R(math.pi / 2, 4, 'Y')
    if i % 2:
        k.lathe('cells', [(.041, -.0055), (.041, .0055)], M, 24)
    else:
        k.lathe('steel', [(0, -.005), (.05, -.005), (.05, .005), (0, .005)], M, 24)
for a in range(4):
    q = a * 1.5708 + .785
    k.cyl('steel', .004, .004, .25, F @ T((-.125, -.008 + math.cos(q) * .043, .095 + math.sin(q) * .043)) @ R(math.pi / 2, 4, 'Y'), 8)
p.vent(E @ T((-.181, 0, .1)) @ R(-math.pi / 2, 4, 'Z'), .16, .1)

# --- pressure tank on saddles
TX, TY, TZ, RAD, HL = .06, .34, Z + .235, .125, .235
M = T((TX, TY, TZ)) @ R(math.pi / 2, 4, 'Y')
prof = []
for i in range(9):
    a = i / 8 * math.pi / 2
    prof.append((RAD * math.sin(a), -HL - RAD * .62 * math.cos(a)))
prof += [(RAD, -HL + 2 * HL * i / 6) for i in range(1, 6)]
for i in range(9):
    a = i / 8 * math.pi / 2
    prof.append((RAD * math.cos(a), HL + RAD * .62 * math.sin(a)))
k.lathe('tankwhite', prof, M, 48)
for z in (-.16, 0, .16):
    k.lathe('steel', [(RAD + .0015, z - .005), (RAD + .0015, z + .005)], M, 48, .95)
for s in (-1, 1):
    S = T((TX + s * .15, TY, Z + .008))
    k.box('concrete', (.07, .24, .02), S @ T((0, 0, .008)), .003)
    k.prism('dark', [(-.1, .016), (.1, .016), (.105, .17), (.06, .118), (0, .1), (-.06, .118), (-.105, .17)], .04, S @ R(math.pi / 2, 4, 'Z'), cuts=1)
k.box('rubber', (.33, .01, .036), T((TX + .06, TY - RAD - .001, TZ - .03)), .003)
for x in (-.05, .06):
    k.cyl('steel', .013, .013, .03, T((TX + x, TY, TZ + RAD - .004)), 14)
    k.cyl('red', .017, .017, .005, T((TX + x, TY, TZ + RAD + .03)), 14)
for i in range(9):  # ladder
    k.box('metal', (.036, .002, .002), T((TX + .21, TY - RAD * .9 - .02, Z + .03 + i * .026)))

# --- fuel cell cabinet
P, F = cabinet(.6, .3, .34, .26, .25, 'green')
p.vent(F @ T((.07, -.003, .1)), .15, .1, n=7)
k.box('dark', (.1, .006, .09), F @ T((-.085, -.002, .105)), .003)
for i in range(4):
    k.box('power', (.018, .006, .064), F @ T((-.118 + i * .022, -.006, .105)), .002)
c = P @ Vector((-.07, 0, .26))
k.lathe('dark', [(.05, -.002), (.05, .014), (.043, .014), (.043, -.002)], T(c), 28)
k.node('fan_0', tuple(c + Vector((0, 0, .009))))
for b in range(5):
    k.box('rubber', (.036, .018, .002), T(c + Vector((0, 0, .009))) @ R(b * 1.2566, 4, 'Z') @ T((.022, 0, 0)) @ R(.5, 4, 'X'), .0005)
k.cyl('steel', .008, .008, .006, T(c + Vector((0, 0, .007))), 12)
k.node()
k.lathe('steel', [(.022, 0), (.02, .16), (.026, .165), (.026, .175), (.017, .175), (.017, .15)], P @ T((.08, .05, .25)), 20)

p.fence(-.84, .585, .84, .585)
p.fence(.84, .02, .84, .585)
for x in (-.2, .34):
    p.lamp_post(x, -.12, .22)
for x, y, s in ((.78, .54, .03), (-.6, .55, .025), (.79, -.15, .035), (-.78, -.15, .035)):
    p.bush(x, y, s)
p.blades(250, lambda x, y: y > .53 or y < -.205)
k.export(sys.argv[1])
