"""Factory: brick halls with saw-tooth roof. Lights: window_0..3, `glow` (furnace light inside).
Moving parts: gear_0..2 behind the big window, fan_0..1 on the roof."""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402, F401
from parts import Z, parts  # noqa: E402

k = Kit(seed=41)
rnd = k.rnd
p = parts(k, 4)
k.material('glow', '#4a2a18', .8, ao=False)
k.material('cog', '#d9a441', .45, .5)
k.material('truck', '#2f7de1', .4)
p.plot()
p.slab(-.84, .84, -.2, .07)


def brick_wall(M, w, h, tint=1.):
    """Wall along x, outward -y, with courses and piers."""
    k.box('brick', (w, .012, h), M @ T((0, .006, h / 2)), tint=.86 * tint, cuts=10)
    rows = round(h / .016)
    for j in range(rows):
        n = max(2, round(w / .045))
        off = .5 if j % 2 else 0
        for i in range(n + (1 if off else 0)):
            x0 = max(-w / 2, -w / 2 + (i - off) * w / n)
            x1 = min(w / 2, -w / 2 + (i - off + 1) * w / n)
            if x1 - x0 > .004:
                k.box('brick', (x1 - x0 - .002, .004, h / rows - .002), M @ T(((x0 + x1) / 2, -.001, (j + .5) * h / rows)), 0, tint * k.jitter(.1))


def pier(M, x, h):
    k.box('brick', (.026, .016, h), M @ T((x, -.006, h / 2)), .001, .82, cuts=6)
    k.box('concrete', (.032, .022, .01), M @ T((x, -.006, h + .004)), .001)


def factory_window(M, x, z, w, h, g, nx=3, ny=3):
    W = M @ T((x, 0, z))
    k.box(f'window_{g}', (w, .003, h), W @ T((0, -.0045, 0)))
    k.box('concrete', (w + .02, .02, .01), W @ T((0, -.008, -h / 2 - .005)), .001)
    k.box('concrete', (w + .02, .012, .012), W @ T((0, -.006, h / 2 + .006)), .001)
    for i in range(nx + 1):
        k.box('metal', (.0035, .006, h), W @ T((-w / 2 + w * i / nx, -.007, 0)))
    for j in range(ny + 1):
        k.box('metal', (w, .006, .0035), W @ T((0, -.007, -h / 2 + h * j / ny)))


# --- main hall with saw-tooth roof
hw, hd, hh = 1.02, .42, .25
H = T((-.27, .33, Z))
for side, l in (('front', hw), ('right', hd), ('back', hw), ('left', hd)):
    F = p.facade(H, hw, hd, side)
    brick_wall(F, l, hh)
    k.box('concrete', (l + .01, .018, .022), F @ T((0, -.004, .009)), .002)
    k.box('concrete', (l + .014, .02, .012), F @ T((0, -.003, hh + .004)), .002)
    if side != 'front':
        for i in range(max(2, round(l / .2))):
            n = max(2, round(l / .2))
            factory_window(F, -l / 2 + l * (i + .5) / n, .135, .11, .12, i % 4)
teeth = 5
tw = hw / teeth
for i in range(teeth):
    M = H @ T((-hw / 2 + tw * i, 0, hh + .008))
    k.prism('brick', [(0, 0), (tw, 0), (tw - .012, .125), (tw - .022, .125)], hd - .01, M, cuts=1, tint=.8)
    a = math.atan2(.125, tw - .022)
    L = math.hypot(.125, tw - .022)
    k.box('metal', (L, hd + .02, .008), M @ T(((tw - .022) / 2, 0, .066)) @ R(-a, 4, 'Y'), .001, cuts=6)
    for j in range(12):
        k.box('metal', (L, .0035, .006), M @ T(((tw - .022) / 2, -hd / 2 + hd * (j + .5) / 12, .072)) @ R(-a, 4, 'Y'), 0, 1.15)
    G = M @ T((tw - .004, 0, .062)) @ R(-.1, 4, 'Y')
    k.box(f'window_{i % 4}', (.003, hd - .05, .092), G)
    for j in range(8):
        k.box('metal', (.007, .0035, .1), G @ T((0, -hd / 2 + .025 + (hd - .05) * j / 7, 0)))
    k.box('metal', (.016, hd + .02, .008), G @ T((-.004, 0, .055)), .001)

