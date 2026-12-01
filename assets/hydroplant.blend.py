"""Energy Island hydro plant, authored in Blender units matching the game's station pad.

Run: blender -b -t 2 --python assets/hydroplant.blend.py
Exports dist/models/hydroplant.glb and a separate render for visual review.
"""
import bpy
import math
import os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT = os.path.join(ROOT, "dist", "models")
os.makedirs(OUTPUT, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)


def material(name, color, roughness=0.7, metallic=0.0, emission=None, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, alpha)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, alpha)
    p.inputs["Roughness"].default_value = roughness
    p.inputs["Metallic"].default_value = metallic
    if emission:
        p.inputs["Emission Color"].default_value = (*emission[0], 1)
        p.inputs["Emission Strength"].default_value = emission[1]
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
        m.use_transparency_overlap = False
    return m


concrete = material("Warm fine concrete", (.48, .53, .52), .83)
concrete_edge = material("Concrete edge / pale aggregate", (.68, .71, .68), .87)
cream = material("Warm ceramic white", (.77, .78, .68), .67)
ivory = material("Roof fascia ivory", (.84, .82, .72), .66)
dark = material("Blue charcoal steel", (.045, .13, .17), .49, .48)
steel = material("Brushed galvanised steel", (.35, .45, .48), .38, .69)
blue = material("Turbine enamel blue", (.028, .31, .43), .31, .46)
bright_blue = material("Turbine highlight cyan", (.09, .59, .68), .29, .35)
glass = material("Blue glass", (.15, .43, .48), .18, .08, alpha=.38)
water = material("Deep water", (.045, .37, .49), .25, .13, alpha=.82)
foam = material("Water foam", (.59, .87, .86), .36, .04, emission=((.05, .16, .16), .15))
amber = material("Power status amber", (.8, .49, .14), .3, emission=((.85, .39, .04), 1.1))
rubber = material("Pipe seals", (.045, .073, .081), .83)

root = bpy.data.objects.new("hydroplant", None)
bpy.context.collection.objects.link(root)
# Game coordinates use Y as up; Blender uses Z. This parent transform also
# cancels Blender's Z-up to glTF Y-up export conversion.
root.rotation_euler[0] = math.pi / 2
asset_objects = [root]


def own(obj, mat, name):
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = root
    asset_objects.append(obj)
    return obj


