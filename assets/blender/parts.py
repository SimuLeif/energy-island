"""Parts that several stations share: walls, windows, roofs, plots, plants.

`parts(k)` returns them bound to a Kit. Moved out of housing.py unchanged.
"""
import math
from types import SimpleNamespace

from kit import Matrix, R, T, Vector, noise

Z = .032  # top of the ground
PALETTE = [
    ('yellow', '#e3b750', .8), ('falu', '#94382c', .9), ('blue', '#7d9bb0', .8), ('trim', '#f4f1e9', .65),
    ('tile_red', '#b1543a', .75), ('tile_dark', '#4b4f55', .7), ('stone', '#a49b93', .95), ('brick', '#a9553f', .9),
    ('wood', '#9c7450', .85), ('door', '#3f6a5a', .6), ('metal', '#5b636b', .45), ('gravel', '#cdbd9d', 1.),
    ('grass', '#7ba551', 1.), ('leaf', '#6b9c48', .95), ('hedge', '#557f42', .95), ('bark', '#6d5644', .95),
    ('flower', '#ffffff', .8), ('curtain', '#fbf4e4', .9), ('concrete', '#c9c5bb', .95), ('steel', '#aab3ba', .4),
    ('panel', '#e9ebea', .55), ('orange', '#e8862c', .6), ('green', '#3f9d62', .6), ('red', '#d0382c', .6),
    ('rubber', '#2b2f33', .8), ('sign_blue', '#2f7de1', .5),
]


def parts(k, groups=6):
    rnd = k.rnd
    GROUPS = groups  # windows are split into groups that light up one after the other
    for name, col, rough in PALETTE:
        if name not in k.mats:
            k.material(name, col, rough, .35 if name in ('steel', 'metal') else 0.)
    for i in range(GROUPS):
        k.material(f'window_{i}', '#34434f', .12, .1, ao=False)
    k.material('lamp', '#fff3d6', .4, ao=False)
    state = SimpleNamespace(window_no=0)

    def facade(H, w, d, side):
        """Matrix of a wall: x along the wall, -y outward, z up."""
        a, off = {'front': (0, d), 'right': (90, w), 'back': (180, d), 'left': (270, w)}[side]
        return H @ R(math.radians(a), 4, 'Z') @ T((0, -off / 2, 0))


    def window(F, x, z, w=.062, h=.085, cross=True, group=None):
        g = state.window_no * 5 % GROUPS if group is None else group
        state.window_no += 1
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
        b_n = waves * 3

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
                    k.box(mat, (.006, .005, top(x)), F @ T((x, -.002, top(x) / 2)), tint=k.jitter(.05), cuts=2)
            else:  # clapboard
                step = .019
                z = 0
                while z < h + (rise if is_gable else 0) - .012:
                    half = fw / 2 if z < h else fw / 2 * (1 - (z + step - h) / rise)
                    if half > .01:
                        k.box(mat, (2 * half, .006, step * .96), F @ T((0, -.0015, z + step / 2)) @ R(math.radians(-9), 4, 'X'), tint=k.jitter(.045), cuts=4)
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

    def plot(bump=.004, mat='grass'):
        """Grass plot with a granite kerb; every station stands on one."""
        def ground(u, v):
            x, y = -.86 + 1.72 * u, -.235 + .85 * v
            e = min(u, 1 - u, v * .5, (1 - v) * .5) * 14
            return x, y, Z - .012 * max(0, 1 - e) + bump * noise.noise(Vector((x * 9, y * 9, 0)))


        k.grid(mat, 96, 48, ground, tint=lambda c: 1 + .16 * noise.noise(Vector((c.x * 7, c.y * 7, 3))) - .08)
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

    def bush(x, y, s, mat='hedge'):
        k.blob(mat, s, T((x, y, Z + s * .55)) @ Matrix.Diagonal((1.1, 1.1, .9, 1)), 2, .5, 3., leaf_tint())

    def rock(x, y, s):
        k.blob('stone', s, T((x, y, Z + s * .3)) @ R(rnd.random() * 6, 4, 'Z') @ Matrix.Diagonal((1.3, 1, .7, 1)), 2, .5, 1.6, tint=k.jitter(.14))

    def blades(n, keep=lambda x, y: True, mat='grass'):
        for _ in range(n):
            x, y = rnd.uniform(-.84, .84), rnd.uniform(-.225, .6)
            if keep(x, y):
                k.cyl(mat, .0022, .0003, .012 + rnd.random() * .016, T((x, y, Z - .004)) @ R(rnd.random() * 6.28, 4, 'Z') @ R(rnd.random() * .5, 4, 'X'), 3, 1.05 + rnd.random() * .2)

    def flowers(bx, by, n, sx, sy=.02):
        cols = [(.95, .35, .45), (1, .8, .15), (.95, .95, .95), (.55, .4, .85)]
        for _ in range(n):
            x, y, z = bx + (rnd.random() * 2 - 1) * sx, by + (rnd.random() * 2 - 1) * sy, .018 + rnd.random() * .02
            k.cyl('leaf', .0016, .001, z, T((x, y, Z)), 4)
            k.blob('flower', .0062, T((x, y, Z + z)), 1, .1, tint=rnd.choice(cols))

    def slab(x0, x1, y0, y1, h=.012, mat='concrete', n=None):
        """Paved ground in separate slabs."""
        nx = n or max(1, round((x1 - x0) / .11))
        ny = max(1, round((y1 - y0) / .11))
        w, d = (x1 - x0) / nx, (y1 - y0) / ny
        for i in range(nx):
            for j in range(ny):
                k.box(mat, (w - .003, d - .003, h), T((x0 + w * (i + .5), y0 + d * (j + .5), Z + h / 2 - .003)), .002, k.jitter(.045))

    def lamp_post(x, y, h=.2):
        k.cyl('metal', .008, .005, h, T((x, y, Z)), 8)
        k.box('lamp', (.022, .022, .026), T((x, y, Z + h + .013)), .002)
        k.cyl('metal', .021, .003, .016, T((x, y, Z + h + .026)), 8)

    def fence(x0, y0, x1, y1, h=.075):
        """Steel mesh fence."""
        L = math.hypot(x1 - x0, y1 - y0)
        M = T((x0, y0, Z)) @ R(math.atan2(y1 - y0, x1 - x0), 4, 'Z')
        n = max(1, round(L / .1))
        for i in range(n + 1):
            k.cyl('metal', .0035, .0035, h, M @ T((L * i / n, 0, 0)), 6)
        for z in (.012, h * .5, h - .006):
            k.box('steel', (L, .0016, .0022), M @ T((L / 2, 0, z)))
        for i in range(round(L / .014)):
            k.box('steel', (.0012, .0012, h - .016), M @ T((.007 + i * .014, 0, h / 2)))

    def vent(M, w, h, mat='metal', n=5):
        """Ventilation grille on a wall (x along, -y outward)."""
        k.box('rubber', (w, .004, h), M)
        for i in range(n):
            k.box(mat, (w * .94, .007, h / n * .45), M @ T((0, -.004, -h / 2 + h * (i + .5) / n)) @ R(.5, 4, 'X'))

    return SimpleNamespace(**{n: f for n, f in locals().items() if callable(f)})