# --- front: big machine window with turning gears, smaller windows, gate
F = p.facade(H, hw, hd, 'front')
bx, bw, bh = -.17, .4, .17
B = F @ T((bx, 0, .125))
k.box('rubber', (bw, .004, bh), B @ T((0, -.004, 0)))
k.box('glow', (bw, .003, bh * .55), B @ T((0, -.0065, -bh * .2)))
for s in (-1, 1):
    k.box('concrete', (.016, .034, bh + .03), B @ T((s * (bw / 2 + .008), -.016, 0)), .002)
k.box('concrete', (bw + .05, .036, .016), B @ T((0, -.017, bh / 2 + .01)), .002)
k.box('concrete', (bw + .05, .04, .014), B @ T((0, -.018, -bh / 2 - .008)), .002)


def gear(name, x, z, r, teeth_):
    c = B @ Vector((x, -.02, z))
    k.node(name, tuple(c))
    M = T(c) @ R(math.pi / 2, 4, 'X')
    k.lathe('cog', [(r * .82, -.006), (r * .82, .006), (r * .62, .006), (r * .6, .002), (r * .3, .002), (r * .28, .009), (0, .009)], M, 40)
    for i in range(teeth_):
        k.box('cog', (r * .24, 2.6 * r / teeth_, .011), M @ R(i / teeth_ * 6.2832, 4, 'Z') @ T((r * .9, 0, 0)), .0012, k.jitter(.05))
    for i in range(5):
        k.cyl('rubber', r * .09, r * .09, .008, M @ R(i / 5 * 6.2832, 4, 'Z') @ T((r * .46, 0, 0)), 12)
    k.node()


gear('gear_0', -.115, -.004, .066, 16)
gear('gear_1', -.004, .018, .049, 12)
gear('gear_2', .092, -.012, .058, 14)
for i in range(1, 5):
    k.box('metal', (.004, .006, bh), B @ T((-bw / 2 + bw * i / 5, -.034, 0)))
k.box('metal', (bw, .006, .004), B @ T((0, -.034, .02)))
for x, g in ((-.445, 1), (.115, 2), (.24, 3)):
    factory_window(F, x, .14, .1, .13, g)
gx = .4
k.box('concrete', (.17, .02, .2), F @ T((gx, -.004, .1)), .002)
for j in range(9):  # roller gate
    k.box('steel', (.14, .01, .019), F @ T((gx, -.014, .015 + j * .0195)), .003, k.jitter(.04))
for i in range(5):  # hazard stripes
    for s in (-1, 1):
        k.box('orange' if i % 2 else 'rubber', (.011, .004, .034), F @ T((gx + s * .078, -.0155, .02 + i * .036)), 0)
for x in (-.51, -.385, .06, .175, .3, .505):
    pier(F, x, hh)

# --- chimneys, fans, tanks
for x, y, h in ((.36, .47, .78), (.5, .47, .62)):
    Q = T((x, y, Z))
    k.box('brick', (.12, .12, .1), Q @ T((0, 0, .05)), .003, .8, cuts=3)
    prof = [(.047, .1)]
    for i in range(1, 25):
        f = i / 24
        prof += [(.047 - .016 * f + .0012 * (i % 2), .1 + (h - .1) * f)]
    k.lathe('brick', prof, Q, 24, lambda c: k.jitter(.08))
    k.lathe('concrete', [(.035, h - .012), (.038, h - .006), (.038, h + .008), (.026, h + .008), (.024, h - .03)], Q, 24)
    k.lathe('red', [(.036, h - .1), (.0355, h - .06)], Q, 24)
