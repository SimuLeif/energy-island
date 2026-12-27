"""Housing station: a small Åland village. Run: python housing.py out.glb"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import Kit, Matrix, R, T  # noqa: E402
from parts import Z, parts  # noqa: E402

k = Kit(seed=4)
rnd = k.rnd
p = parts(k)
facade, window, door, roof, walls, chimney, porch_steps = p.facade, p.window, p.door, p.roof, p.walls, p.chimney, p.porch_steps
picket, tree, leaf_tint, path = p.picket, p.tree, p.leaf_tint, p.path
for n, c in [('flag_blue', '#1f5fae'), ('flag_yellow', '#ffc72c'), ('flag_red', '#d0342c')]:
    k.material(n, c, .8, ao=False)

p.plot()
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
for a, b in ((-.835, -.61), (-.51, -.05), (.05, .47), (.57, .835)):
    picket(a, b, -.2)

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
