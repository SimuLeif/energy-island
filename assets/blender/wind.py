"""Wind station: three turbines. Moving parts: rotor_0..2 (turn around the wind axis)."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402

k = Kit(seed=11)
rnd = k.rnd
p = parts(k, 0)
k.material('blade', '#f4f3ee', .45)
k.material('beacon', '#ff3b30', .4, ao=False)

SPOTS = [(-.58, .36, .98), (0, .06, .92), (.58, .36, .98)]


def mound(x, y):
    """Extra ground height: a soft hill under every turbine."""
    return sum(.045 * math.exp(-((x - a) ** 2 + (y - b) ** 2) / .022) for a, b, _ in SPOTS)


def ground(u, v):
    x, y = -.86 + 1.72 * u, -.235 + .85 * v
    e = min(u, 1 - u, v * .5, (1 - v) * .5) * 14
    return x, y, Z - .012 * max(0, 1 - e) - .003 + mound(x, y) * 1.07


p.plot()
k.grid('grass', 110, 56, ground, tint=lambda c: 1 + .2 * noise.noise(Vector((c.x * 7, c.y * 7, 3))) - .06)
p.path([(.2, -.235), (.16, -.08), (0, -.02)], .07)
p.path([(.16, -.08), (.45, .12), (.55, .26)], .055)
p.path([(.0, -.02), (-.35, .1), (-.54, .27)], .055)

for i, (x, y, h) in enumerate(SPOTS):
    z0 = Z + .036
    B = T((x, y, z0))
    k.lathe('concrete', [(.098, -.02), (.095, .012), (.088, .018), (.0, .018)], B, 28)
    for j in range(14):  # bolts
        a = j / 14 * 6.283
        k.cyl('steel', .003, .003, .006, B @ T((math.cos(a) * .052, math.sin(a) * .052, .018)), 6)
    prof = [(.041, .018), (.041, .026), (.036, .028)]
    for s in range(1, 13):
        f = s / 12
        prof.append((.036 - .016 * f, .028 + (h - .05) * f))
    k.lathe('blade', prof, B, 28, tint=lambda c: 1)
    for f in (.33, .66):  # flanges between tower sections
        k.lathe('blade', [(.0375 - .016 * f, h * f), (.0375 - .016 * f, h * f + .006)], B, 28, .86)
    D = B @ R(.5 if i != 2 else -.5, 4, 'Z')
    k.box('sign_blue', (.024, .006, .058), D @ T((0, -.0345, .068)), .002)
    k.box('steel', (.036, .03, .01), D @ T((0, -.046, .031)), .002)
    # machine house
    N = B @ T((0, 0, h))
    k.box('blade', (.062, .17, .06), N @ T((0, .025, .008)), .016, seg=4)
    k.box('sign_blue', (.0635, .09, .011), N @ T((0, .04, .012)), .001)
    p.vent(N @ T((0, .111, .01)) @ R(math.pi, 4, 'Z'), .036, .034)
    k.cyl('metal', .002, .002, .03, N @ T((.014, .08, .036)), 6)
    k.box('metal', (.02, .003, .003), N @ T((.014, .08, .066)))
    k.lathe('beacon', [(.006, 0), (.007, .006), (.004, .012), (0, .013)], N @ T((-.012, .07, .037)), 12)
    k.lathe('steel', [(.024, 0), (.024, .014)], N @ T((0, -.058, .008)) @ R(math.pi / 2, 4, 'X'), 20)
    # rotor
    hub = Vector((x, y - .09, z0 + h + .008))
    k.node(f'rotor_{i}', hub)
    H = T(hub)
    k.lathe('blade', [(.026, -.018), (.029, .0), (.027, .014), (.018, .029), (.007, .037), (0, .038)], H @ R(math.pi / 2, 4, 'X'), 24)
    L = .44

    def surf(u, v):
        """Twisted aerofoil: v along the blade, u around the section."""
        t = 6.2832 * u
        root = max(0, 1 - v * 9)
        chord = (.030 * (1 - root) + .017 * root) * (1.35 - 1.12 * v) if v < .985 else .004
        thick = chord * (.17 * (1 - root) + 1. * root)
        tw = .42 * (1 - v) ** 1.6 + .04
        cx, cy = math.cos(t) * chord * .5 + chord * .12 * (1 - root), math.sin(t) * thick * .5
        r = .02 + v * L
        return cx * math.cos(tw) - cy * math.sin(tw), -(cx * math.sin(tw) + cy * math.cos(tw)) - .012 * v * v, r

    for b in range(3):
        A = H @ R(b * 2.0944 + i * .7, 4, 'Y')
        k.grid('blade', 12, 26, surf, A)
        k.lathe('steel', [(.0125, .012), (.0125, .026)], A, 14)
    k.node()

# transformer kiosk, cable trench markers, plants
K = T((.3, -.1, Z))
k.box('concrete', (.13, .1, .014), K @ T((0, 0, .004)), .003)
k.box('green', (.11, .08, .085), K @ T((0, 0, .053)), .004, tint=.8)
k.box('metal', (.125, .095, .008), K @ T((0, 0, .099)), .002)
for s in (-1, 1):
    k.box('green', (.048, .003, .068), K @ T((s * .026, -.041, .052)), .001, tint=.92)
    k.box('metal', (.003, .005, .012), K @ T((s * .006, -.044, .052)))
p.vent(K @ T((.056, 0, .06)) @ R(math.pi / 2, 4, 'Z'), .05, .03)
for x, y, s in ((-.77, -.1, .035), (-.7, -.14, .02), (.76, -.13, .03), (.8, .1, .045), (-.27, .47, .04), (-.2, .5, .025), (.3, .5, .035), (-.36, -.15, .022)):
    p.rock(x, y, s)
for x, y, s in ((-.78, .05, .04), (.75, .53, .045), (-.05, .5, .05), (.05, .53, .04), (-.8, .52, .04)):
    p.bush(x, y, s)
# heather
for _ in range(34):
    x, y = rnd.uniform(-.8, .8), rnd.uniform(-.2, .56)
    if abs(y + .02) < .1 and abs(x) < .3 or mound(x, y) > .02:
        continue
    for _ in range(5):
        k.blob('flower', .004 + rnd.random() * .005, T((x + rnd.gauss(0, .012), y + rnd.gauss(0, .012), Z + .006 + mound(x, y))), 1, .6, 4, tint=(.5 + rnd.random() * .14, .3, .5 + rnd.random() * .1))
p.blades(900, lambda x, y: mound(x, y) < .012)
k.export(sys.argv[1])