for i, x in enumerate((-.66, -.24)):
    c = Vector((x, .33, Z + hh + .15))
    k.lathe('steel', [(.034, -.05), (.034, .008), (.030, .008), (.030, -.01)], T(c), 24)
    k.node(f'fan_{i}', tuple(c + Vector((0, 0, .002))))
    for b in range(5):
        k.box('rubber', (.027, .013, .002), T(c + Vector((0, 0, .002))) @ R(b * 1.2566, 4, 'Z') @ T((.015, 0, 0)) @ R(.5, 4, 'X'), .0004)
    k.cyl('metal', .006, .006, .006, T(c), 10)
    k.node()
for i, (x, y, h) in enumerate(((.68, .43, .3), (.68, .24, .24))):
    V = T((x, y, Z))
    k.lathe('concrete', [(.092, 0), (.092, .014), (0, .014)], V, 32)
    k.lathe('steel', [(.08, .014), (.08, h), (.074, h + .014), (.04, h + .032), (0, h + .036)], V, 40)
    for z in (.33, .66):
        k.lathe('steel', [(.0815, h * z), (.0815, h * z + .006)], V, 40, .8)
    k.box('orange', (.004, .06, .05), V @ T((-.0805, 0, h * .5)), .001)
k.tube('steel', [(.6, .43, Z + .08), (.45, .43, Z + .08), (.38, .43, Z + .09), (.24, .42, Z + .1)], .011, 12)
k.tube('orange', [(.68, .32, Z + .2), (.68, .36, Z + .2)], .009, 10)
k.tube('steel', [(.68, .33, Z + .27), (.68, .28, Z + .285), (.66, .24, Z + .285)], .007, 10)

# --- truck, pallets, plants, lamps
V = T((.33, -.1, Z + .008)) @ R(-.12, 4, 'Z')
k.box('truck', (.055, .066, .066), V @ T((.105, 0, .05)), .008, seg=2)
k.box('rubber', (.006, .054, .024), V @ T((.132, 0, .062)), .002)
for s in (-1, 1):
    k.box('rubber', (.026, .003, .022), V @ T((.108, s * .033, .062)), .001)
    k.box('lamp', (.003, .012, .007), V @ T((.1335, s * .022, .032)))
k.box('panel', (.17, .068, .078), V @ T((-.012, 0, .062)), .003)
k.box('sign_blue', (.171, .069, .012), V @ T((-.012, 0, .04)), .001)
k.box('rubber', (.24, .04, .012), V @ T((.02, 0, .018)), .002)
for x in (.1, .0, -.06):
    for s in (-1, 1):
        k.cyl('rubber', .014, .014, .013, V @ T((x, s * .029 + .0065, .014)) @ R(math.pi / 2, 4, 'X'), 16)
        k.cyl('steel', .006, .006, .015, V @ T((x, s * .03 + .0075, .014)) @ R(math.pi / 2, 4, 'X'), 10)
for x, y, c, n in ((-.72, -.1, 'wood', 3), (-.62, -.06, 'orange', 2), (-.68, -.02, 'wood', 1), (.62, -.03, 'wood', 2)):
    for i in range(n):
        k.box(c, (.056, .05, .036), T((x, y, Z + .03 + i * .04)) @ R(rnd.random() * .2, 4, 'Z'), .002, k.jitter(.08))
        for j in range(3):
            k.box('wood', (.06, .01, .004), T((x, y - .02 + j * .02, Z + .011 + i * .04)), 0, .8)
for x in (-.46, .1, .74):
    p.lamp_post(x, -.17, .22)
for x, y, s in ((.8, .56, .04), (.79, .1, .035), (.6, .56, .035), (-.82, .1, .03)):
    p.bush(x, y, s)
p.blades(400, lambda x, y: y > .1 and (x > .3 or y > .55))
k.export(sys.argv[1])
