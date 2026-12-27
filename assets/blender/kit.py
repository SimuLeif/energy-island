"""Shared building kit for the station models (Blender Python, `pip install bpy`).

Units are "table units": the game scales models by 1.8. Blender axes: x right,
-y toward the player (front), z up. Geometry is collected per material, so each
model ends up as a handful of meshes. Ambient occlusion is baked into vertex
colours together with a per-part tint, so no textures are needed.
"""
import math
import os
import random

import bpy  # must come first: it makes bmesh and mathutils available
import bmesh
from mathutils import Matrix, Vector, noise

T, R = Matrix.Translation, Matrix.Rotation


def srgb(hex_):
    h = hex_.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


class Kit:
    def __init__(self, seed=1):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.rnd = random.Random(seed)
        self.parts = {}   # (node, material) -> bmesh
        self.nodes = {'': (0, 0, 0)}  # moving parts: name -> pivot
        self.current = ''
        self.mats = {}
        self.no_ao = set()

    # ---------------------------------------------------------- materials
    def material(self, name, color, rough=.8, metal=0., ao=True):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*srgb(color), 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        self.mats[name] = m
        if not ao:
            self.no_ao.add(name)

    def node(self, name='', pivot=(0, 0, 0)):
        """Everything built from now on belongs to this moving part (its pivot is where
        it turns). Call without arguments to go back to the fixed model."""
        self.nodes.setdefault(name, pivot)
        self.current = name

    def bm(self, mat):
        key = (self.current, mat)
        if key not in self.parts:
            b = bmesh.new()
            b.loops.layers.color.new('Tint')
            self.parts[key] = b
        return self.parts[key]

    def add(self, mat, src, M=Matrix(), tint=1., smooth=False):
        """Copy a temporary bmesh into the material's mesh, then free it."""
        dst = self.bm(mat)
        lay = dst.loops.layers.color['Tint']
        src.verts.index_update()
        vs = [dst.verts.new(M @ v.co) for v in src.verts]
        flip = M.to_3x3().determinant() < 0
        for f in src.faces:
            idx = [vs[v.index] for v in f.verts]
            nf = dst.faces.new(idx[::-1] if flip else idx)
            nf.smooth = smooth
            if smooth:
                for e in nf.edges:
                    e.smooth = True
            for l in nf.loops:
                t = tint(l.vert.co) if callable(tint) else tint
                l[lay] = (t, t, t, 1) if isinstance(t, (int, float)) else (*t, 1)
        src.free()

    def jitter(self, amount=.06):
        return 1 - self.rnd.random() * amount * 2

    # ---------------------------------------------------------- shapes
    def box(self, mat, size, M=Matrix(), bevel=0., tint=1., cuts=0, seg=1):
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        bmesh.ops.scale(b, vec=size, verts=b.verts)
        if cuts:
            axis = max(range(3), key=lambda i: size[i])
            es = [e for e in b.edges if abs((e.verts[0].co - e.verts[1].co)[axis]) > size[axis] * .9]
            bmesh.ops.subdivide_edges(b, edges=es, cuts=cuts, use_grid_fill=True)
        if bevel:
            es = [e for e in b.edges if e.is_boundary or e.calc_face_angle(0) > .5]
            bmesh.ops.bevel(b, geom=es, offset=bevel, segments=seg, affect='EDGES', profile=.5)
        self.add(mat, b, M, tint)

    def cyl(self, mat, r1, r2, h, M=Matrix(), n=12, tint=1., cuts=0):
        """Cylinder or cone standing on its base."""
        b = bmesh.new()
        rows = cuts + 2
        rings = [[b.verts.new((math.cos(a) * r, math.sin(a) * r, h * k / (rows - 1)))
                  for a in (2 * math.pi * i / n for i in range(n))]
                 for k in range(rows) for r in [r1 + (r2 - r1) * k / (rows - 1)]]
        for lo, hi in zip(rings, rings[1:]):
            for i in range(n):
                b.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        b.faces.new(rings[-1])
        self.add(mat, b, M, tint, smooth=n > 6)

    def prism(self, mat, pts, depth, M=Matrix(), cuts=0, tint=1.):
        """Extrude a polygon in the x-z plane by `depth` along y (centred)."""
        b = bmesh.new()
        f = [b.verts.new((x, -depth / 2, z)) for x, z in pts]
        k = [b.verts.new((x, depth / 2, z)) for x, z in pts]
        b.faces.new(f)
        b.faces.new(k[::-1])
        n = len(pts)
        for i in range(n):
            b.faces.new((f[(i + 1) % n], f[i], k[i], k[(i + 1) % n]))
        if cuts:
            bmesh.ops.triangulate(b, faces=b.faces)
            for _ in range(cuts):
                bmesh.ops.subdivide_edges(b, edges=b.edges, cuts=1, use_grid_fill=True)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        self.add(mat, b, M, tint)

    def blob(self, mat, r, M=Matrix(), sub=3, amount=.35, freq=2.4, tint=1.):
        """Organic lump: bushes, tree crowns, stones."""
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1)
        off = Vector([self.rnd.random() * 50 for _ in range(3)])
        for v in b.verts:
            v.co *= r * (1 + noise.fractal(v.co * freq + off, 1., 2., 3) * amount)
        self.add(mat, b, M, tint, smooth=True)

    def grid(self, mat, nx, ny, fn, M=Matrix(), tint=1., smooth=True):
        """Surface from fn(u, v) -> (x, y, z), u and v in 0..1."""
        b = bmesh.new()
        vs = [[b.verts.new(fn(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
        for j in range(ny):
            for i in range(nx):
                b.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
        self.add(mat, b, M, tint, smooth)

    def tube(self, mat, pts, r, n=10, tint=1.):
        """Pipe or cable through a list of points."""
        pts = [Vector(p) for p in pts]
        b = bmesh.new()
        rings, up = [], Vector((.013, .021, 1)).normalized()
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            side = d.cross(up if abs(d.dot(up)) < .95 else Vector((1, 0, 0))).normalized()
            other = d.cross(side)
            rings.append([b.verts.new(p + (side * math.cos(a) + other * math.sin(a)) * r) for a in (2 * math.pi * k / n for k in range(n))])
        for lo, hi in zip(rings, rings[1:]):
            for i in range(n):
                b.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        b.faces.new(rings[0][::-1])
        b.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        self.add(mat, b, Matrix(), tint, smooth=True)

    def lathe(self, mat, profile, M=Matrix(), n=24, tint=1.):
        """Turned shape from (radius, height) points, standing along z."""
        b = bmesh.new()
        rings = [[b.verts.new((max(r, 1e-5) * math.cos(a), max(r, 1e-5) * math.sin(a), z)) for a in (2 * math.pi * k / n for k in range(n))] for r, z in profile]
        for lo, hi in zip(rings, rings[1:]):
            for i in range(n):
                b.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        self.add(mat, b, M, tint, smooth=True)

    # ---------------------------------------------------------- export
    def export(self, path, ao_distance=.22, ao_strength=.85, samples=64):
        sc = bpy.context.scene
        objs = {}
        empties = {}
        for node, pivot in self.nodes.items():
            if node:
                e = bpy.data.objects.new(node, None)
                e.location = pivot
                sc.collection.objects.link(e)
                empties[node] = e
        for (node, name), b in self.parts.items():
            pivot = Vector(self.nodes[node])
            bmesh.ops.translate(b, vec=-pivot, verts=b.verts)
            me = bpy.data.meshes.new(f'{node}_{name}' if node else name)
            b.to_mesh(me)
            me.materials.append(self.mats[name])
            ob = bpy.data.objects.new(me.name, me)
            if node:
                ob.parent = empties[node]
            sc.collection.objects.link(ob)
            objs[(node, name)] = ob
            me.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
            me.color_attributes.active_color = me.color_attributes['AO']
        bpy.context.view_layer.update()
        sc.world = bpy.data.worlds.new('w')
        sc.world.light_settings.distance = ao_distance
        sc.render.engine = 'CYCLES'
        sc.cycles.samples = samples
        for (node, name), ob in objs.items():
            if name in self.no_ao:
                continue
            bpy.ops.object.select_all(action='DESELECT')
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        for (node, name), ob in objs.items():
            me = ob.data
            ao, tint = me.color_attributes['AO'].data, me.color_attributes['Tint'].data
            out = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
            for i, o in enumerate(out.data):
                k = 1. if name in self.no_ao else 1 - ao_strength + ao_strength * ao[i].color[0]
                c = tint[i].color
                o.color = (c[0] * k, c[1] * k, c[2] * k, 1)
            me.color_attributes.active_color = me.color_attributes['Color']
            for n in ('AO', 'Tint'):
                me.color_attributes.remove(me.color_attributes[n])
        bpy.ops.object.select_all(action='SELECT')
        tris = sum(len(p.vertices) - 2 for o in objs.values() for p in o.data.polygons)
        bpy.ops.export_scene.gltf(filepath=path, export_yup=True, use_selection=True,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                                  export_active_vertex_color_when_no_material=True)
        print('TRIANGLES', tris, 'MESHES', len(objs))
        preview = os.environ.get('PREVIEW')
        if preview:
            self.preview(preview, float(os.environ.get('SIZE', 1)))

    def preview(self, path, size=1.):
        """Quick picture of the model from the player's side."""
        sc = bpy.context.scene
        for m in self.mats.values():
            nt = m.node_tree
            bsdf = nt.nodes['Principled BSDF']
            col = nt.nodes.new('ShaderNodeVertexColor')
            col.layer_name = 'Color'
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
            mix.inputs[0].default_value = 1
            mix.inputs[6].default_value = bsdf.inputs['Base Color'].default_value
            nt.links.new(col.outputs[0], mix.inputs[7])
            nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        sc.collection.objects.link(cam)
        cam.location = Vector((-.55, -2.0, 1.25)) * size
        cam.rotation_euler = (Vector((0, .15, .28)) * size - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = 40
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy, sun.data.angle = 4, .02
        sun.rotation_euler = (.75, .25, .5)
        sc.collection.objects.link(sun)
        sc.world.use_nodes = True
        sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .7, .9, 1)
        sc.camera = cam
        sc.view_settings.view_transform = 'Standard'
        sc.render.resolution_x, sc.render.resolution_y = 1000, 620
        sc.cycles.samples, sc.cycles.use_denoising = 20, False
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
