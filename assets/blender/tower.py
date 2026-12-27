"""Control tower in metres. The four signs are added by the game at 1.34 m from the centre,
between 1.8 and 3.9 m up. Moving part: vane. Light: lamp."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402, F401

k = Kit(seed=81)
rnd = k.rnd
p = parts(k, 0)
k.material('timber', '#8a5a35', .8)
k.material('copper', '#c07a45', .35, .75)
k.material('inner', '#4d3524', .9)
A, Z0, Z1 = 1.34, 1.8, 3.9

# round granite base in two steps
for r, z, h in ((1.36, 0, .13), (1.02, .13, .12)):
    k.lathe('stone', [(r - .03, z - .1), (r - .03, z + h - .02), (0, z + h - .02)], Matrix(), 48, .8)
    n = round(r * 6.283 / .36)
    for i in range(n):
        a = (i + .5) / n * 6.2832
        k.box('stone', (r * 6.2832 / n - .018, .3, h), R(a, 4, 'Z') @ T((0, -r + .15, z + h / 2)), .018, k.jitter(.13), seg=2)
# timber column with iron bands and braces
for sx in (-1, 1):
    for sy in (-1, 1):
        k.box('timber', (.215, .215, Z0 - .2), T((sx * .115, sy * .115, .2 + (Z0 - .2) / 2)), .02, k.jitter(.07), cuts=8, seg=2)
for z in (.42, 1.1):
    k.box('metal', (.475, .475, .05), T((0, 0, z)), .008, cuts=2)
for a in range(4):
    M = R(a * math.pi / 2, 4, 'Z')
    q0, q1 = Vector((0, -.23, .95)), Vector((0, -1.05, 1.74))
    d = q1 - q0
    k.box('timber', (.13, d.length, .13), M @ T((q0 + q1) / 2) @ R(math.atan2(d.z, -d.y) * -1, 4, 'X'), .014, k.jitter(.08), cuts=6, seg=2)
# box behind the signs
k.box('inner', (2 * A - .05, 2 * A - .05, Z1 - Z0 + .02), T((0, 0, (Z0 + Z1) / 2)))
k.box('timber', (2 * A - .04, 2 * A - .04, .05), T((0, 0, Z0 - .03)), .01, .7, cuts=6)
for a in range(4):
    M = R(a * math.pi / 2, 4, 'Z')
    k.box('timber', (.17, .17, Z1 - Z0 + .26), M @ T((-A - .02, -A - .02, (Z0 + Z1) / 2)), .022, k.jitter(.06), cuts=10, seg=2)
    for z, h in ((Z0 - .065, .13), (Z1 + .065, .13)):
        k.box('timber', (2 * A - .12, .15, h), M @ T((0, -A - .015, z)), .018, k.jitter(.06), cuts=12, seg=2)
    # lamps that light the sign from above
    for x in (-.75, 0, .75):
        k.tube('metal', [M @ Vector((x, -A, Z1 + .11)), M @ Vector((x, -A - .2, Z1 + .17)), M @ Vector((x, -A - .3, Z1 + .1))], .012, 8)
        k.lathe('metal', [(.02, .06), (.07, 0), (.066, 0), (.018, .055)], M @ T((x, -A - .3, Z1 + .045)), 18)
        k.blob('lamp', .032, M @ T((x, -A - .3, Z1 + .055)), 2, 0)
# roof: four slopes of shingles
E, H, ZR = A + .5, .95, Z1 + .16
for a in range(4):
    M = R(a * math.pi / 2, 4, 'Z')
    L = math.hypot(E, H)
    pitch = math.atan2(H, E)
    k.box('inner', (2 * E - .02, .03, .07), M @ T((0, -E + .03, ZR - .015)), .006, cuts=8)
    rows = 13
    for r in range(rows):
        f = (r + .5) / rows
        half = E * (1 - f)
        n = max(1, round(2 * half / .19))
        off = .5 if r % 2 else 0
        for i in range(n):
            w = 2 * half / n
            x = -half + w * (i + .5)
            k.box('tile_dark', (w - .01, L / rows * 1.32, .026), M @ T((x, -E * (1 - f), ZR + H * f + .02)) @ R(pitch + .05, 4, 'X'), .006, k.jitter(.13))
    k.tube('copper', [M @ Vector((-E - .01, -E - .01, ZR + .02)), M @ Vector((-.02, -.02, ZR + H + .05))], .032, 10)
k.prism('inner', [(-E + .02, 0), (E - .02, 0), (0, H - .02)], .02, T((0, 0, ZR)))
k.box('inner', (2 * E - .08, 2 * E - .08, .03), T((0, 0, ZR - .02)), 0, .8, cuts=6)
k.lathe('copper', [(.12, 0), (.1, .06), (.035, .1), (.03, .2), (.055, .23), (.055, .27), (.02, .3), (.014, .62), (0, .63)], T((0, 0, ZR + H - .02)), 20)
# weather vane: arrow with a lightning bolt
V = Vector((0, 0, ZR + H + .46))
k.node('vane', tuple(V))
N = T(V)
k.box('copper', (.7, .018, .018), N, .004)
k.prism('copper', [(.33, -.07), (.33, .07), (.48, 0)], .014, N)
k.prism('copper', [(-.35, 0), (-.46, .09), (-.3, .09), (-.2, 0), (-.3, -.09), (-.46, -.09)], .012, N)
k.prism('copper', [(.04, .3), (-.1, .1), (-.01, .1), (-.05, .0), (.1, .15), (.015, .15)], .014, N @ T((0, 0, .01)))
k.node()
# two benches and flower tubs
for a in (0, math.pi / 2, math.pi, 1.5 * math.pi):
    M = R(a, 4, 'Z') @ T((0, -.72, .25))
    for x in (-.32, .32):
        k.box('metal', (.04, .2, .2), M @ T((x, 0, .1)), .006)
    for y in (-.08, -.025, .03, .085):
        k.box('wood', (.84, .045, .025), M @ T((0, y, .21)), .005, k.jitter(.08), cuts=5)
k.export(sys.argv[1], ao_distance=.9)
