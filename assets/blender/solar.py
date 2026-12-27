"""Solar park: three rows of panels, inverters, a fence and grazing sheep. Light: `led`."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402

k = Kit(seed=31)
rnd = k.rnd
p = parts(k, 0)
k.material('cell', '#16305f', .16, .45)
k.material('led', '#1f3a28', .4, ao=False)
k.material('wool', '#f3efe4', 1.)
p.plot()
TILT = .5
W, D, NX, NY = .152, .092, 6, 4  # one panel and its cells


def panel(M):
    k.box('steel', (W, D, .006), M, .0012, tint=1.05)
    cw, cd = (W - .008) / NX, (D - .008) / NY
    for i in range(NX):
        for j in range(NY):
            k.box('cell', (cw - .0016, cd - .0016, .0016), M @ T((-W / 2 + .004 + cw * (i + .5), -D / 2 + .004 + cd * (j + .5), .0034)), 0, k.jitter(.05))


for row, (y, z) in enumerate(((-.07, .1), (.19, .1), (.45, .1))):
    n = 9
    x0 = -.76
    span = n * (W + .003)
    M0 = T((x0, y, Z + z)) @ R(TILT, 4, 'X')
    for i in range(n):
        for j in (0, 1):
            panel(M0 @ T((W / 2 + i * (W + .003), (j - .5) * (D + .003), 0)))
    for q in (-.055, .055):  # rails
        k.box('metal', (span, .006, .007), M0 @ T((span / 2, q, -.0065)), cuts=10)
    for i in range(6):  # posts and braces
        x = x0 + .06 + i * (span - .12) / 5
        for q, r_ in ((-.055, .006), (.055, .006)):
            top = M0.to_3x3() @ Vector((0, q, -.01)) + Vector((0, y, Z + z))
            k.cyl('steel', r_, r_, top.z - Z, T((x, top.y, Z)), 8)
            k.cyl('concrete', .014, .012, .01, T((x, top.y, Z - .002)), 10)
        k.tube('steel', [(x, y - .046, Z + .03), (x, y + .046, Z + z + .015)], .0028, 6)
    k.tube('rubber', [(x0 + .01, y + .05, Z + z + .015), (x0 + .7, y + .05, Z + z + .008), (x0 + span - .01, y + .05, Z + z + .016)], .002, 5)

# inverter cabinets on the right
for i, y in enumerate((.0, .15, .3)):
    K = T((.755, y, Z))
    k.box('concrete', (.085, .1, .014), K @ T((0, 0, .004)), .002)
    k.box('panel', (.065, .08, .16), K @ T((0, 0, .09)), .005, seg=2)
    k.box('sign_blue', (.066, .081, .012), K @ T((0, 0, .15)), .001)
    p.vent(K @ T((0, -.041, .055)), .044, .04)
    k.box('led', (.007, .004, .007), K @ T((-.018, -.0415, .115)), .001)
    k.box('led', (.007, .004, .007), K @ T((-.003, -.0415, .115)), .001)
    k.tube('rubber', [(.725, y + .01, Z + .05), (.7, y + .02, Z + .012), (.66, y + .05, Z + .006)], .004, 6)
p.path([(.72, -.235), (.68, .0), (.68, .42)], .055)
p.fence(-.84, .585, .84, .585)
p.fence(-.84, -.2, -.84, .585)


def sheep(x, y, a, grazing=True):
    M = T((x, y, Z)) @ R(a, 4, 'Z') @ Matrix.Scale(1.15, 4)
    for s in (-1, 1):
        for q in (-1, 1):
            k.cyl('rubber', .0042, .0036, .026, M @ T((q * .017, s * .009, 0)), 6)
    k.blob('wool', .026, M @ T((0, 0, .04)) @ Matrix.Diagonal((1.35, .92, .9, 1)), 2, .32, 5.5)
    hx, hz = (.045, .02) if grazing else (.043, .058)
    k.tube('wool', [(.026, 0, .043), (hx, 0, hz + .006)][0:0] or [M @ Vector((.024, 0, .044)), M @ Vector((hx - .004, 0, hz + .008))], .011, 8)
    k.blob('rubber', .0105, M @ T((hx, 0, hz)) @ Matrix.Diagonal((1.3, .8, .85, 1)), 1, .1)
    for s in (-1, 1):
        k.blob('rubber', .005, M @ T((hx - .006, s * .011, hz + .005)) @ Matrix.Diagonal((.7, 1.3, .5, 1)), 1, 0)


sheep(-.45, -.175, .4)
sheep(.12, .055, 2.6)
sheep(.46, .055, -.5, False)
sheep(-.2, .32, .9)
sheep(.55, -.17, 3.4)
p.flowers(-.6, -.18, 16, .15)
p.flowers(.3, -.19, 14, .14)
p.flowers(-.3, .06, 14, .3)
p.bush(.8, .5, .045)
p.bush(.79, .43, .035)
p.blades(1300, lambda x, y: x < .62)
k.export(sys.argv[1])
