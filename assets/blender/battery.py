"""Battery: two container batteries and a transformer. Lights: soc_0..4 (charge level).
Moving parts: fan_0..3 on the roofs."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402, F401

k = Kit(seed=61)
rnd = k.rnd
p = parts(k, 0)
k.material('case', '#eceeed', .5)
k.material('dark', '#39434d', .55)
k.material('bolt', '#ffc531', .5)
k.material('copper', '#b8703a', .35, .7)
for i in range(5):
    k.material(f'soc_{i}', '#1c2a1c', .4, ao=False)
p.plot()
p.slab(-.84, .84, -.2, .12)
p.slab(-.84, .84, .12, .56, mat='gravel', n=1)
fan = 0


def container(x, y, w, d, h, bolt=False):
    global fan
    H = T((x, y, Z + .012))
    for i in (-1, 1):
        for j in (-1, 1):
            k.box('concrete', (.06, .05, .024), H @ T((i * (w / 2 - .05), j * (d / 2 - .04), .006)), .003)
    B = H @ T((0, 0, .018))
    k.box('case', (w, d, h), B @ T((0, 0, h / 2)), .008, cuts=10, seg=2)
    for i in (-1, 1):  # corner posts and rails
        for j in (-1, 1):
            k.box('dark', (.022, .022, h + .008), B @ T((i * (w / 2 - .008), j * (d / 2 - .008), h / 2)), .002, cuts=3)
    for z in (.006, h - .004):
        for j in (-1, 1):
            k.box('dark', (w, .014, .018), B @ T((0, j * (d / 2 - .002), z)), .002, cuts=8)
    F = B @ T((0, -d / 2, 0))
    n = round(w / .115)
    dw = (w - .05) / n
    for i in range(n):  # cabinet doors
        D = F @ T((-w / 2 + .025 + dw * (i + .5), -.003, h / 2))
        if bolt and i in (n // 2 - 1, n // 2):
            continue
        k.box('case', (dw - .006, .012, h - .05), D, .003, k.jitter(.03), cuts=3)
        p.vent(D @ T((0, -.007, -h * .2)), dw * .62, h * .24)
        k.box('dark', (.004, .008, .026), D @ T((dw * .36, -.009, .03)), .001)
        k.box('bolt', (.014, .002, .012), D @ T((-dw * .22, -.0068, h * .27)), .0003)
    if bolt:
        k.box('dark', (dw * 2 - .008, .014, h - .05), F @ T((0, -.004, h / 2)), .003)
        pts = [(.012, .085), (-.036, .0), (-.006, .0), (-.018, -.085), (.036, .018), (.006, .018)]
        k.prism('bolt', [(a * .95, b * .95) for a, b in pts], .006, F @ T((0, -.014, h / 2)))
    for s in (-1, 1):  # corrugated ends
        for i in range(12):
            k.box('case', (.008, .011, h - .04), B @ T((s * (w / 2 + .002), -d / 2 + .03 + (d - .06) * i / 11, h / 2)), .002, cuts=2)
    for i in range(2):  # roof coolers
        c = B @ Vector((-w * .24 + i * w * .48, 0, h))
        k.box('steel', (.15, .13, .03), T(c + Vector((0, 0, .014))), .004)
        k.lathe('dark', [(.052, .029), (.052, .04), (.046, .04), (.046, .026)], T(c), 28)
        k.node(f'fan_{fan}', tuple(c + Vector((0, 0, .034))))
        for b in range(6):
            k.box('rubber', (.04, .018, .0022), T(c + Vector((0, 0, .034))) @ R(b * 1.0472, 4, 'Z') @ T((.024, 0, 0)) @ R(.5, 4, 'X'), .0005)
        k.cyl('steel', .009, .009, .006, T(c + Vector((0, 0, .032))), 12)
        k.node()
        for a in range(3):
            k.box('metal', (.1, .002, .002), T(c + Vector((0, 0, .041))) @ R(a * 1.047, 4, 'Z'))
        fan += 1
    return B, F


B1, F1 = container(-.3, .2, .92, .26, .25, bolt=True)
B2, F2 = container(-.3, .49, .92, .2, .25)

# charge level: five big lamps on a dark column
C = T((.225, .06, Z + .012))
k.box('dark', (.1, .045, .32), C @ T((0, 0, .16)), .006, seg=2)
k.box('steel', (.108, .052, .012), C @ T((0, 0, .325)), .003)
for i in range(5):
    k.box(f'soc_{i}', (.072, .008, .042), C @ T((0, -.024, .046 + i * .054)), .004, seg=2)
    k.box('rubber', (.082, .004, .052), C @ T((0, -.0215, .046 + i * .054)), .002)

# transformer with cooling fins and insulators
X = T((.52, .34, Z + .006))
k.box('concrete', (.32, .3, .02), X @ T((0, 0, .006)), .004)
k.box('green', (.18, .13, .17), X @ T((0, 0, .105)), .006, .82, cuts=3)
k.box('green', (.2, .15, .012), X @ T((0, 0, .194)), .003, .7)
for s in (-1, 1):
    for i in range(9):
        k.box('green', (.008, .045, .13), X @ T((-.07 + i * .0175, s * .088, .1)), .001, k.jitter(.04) * .8, cuts=2)
for i in range(3):
    M = X @ T((-.055 + i * .055, 0, .2))
    prof = [(.008, 0)]
    for j in range(5):
        prof += [(.008, .006 + j * .012), (.017, .009 + j * .012), (.009, .013 + j * .012)]
    k.lathe('brick', prof + [(.006, .072), (0, .072)], M, 16, .75)
    k.cyl('copper', .003, .003, .016, M @ T((0, 0, .07)), 8)
    q = X @ Vector((-.055 + i * .055, 0, .28))
    k.tube('copper', [q, q + Vector((-.06, .03, .035)), Vector((.2, .4 + i * .02, Z + .33)), Vector((.12, .44 + i * .02, Z + .29))], .0028, 7)
k.lathe('steel', [(.022, -.05), (.022, .05), (0, .05)], X @ T((.07, .03, .235)) @ R(math.pi / 2, 4, 'Y'), 18)
k.box('bolt', (.04, .003, .034), X @ T((0, -.1125, .12)), .001)

# cables: from the containers to the column, and the big plug toward the grid
for j in range(3):
    k.tube('rubber', [(.16, .14 + j * .02, Z + .06), (.19, .13 + j * .02, Z + .03), (.22, .1 + j * .015, Z + .024), (.225, .08, Z + .04)], .0065, 8)
k.tube('orange', [(.3, .3, Z + .1), (.34, .3, Z + .05), (.38, .32, Z + .04), (.42, .33, Z + .06)], .011, 10)
k.tube('rubber', [(.275, .05, Z + .05), (.34, .02, Z + .02), (.44, -.02, Z + .017), (.56, .02, Z + .018), (.66, .06, Z + .019), (.7, .16, Z + .02), (.66, .28, Z + .03), (.62, .33, Z + .05)], .012, 10)
p.fence(.84, -.19, .84, .585)
p.fence(-.84, .585, .84, .585)
for x in (-.76, .62):
    p.lamp_post(x, -.15, .24)
k.box('sign_blue', (.1, .008, .06), T((.84, -.02, Z + .06)) @ R(math.pi / 2, 4, 'Z'), .002)
for x, y, s in ((.76, .5, .045), (.79, .43, .035), (.76, .0, .035), (-.8, .5, .03)):
    p.bush(x, y, s)
k.export(sys.argv[1])
