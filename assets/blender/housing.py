"""Housing station: a small Åland village. Run: python housing.py out.glb"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T, Vector, noise  # noqa: E402

k = Kit(seed=4)
rnd = k.rnd
GROUPS = 6  # windows are split into groups that light up one after the other

for name, col, rough in [
    ('yellow', '#e3b750', .8), ('falu', '#94382c', .9), ('blue', '#7d9bb0', .8), ('trim', '#f4f1e9', .65),
    ('tile_red', '#b1543a', .75), ('tile_dark', '#4b4f55', .7), ('stone', '#a49b93', .95), ('brick', '#a9553f', .9),
    ('wood', '#9c7450', .85), ('door', '#3f6a5a', .6), ('metal', '#5b636b', .45), ('gravel', '#cdbd9d', 1.),
    ('grass', '#7ba551', 1.), ('leaf', '#6b9c48', .95), ('hedge', '#557f42', .95), ('bark', '#6d5644', .95),
    ('flower', '#ffffff', .8), ('curtain', '#fbf4e4', .9)]:
    k.material(name, col, rough)
for i in range(GROUPS):
    k.material(f'window_{i}', '#34434f', .12, .1, ao=False)
k.material('lamp', '#fff3d6', .4, ao=False)
for n, c in [('flag_blue', '#1f5fae'), ('flag_yellow', '#ffc72c'), ('flag_red', '#d0342c')]:
    k.material(n, c, .8, ao=False)
window_no = 0


def facade(H, w, d, side):
    """Matrix of a wall: x along the wall, -y outward, z up."""
    a, off = {'front': (0, d), 'right': (90, w), 'back': (180, d), 'left': (270, w)}[side]
    return H @ R(math.radians(a), 4, 'Z') @ T((0, -off / 2, 0))


def window(F, x, z, w=.062, h=.085, cross=True, group=None):
    global window_no
    g = window_no * 5 % GROUPS if group is None else group
    window_no += 1
    W = F @ T((x, 0, z))
    k.box(f'window_{g}', (w, .004, h), W @ T((0, -.003, 0)))
    t, dep = .009, .016
    for sx in (-1, 1):
        k.box('trim', (t, dep, h + 2 * t), W @ T((sx * (w + t) / 2, -dep / 2, 0)), .0015)
        k.box('curtain', (w * .2, .002, h * .96), W @ T((sx * w * .39, -.006, 0)))
    k.box('trim', (w + 3.4 * t, dep + .005, t * 1.2), W @ T((0, -dep / 2 - .001, (h + t) / 2)), .0015)
    k.box('trim', (w + 3.4 * t, dep + .012, t * .8), W @ T((0, -dep / 2 - .004, -(h + t) / 2)), .0015)
    k.box('trim', (.0045, .009, h), W @ T((0, -.007, 0)))
    if cross:
        k.box('trim', (w, .009, .004), W @ T((0, -.007, h * .18)))


def door(F, x, z, mat='door', w=.07, h=.145):
    D = F @ T((x, 0, z + h / 2))
    k.box(mat, (w, .008, h), D @ T((0, -.004, 0)), .001)
    for zz, hh in ((-.035, .045), (.03, .05)):
        k.box(mat, (w * .62, .004, hh), D @ T((0, -.009, zz)), .0015, tint=.8)
    for sx in (-1, 1):
        k.box('trim', (.01, .016, h + .008), D @ T((sx * (w / 2 + .005), -.008, 0)), .0015)
    k.box('trim', (w + .032, .02, .012), D @ T((0, -.01, h / 2 + .007)), .0015)
    k.box('metal', (.004, .008, .012), D @ T((w * .36, -.012, -.005)), .001)


def slope(H, mat, length, run, rise, z0, over=.03, side=1):
    """One tiled roof slope. The ridge runs along local y, the slope falls along x."""
    L = math.hypot(run, rise)
    ux, uz = run / L, -rise / L
    total = L + over
    rows, waves = max(5, round(total / .034)), round(length / .023)
    tones = [[k.jitter(.13) for _ in range(waves + 1)] for _ in range(rows)]

    def surf(u, v):
        s = v * total
        frac = (v * rows) % 1 if v < 1 else 1
        lift = .010 + .0065 * frac + .0055 * abs(math.sin(math.pi * u * waves)) ** .8
        return (side * (s * ux + lift * -uz), (u - .5) * length, z0 + s * uz + lift * ux)

    # rows with a small step between them: two samples close to each row edge
    vs = []
    for r in range(rows):
        vs += [r / rows + 1e-5, (r + .97) / rows]
    b_n = waves * 4

    def fn(u, v):
        return surf(u, vs[min(len(vs) - 1, round(v * (len(vs) - 1)))])

    def tint(co):
        loc = H.inverted() @ co
        u = min(.999, max(0, loc.y / length + .5))
        r = min(rows - 1, max(0, int(abs(loc.x) / (total * ux) * rows)))
        return tones[r][int(u * waves)]
    k.grid(mat, b_n, len(vs) - 1, fn, H @ (Matrix.Scale(1, 4)), tint)
    # boards under the tiles
    ang = math.atan2(rise, run)
    C = H @ T((side * total * ux / 2, 0, z0 + total * uz / 2)) @ R(side * ang, 4, 'Y')
    k.box('trim', (total, length - .004, .012), C, .001, tint=.93, cuts=6)


def roof(H, mat, w, length, rise, z0, over=.032, gable=.03):
    """Gable roof with the ridge along local y; w is the span along x."""
    run = w / 2
    full = length + 2 * gable
    L = math.hypot(run, rise)
    for side in (1, -1):
        slope(H, mat, full, run, rise, z0 + rise, over, side)
        ang = math.atan2(rise, run)
        total = L + over
        for sy in (-1, 1):  # white barge boards
            C = H @ T((side * total * run / L / 2, sy * (full / 2 + .004), z0 + rise - total * rise / L / 2 + .002)) @ R(side * ang, 4, 'Y')
            k.box('trim', (total + .012, .009, .03), C, .0015, cuts=5)
        # gutter and downpipe
        gx, gz = total * run / L + .006, z0 + rise - total * rise / L - .002
        k.cyl('metal', .0065, .0065, full, H @ T((side * gx, full / 2, gz)) @ R(math.pi / 2, 4, 'X'), 8)
        k.cyl('metal', .0035, .0035, gz - .03, H @ T((side * (w / 2 + .006), -length / 2 + .012, .03)), 6)
    n = round(full / .034)
    for i in range(n):  # ridge tiles
        k.cyl(mat, .0125, .0145, full / n + .003, H @ T((0, -full / 2 + full * i / n, z0 + rise + .005)) @ R(-math.pi / 2, 4, 'X'), 10, k.jitter(.12))


def walls(H, mat, w, d, h, rise, style, gable_axis='y'):
    """House body. Gables face ±y (gable_axis 'y') or ±x."""
    span, length = (w, d) if gable_axis == 'y' else (d, w)
    G = H if gable_axis == 'y' else H @ R(math.pi / 2, 4, 'Z')
    k.prism(mat, [(-span / 2, 0), (span / 2, 0), (span / 2, h), (0, h + rise), (-span / 2, h)], length, G, cuts=4)
    for side in ('front', 'right', 'back', 'left'):
        a = {'front': 0, 'right': 90, 'back': 180, 'left': 270}[side]
        is_gable = side in ('front', 'back')
        fw = span if is_gable else length
        off = length if is_gable else span
        F = G @ R(math.radians(a), 4, 'Z') @ T((0, -off / 2, 0))
        top = (lambda x: h + rise * (1 - abs(x) / (span / 2))) if is_gable else (lambda x: h)
        if style == 'batten':
            n = round(fw / .021)
            for i in range(1, n):
                x = -fw / 2 + fw * i / n
                k.box(mat, (.006, .005, top(x)), F @ T((x, -.002, top(x) / 2)), tint=k.jitter(.05), cuts=4)
        else:  # clapboard
            step = .019
            z = 0
            while z < h + (rise if is_gable else 0) - .012:
                half = fw / 2 if z < h else fw / 2 * (1 - (z + step - h) / rise)
                if half > .01:
                    k.box(mat, (2 * half, .006, step * .96), F @ T((0, -.0015, z + step / 2)) @ R(math.radians(-9), 4, 'X'), tint=k.jitter(.045), cuts=8)
                z += step
    for sx in (-1, 1):  # white corner boards
        for sy in (-1, 1):
            k.box('trim', (.02, .02, h), H @ T((sx * (w / 2 - .005), sy * (d / 2 - .005), h / 2)), .002, cuts=5)
    # granite foundation in separate stones
    for side, length_, off in (('front', w, d), ('back', w, d), ('left', d, w), ('right', d, w)):
        F = facade(H, w, d, side)
        n = round(length_ / .06)
        for i in range(n):
            k.box('stone', (length_ / n - .002, .02, .03), F @ T((-length_ / 2 + length_ * (i + .5) / n, -.001, .012)), .004, k.jitter(.14))


def chimney(H, x, y, z, h=.13):
    n = round(h / .012)
    for i in range(n):
        s = .046 if i < n - 2 else .056
        for sx in (-1, 1):
            k.box('brick', (s / 2 - .001, s, .011), H @ T((x + sx * s / 4, y, z + i * .012)), .001, k.jitter(.16))
    k.box('metal', (.05, .05, .006), H @ T((x, y, z + h + .012)), .001)


def porch_steps(F, x, n=2, w=.12):
    for i in range(n):
        k.box('stone', (w - i * .016, .04, .016), F @ T((x, -.075 + i * .03 - .01, .006 + i * .014)), .004, k.jitter(.1))


Z = .032  # top of the ground

# ----------------------------------------------------------------- ground
def ground(u, v):
    x, y = -.86 + 1.72 * u, -.235 + .85 * v
    e = min(u, 1 - u, v * .5, (1 - v) * .5) * 14
    return x, y, Z - .012 * max(0, 1 - e) + .004 * noise.noise(Vector((x * 9, y * 9, 0)))


k.grid('grass', 96, 48, ground, tint=lambda c: 1 + .16 * noise.noise(Vector((c.x * 7, c.y * 7, 3))) - .08)
i = 0
for length, axis, pos in ((1.72, 'x', -.24), (1.72, 'x', .62), (.86, 'y', -.865), (.86, 'y', .865)):
    n = round(length / .095)
    for i in range(n):  # granite kerb around the plot
        p = -length / 2 + length * (i + .5) / n
        M = T((p, pos, .018)) if axis == 'x' else T((pos, p + .19, .018)) @ R(math.pi / 2, 4, 'Z')
        k.box('stone', (length / n - .004, .034, .044 + rnd.random() * .005), M, .006, k.jitter(.14), seg=2)


def path(pts, w):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        M = T((x0, y0, Z)) @ R(math.atan2(y1 - y0, x1 - x0), 4, 'Z')
        k.grid('gravel', max(4, int(L / .02)), 6, lambda u, v: (u * L, (v - .5) * w, .003 + .003 * math.sin(math.pi * v)), M,
               lambda c: 1 - .1 * rnd.random())
    for _ in range(int(60 * len(pts))):
        (x0, y0), (x1, y1) = pts[(j := rnd.randrange(len(pts) - 1))], pts[j + 1]
        q = rnd.random()
        nx, ny = -(y1 - y0), x1 - x0
        o = (rnd.random() - .5) * w * .95 / max(1e-6, math.hypot(nx, ny))
        k.blob('gravel', .003 + rnd.random() * .0025, T((x0 + (x1 - x0) * q + nx * o, y0 + (y1 - y0) * q + ny * o, Z + .005)), 1, .2, tint=k.jitter(.2))


path([(-.56, -.235), (-.56, .06)], .075)
path([(.0, -.235), (.0, .1)], .075)
path([(.52, -.235), (.52, .1)], .075)
path([(-.56, -.13), (.52, -.13)], .06)

# ----------------------------------------------------------------- house A: yellow, gable front, glass veranda
A = T((-.54, .29, Z))
w, d, h, rise = .40, .40, .34, .17
walls(A, 'yellow', w, d, h, rise, 'clap')
roof(A, 'tile_red', w, d, rise, h)
F = facade(A, w, d, 'front')
for x in (-.12, 0, .12):
    window(F, x, .265)
window(F, 0, .40, .05, .06, False)
for x in (-.145, .145):
    window(F, x, .105, .055)
for s in ('left', 'right'):
    S = facade(A, w, d, s)
    for x in (-.1, .06):
        for z in (.11, .265):
            window(S, x, z)
B = facade(A, w, d, 'back')
for x in (-.1, .1):
    for z in (.11, .265):
        window(B, x, z)
chimney(A, .07, .06, h + rise - .075)
# veranda
V = A @ T((0, -d / 2 - .055, 0))
k.box('trim', (.18, .11, .05), V @ T((0, 0, .025)), .003, cuts=4)
k.box('trim', (.19, .12, .014), V @ T((0, 0, .165)), .002)
for x in (-.085, -.045, .045, .085):
    k.box('trim', (.009, .009, .11), V @ T((x, -.05, .105)), .001)
for x in (-.085, .085):
    for y in (0, .045):
        k.box('trim', (.009, .009, .11), V @ T((x, y, .105)), .001)
for x in (-.065, .065):
    k.box('window_0', (.032, .003, .105), V @ T((x, -.05, .105)))
    k.box('trim', (.034, .006, .004), V @ T((x, -.05, .13)))
for x in (-.085, .085):
    k.box('window_0', (.003, .092, .105), V @ T((x, 0, .105)))
    k.box('trim', (.006, .092, .004), V @ T((x, 0, .13)))
door(V @ T((0, -.05, 0)), 0, .02, w=.066, h=.13)
roof(V @ T((0, .012, .168)), 'tile_red', .19, .105, .055, 0, .012, .012)
porch_steps(V, 0, 2, .11)

# ----------------------------------------------------------------- house B: Falu red cottage, eaves front, front gable
B0 = T((0, .33, Z))
w, d, h, rise = .46, .34, .23, .17
walls(B0, 'falu', w, d, h, rise, 'batten', 'x')
roof(B0 @ R(math.pi / 2, 4, 'Z'), 'tile_red', d, w, rise, h)
F = facade(B0, w, d, 'front')
for x in (-.155, .155):
    window(F, x, .13, .075, .09)
for s in ('left', 'right'):
    S = facade(B0, w, d, s)
    for x in (-.075, .075):
        window(S, x, .13)
    window(S, 0, .295, .055, .065)
B = facade(B0, w, d, 'back')
for x in (-.14, 0, .14):
    window(B, x, .13)
# front gable over the entrance
P = B0 @ T((0, -d / 2 + .02, 0))
k.prism('falu', [(-.085, .2), (.085, .2), (.085, .265), (0, .345), (-.085, .265)], .14, P, cuts=3)
for i in range(-3, 4):
    x = i * .023
    top = .345 - abs(x) * .94
    k.box('falu', (.006, .005, top - .2), P @ T((x, -.071, (top + .2) / 2)), tint=k.jitter(.05), cuts=3)
roof(P @ T((0, .03, 0)), 'tile_red', .17, .2, .08, .265, .014, .012)
window(P @ T((0, -.07, 0)), 0, .262, .05, .055)
door(F, 0, .012, 'door')
for x in (-.075, .075):
    k.box('trim', (.012, .012, .19), F @ T((x, -.055, .1)), .002, cuts=3)
    k.box('trim', (.008, .05, .008), F @ T((x, -.03, .085)), .001)
    for j in range(4):
        k.box('trim', (.004, .004, .06), F @ T((x, -.012 - j * .011, .05)))
k.box('trim', (.18, .075, .014), F @ T((0, -.035, .197)), .002)
k.box('wood', (.17, .075, .014), F @ T((0, -.036, .014)), .002)
porch_steps(F @ T((0, -.03, 0)), 0, 1, .12)
chimney(B0, -.1, 0, h + rise - .04, .12)

# ----------------------------------------------------------------- house C: grey-blue, gable front, dark roof
C = T((.55, .31, Z))
w, d, h, rise = .36, .40, .30, .2
walls(C, 'blue', w, d, h, rise, 'batten')
roof(C, 'tile_dark', w, d, rise, h)
F = facade(C, w, d, 'front')
for x in (-.085, .085):
    window(F, x, .245, .075, .085)
window(F, 0, .375, .055, .07)
window(F, .085, .105, .09, .09)
door(F, -.07, .012, 'wood')
for s in ('left', 'right'):
    S = facade(C, w, d, s)
    for x in (-.11, .04):
        for z in (.105, .235):
            window(S, x, z)
B = facade(C, w, d, 'back')
for x in (-.08, .08):
    for z in (.105, .245):
        window(B, x, z)
k.prism('tile_dark', [(-.065, 0), (.065, 0), (0, .035)], .07, F @ T((-.07, -.035, .17)), cuts=1)
for x in (-.12, -.02):
    k.box('trim', (.008, .055, .008), F @ T((x, -.028, .155)) @ R(.5, 4, 'X'), .001)
porch_steps(F, -.07, 2, .1)
chimney(C, -.06, .07, h + rise - .07)

# ----------------------------------------------------------------- garden
def picket(x0, x1, y):
    n = round((x1 - x0) / .024)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        k.prism('trim', [(-.0065, 0), (.0065, 0), (.0065, .062), (0, .071), (-.0065, .062)], .005, T((x, y, Z + .006)), tint=k.jitter(.04))
    for z in (.024, .054):
        k.box('trim', (x1 - x0, .005, .007), T(((x0 + x1) / 2, y + .005, Z + z)), cuts=10)
    for x in (x0, x1):
        k.box('trim', (.015, .015, .088), T((x, y, Z + .044)), .002)
        k.box('trim', (.02, .02, .005), T((x, y, Z + .09)), .0015)


for a, b in ((-.835, -.61), (-.51, -.05), (.05, .47), (.57, .835)):
    picket(a, b, -.2)

leaf_tint = lambda: tuple(v * k.jitter(.12) for v in (1.0, 1.0, .92))


def tree(x, y, h, r, fruit=False):
    k.cyl('bark', .013, .008, h, T((x, y, Z)), 8, cuts=3)
    for i in range(3):
        a = i * 2.1 + 1
        k.cyl('bark', .006, .003, r * .9, T((x, y, Z + h * .75)) @ R(a, 4, 'Z') @ R(.75, 4, 'Y'), 6)
    for i in range(15):
        a, q = i * 2.4, (i / 15) ** .5
        zz = (1 - (i / 15) ** 1.4) * r * 1.1
        k.blob('leaf', r * (.42 + rnd.random() * .14), T((x + math.cos(a) * r * .72 * q, y + math.sin(a) * r * .72 * q, Z + h + zz)), 2, .55, 3.0, leaf_tint())
    if fruit:
        for i in range(20):
            a, e = rnd.random() * 6.28, rnd.random() * 1.6 - .2
            k.blob('flower', .0065, T((x + math.cos(a) * math.cos(e) * r * 1.1, y + math.sin(a) * math.cos(e) * r * 1.1, Z + h + r * .45 + math.sin(e) * r * .95)), 1, 0, tint=(.75, .08, .04))


tree(-.275, .42, .20, .125)
tree(.285, .02, .13, .075, fruit=True)
tree(.79, .47, .17, .095)
for x, y, s in ((-.8, .1, .045), (-.79, .19, .05), (-.8, .29, .042), (-.33, .0, .032), (.3, .4, .05), (.36, .5, .055), (.8, .1, .045), (.79, .19, .04), (-.71, -.03, .03), (.69, -.0, .034)):
    k.blob('hedge', s, T((x, y, Z + s * .55)) @ Matrix.Diagonal((1.1, 1.1, .9, 1)), 2, .5, 3., leaf_tint())
cols = [(.95, .35, .45), (1, .8, .15), (.95, .95, .95), (.55, .4, .85)]
for bx, by, n, sx in ((-.7, -.155, 26, .1), (-.28, -.155, 40, .18), (.24, -.155, 34, .16), (.71, -.155, 22, .09), (-.17, .1, 18, .06), (.17, .1, 18, .06)):
    for _ in range(n):
        x, y, z = bx + (rnd.random() * 2 - 1) * sx, by + (rnd.random() - .5) * .04, .018 + rnd.random() * .02
        k.cyl('leaf', .0016, .001, z, T((x, y, Z)), 4)
        k.blob('flower', .0062, T((x, y, Z + z)), 1, .1, tint=rnd.choice(cols))
for _ in range(1500):  # grass blades
    x, y = rnd.uniform(-.84, .84), rnd.uniform(-.225, .6)
    if any(abs(x - px) < .05 for px in (-.56, 0, .52)) and y < .12 or abs(y + .13) < .036:
        continue
    k.cyl('grass', .0022, .0003, .012 + rnd.random() * .016, T((x, y, Z - .004)) @ R(rnd.random() * 6.28, 4, 'Z') @ R(rnd.random() * .5, 4, 'X'), 3, 1.05 + rnd.random() * .2)

# lamp posts
for x in (-.3, .3):
    k.cyl('metal', .008, .005, .2, T((x, -.09, Z)), 8)
    k.box('lamp', (.022, .022, .026), T((x, -.09, Z + .213)), .002)
    k.cyl('metal', .021, .003, .016, T((x, -.09, Z + .226)), 8)
# mailboxes
for i, m in enumerate(('yellow', 'falu', 'blue')):
    k.box(m, (.026, .034, .024), T((.1 + i * .031, -.215, Z + .072)), .003, seg=2)
k.box('wood', (.1, .012, .01), T((.13, -.21, Z + .055)), .001)
for x in (.095, .165):
    k.cyl('wood', .005, .005, .055, T((x, -.21, Z)), 6)

# flagpole with the Åland flag (26 x 17, cross 1.5 + 3 + 1.5)
fx, fy, fh = -.27, .12, .62
k.cyl('trim', .0065, .004, fh, T((fx, fy, Z)), 10)
k.blob('flag_yellow', .009, T((fx, fy, Z + fh + .006)), 2, 0)
U, us, vs = .0072, [0, 8, 9.5, 12.5, 14, 26], [0, 5.5, 7, 10, 11.5, 17]
for i in range(5):
    for j in range(5):
        red = i == 2 or j == 2
        yel = i in (1, 3) or j in (1, 3)
        mat = 'flag_red' if red else 'flag_yellow' if yel else 'flag_blue'
        n = max(1, round((us[i + 1] - us[i]) / 1.5))

        def cloth(u, v, i=i, j=j):
            x, z = us[i] + (us[i + 1] - us[i]) * u, vs[j] + (vs[j + 1] - vs[j]) * v
            return fx + .006 + x * U, fy + math.sin(x * .42 + z * .06) * .0055 * min(1, x / 6), Z + fh - .01 - (17 - z) * U - x * x * .00003
        k.grid(mat, n, 2, cloth)

k.export(sys.argv[1])