def block(name, center, dimensions, mat, bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = own(bpy.context.object, mat, name)
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = obj.modifiers.new("Cast edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.affect = "EDGES"
        obj.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")
    return obj


def cylinder(name, center, radius, depth, mat, vertices=32, axis="Z", bevel=.012):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=center)
    obj = own(bpy.context.object, mat, name)
    if axis == "X":
        obj.rotation_euler[1] = math.pi / 2
    elif axis == "Y":
        obj.rotation_euler[0] = math.pi / 2
    if bevel:
        b = obj.modifiers.new("Machined edge", "BEVEL")
        b.width = bevel
        b.segments = 2
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")
    return obj


def torus(name, center, major, minor, mat, axis="Z"):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=10, location=center)
    obj = own(bpy.context.object, mat, name)
    if axis == "Y":
        obj.rotation_euler[0] = math.pi / 2
    elif axis == "X":
        obj.rotation_euler[1] = math.pi / 2
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def pipe(name, points, radius, mat, bevel=0.0):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 14
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for p, co in zip(spline.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = root
    asset_objects.append(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj.select_set(False)
    return obj


def panel(name, points, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], [(0, 1, 2, 3)])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return own(obj, mat, name)


# Small modern river station, designed to sit on the existing 3.35 x 3.05 m base.
# Water runs from the back of the model toward the player, along its left side.
block("Flume stone floor", (-.78, .245, -.20), (1.36, .12, 2.34), concrete, .04)
block("Left flume wall", (-1.42, .45, -.18), (.15, .52, 2.38), concrete_edge, .035)
block("Right flume wall", (-.17, .45, -.18), (.15, .52, 2.38), concrete_edge, .035)
block("Left coping", (-1.42, .73, -.18), (.21, .06, 2.42), ivory, .015)
block("Right coping", (-.17, .73, -.18), (.21, .06, 2.42), ivory, .015)
block("Water upstream", (-.79, .38, -.81), (1.08, .035, .95), water, .005)

# Upstream intake dam and two slim sliding gates.
block("Intake dam", (-.79, .89, -1.29), (1.48, 1.15, .25), concrete, .035)
for x in (-1.11, -.47):
    block("Intake dark slot", (x, .66, -1.14), (.48, .62, .025), dark, .012)
    for i in range(4):
        block("Fine intake grille", (x - .16 + i * .107, .66, -1.112), (.017, .60, .022), steel, .005)
    block("Gate steel top", (x, 1.03, -1.1), (.54, .055, .07), steel, .006)
block("Dam cap", (-.79, 1.50, -1.28), (1.57, .15, .4), ivory, .018)
for x in (-1.45, -.15):
    block("Gate actuator pedestal", (x, 1.60, -1.29), (.12, .32, .14), steel, .014)

# Downstream water is sculpted rather than a perfectly flat blue plane.
N, K = 38, 9
verts, faces = [], []
for i in range(N):
    z = -1.00 + i * 2.05 / (N - 1)
    for j in range(K):
        x = -1.31 + j * 1.04 / (K - 1)
        y = .40 + .016 * math.sin(i * .9 + j * 1.4) + .009 * math.cos(j * 2.2 - i * .35)
        verts.append((x, y, z))
for i in range(N-1):
    for j in range(K-1):
        a = i*K+j
        faces.append((a, a+1, a+K+1, a+K))
mesh = bpy.data.meshes.new("Flowing river mesh")
mesh.from_pydata(verts, [], faces)
mesh.update()
surface = bpy.data.objects.new("Flowing water surface", mesh)
bpy.context.collection.objects.link(surface)
own(surface, water, "Flowing water surface")
for f in surface.data.polygons:
    f.use_smooth = True
for i in range(10):
    z = -.78 + i * .20
    x = -1.15 + (i % 3) * .29
    pipe("Foam glint", [(x, .429, z), (x + .085, .433, z + .045), (x + .15, .429, z + .03)], .009, foam)

# Penstock from intake to turbine. A few collars and clamps tell its scale.
pipe("Penstock main", [(-.28, .87, -.93), (.05, .87, -.91), (.27, .86, -.70), (.35, .86, -.39)], .18, steel)
for x, z in ((-.08, -.89), (.13, -.82)):
    torus("Penstock flanged collar", (x, .87, z), .18, .025, dark, "X")
block("Pipe support", (.23, .40, -.62), (.25, .37, .28), concrete_edge, .018)

# Machine house: enclosing walls with an open, glazed turbine bay facing the park.
block("Machine house floor", (.84, .28, -.17), (1.54, .14, 2.04), concrete_edge, .028)
block("Rear ceramic wall", (.84, .93, -1.14), (1.55, 1.28, .13), cream, .026)
block("Right ceramic wall", (1.54, .93, -.24), (.13, 1.28, 1.86), cream, .026)
block("Inner left wall above pipe", (.13, 1.34, -.28), (.12, .49, 1.56), cream, .018)
block("Roof soffit", (.82, 1.63, -.18), (1.72, .10, 2.17), dark, .025)
roof = block("Low standing seam roof", (.82, 1.75, -.18), (1.85, .14, 2.29), ivory, .026)
roof.rotation_euler[0] = -.055
for x in (.24, .65, 1.06, 1.47):
    strip = block("Roof seam", (x, 1.84, -.18), (.018, .015, 2.19), steel, .003)
    strip.rotation_euler[0] = -.055
block("Slim front canopy", (.84, 1.60, 1.06), (1.76, .10, .25), ivory, .018)

# The visible turbine is a generator housing with a single glass facade.
cylinder("Generator casing", (.87, .91, -.30), .43, .70, blue, 48, "Z", .018)
for z in (-.57, -.27, .05):
    torus("Cast casing rib", (.87, .91, z), .42, .025, dark)
cylinder("Generator front plate", (.87, .91, .08), .34, .06, steel, 48)
torus("Front circular bezel", (.87, .91, .12), .32, .035, bright_blue)
cylinder("Rotor dark opening", (.87, .91, .158), .265, .022, dark, 48)

# Named rotating mesh; Three.js can animate this child without rotating its casing.
rotor = bpy.data.objects.new("turbine_rotor", None)
bpy.context.collection.objects.link(rotor)
rotor.location = (.87, .91, .19)
rotor.parent = root
asset_objects.append(rotor)
for i in range(8):
    angle = i * math.tau / 8
    blade = block("Impeller blade", (0, 0, 0), (.23, .072, .035), bright_blue, .012)
    blade.parent = rotor
    blade.location = (math.cos(angle) * .14, math.sin(angle) * .14, .012)
    blade.rotation_euler[2] = angle + .44
cylinder("Rotor shaft end", (.87, .91, .22), .083, .075, steel, 32)
for x in (.28, 1.43):
    block("Turbine glazing upright", (x, .99, .83), (.045, 1.24, .05), dark, .006)
block("Turbine glazing sill", (.86, .37, .83), (1.22, .055, .055), dark, .007)
block("Turbine glazing lintel", (.86, 1.61, .83), (1.22, .06, .055), dark, .007)
panel("Glass over machinery", [(.30, .40, .84), (1.41, .40, .84), (1.41, 1.57, .84), (.30, 1.57, .84)], glass)

# Architecture scale cues and maintenance details.
block("Rear access door", (1.535, .81, -.74), (.022, .90, .46), dark, .006)
block("Door pull", (1.559, .82, -.59), (.026, .18, .025), steel, .004)
for z in (-.68, -.37, -.06, .25):
    block("Vent grille line", (1.614, 1.28, z), (.018, .014, .20), dark, .004)
block("Equipment enclosure", (1.29, .51, .43), (.36, .40, .32), steel, .02)
block("Equipment enclosure fascia", (1.28, .56, .602), (.31, .24, .012), dark, .003)
for x in (1.20, 1.28, 1.36):
    block("Status LED", (x, .64, .612), (.035, .027, .012), amber if x == 1.20 else bright_blue, .004)
for x in (.24, 1.44):
    cylinder("Bollard", (x, .43, 1.10), .05, .42, dark, 16)
    cylinder("Bollard cap", (x, .66, 1.10), .067, .04, steel, 16)
for z in (-.74, -.34, .06):
    block("Walkway anti-slip bar", (1.61, .35, z), (.13, .013, .20), steel, .004)

# Apply the edge geometry for consistent GLB export and small runtime footprint.
bpy.context.view_layer.objects.active = None
for obj in asset_objects:
    if obj.type == "MESH":
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.select_all(action="DESELECT")
                obj.select_set(True)
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except RuntimeError:
                pass
        obj.select_set(False)

bpy.ops.object.select_all(action="DESELECT")
for obj in asset_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = root
bpy.ops.export_scene.gltf(filepath=os.path.join(OUTPUT, "hydroplant.glb"), export_format="GLB", use_selection=True, export_apply=False, export_yup=True)

# Preview is kept outside dist; the deployed game uses only the GLB model.
bpy.ops.object.select_all(action="DESELECT")
preview_ground = material("Preview grass", (.29, .45, .27))
block("Preview pedestal", (0, .03, 0), (3.45, .20, 3.20), concrete_edge, .07)
block("Preview ground", (0, -.11, 0), (200, .10, 200), preview_ground, 0)
for o in bpy.context.selected_objects:
    o.select_set(False)
world = bpy.context.scene.world
world.color = (.35, .48, .58)
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (.46, .63, .74, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = .55

def area_light(name, location, power, size):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.shape = "DISK"
    light.size = size
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector((0, 0, .5)) - obj.location).to_track_quat("-Z", "Y").to_euler()

area_light("Sunlight broad", (-4, 6, 5), 680, 5)
area_light("Sky fill", (3, -3, 4), 250, 5)
camera_data = bpy.data.cameras.new("Art review camera")
camera = bpy.data.objects.new("Art review camera", camera_data)
bpy.context.collection.objects.link(camera)
camera.location = (4.3, -5.8, 3.05)
camera.rotation_euler = (Vector((0, .1, .85)) - camera.location).to_track_quat("-Z", "Y").to_euler()
camera_data.type = "ORTHO"
camera_data.ortho_scale = 4.8
bpy.context.scene.camera = camera
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = False
scene.render.resolution_x = 1100
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(ROOT, "assets", "hydroplant-review.png")
bpy.ops.render.render(write_still=True)
