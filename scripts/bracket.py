"""Render an illustrative machined angle bracket, independent of the challenge data.

blender -b --factory-startup -P scripts/bracket.py -- frames [--cover] [--draft]
"""

import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
parser.add_argument("--cover", action="store_true")
parser.add_argument("--draft", action="store_true")
parser.add_argument("--cpu", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
args.folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.resolution_x = scene.render.resolution_y = 1120
scene.render.resolution_percentage = 45 if args.draft else 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.render.use_persistent_data = True
scene.cycles.use_denoising = True
scene.cycles.samples = 6 if args.draft else 18
scene.cycles.max_bounces = 4
scene.cycles.glossy_bounces = 3
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
if sys.platform == "darwin" and not args.cpu:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
        if device.use:
            scene.cycles.device = "GPU"
world = bpy.data.worlds.new("Darkroom")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.23, 0.36, 0.56, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.18
pi = math.pi


def extrusion(name, front, back):
    n = len(front)
    quads = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(
        front + back, [], [list(reversed(range(n))), list(range(n, 2 * n)), *quads]
    )
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.select_set(False)
    return obj


def arc(mid, r, a, b, count=48):
    return [
        (mid[0] + r * math.cos(t), mid[1] + r * math.sin(t))
        for t in (a + (b - a) * i / count for i in range(count + 1))
    ]


# Side profile, including the inner and outer bend radii.
profile = (
    [(-0.61, -0.48)]
    + arc((0.32, -0.32), 0.16, -pi / 2, 0)
    + [(0.48, 0.62), (0.387, 0.62)]
    + arc((0.32, -0.32), 0.067, 0, -pi / 2)
    + [(-0.61, -0.387)]
)
part = extrusion("Fixture", *[[(x, y, z) for y, z in profile] for x in (-0.62, 0.62)])


def cut(shape):
    bpy.context.view_layer.objects.active = part
    modifier = part.modifiers.new("Machine", "BOOLEAN")
    modifier.operation = "DIFFERENCE"
    modifier.object = shape
    modifier.solver = "EXACT"
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.data.objects.remove(shape, do_unlink=True)


# Two elongated slots and four rounded outside corners.
for x in (-0.286, 0.286):
    shape = arc((x, 0.365), 0.095, 0, pi) + arc((x, -0.075), 0.095, pi, 2 * pi)
    cut(extrusion("Slot", *[[(a, y, b) for a, b in shape] for y in (0.25, 0.67)]))
for sign in (-1, 1):
    corner = (
        [(0.76, 0.76), (0.76, 0.488)]
        + arc((0.488, 0.488), 0.132, 0, pi / 2, 24)
        + [(0.488, 0.76)]
    )
    cut(
        extrusion(
            "Vertical round",
            *[[(sign * x, y, z) for x, z in corner] for y in (0.25, 0.67)],
        )
    )
    cut(
        extrusion(
            "Horizontal round",
            *[[(sign * x, -y + 0.01, z) for x, y in corner] for z in (-0.55, -0.31)],
        )
    )
# Through holes with shallow counterbores for socket-head fasteners.
for x, y, r in [
    (0, -0.135, 0.189),
    (-0.43, -0.417, 0.069),
    (0.43, -0.417, 0.069),
    (-0.43, 0.108, 0.069),
    (0.43, 0.108, 0.069),
]:
    for depth, radius, z in [(0.26, r, -0.43), (0.085, r * 1.55, -0.381)]:
        if r > 0.1 and depth < 0.1:
            continue
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=96, radius=radius, depth=depth, location=(x, y, z)
        )
        cut(bpy.context.object)

bevel = part.modifiers.new("Edge breaks", "BEVEL")
bevel.segments = 4
bevel.width = 0.009
bevel.use_clamp_overlap = False
bevel.limit_method = "ANGLE"
bevel.angle_limit = 0.45
bevel.harden_normals = True
for p in part.data.polygons:
    p.use_smooth = True
part.data.set_sharp_from_angle(angle=0.56)
normals = part.modifiers.new("Factory normals", "WEIGHTED_NORMAL")
normals.keep_sharp = True
material = bpy.data.materials.new("Satin aluminium")
material.use_nodes = True
nodes = material.node_tree.nodes
shader = nodes["Principled BSDF"]
shader.inputs["Base Color"].default_value = (0.74, 0.79, 0.86, 1)
shader.inputs["Metallic"].default_value = 1.0
shader.inputs["Roughness"].default_value = 0.24
noise = nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 320
noise.inputs["Detail"].default_value = 1.8
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.13
bump.inputs["Distance"].default_value = 0.002
material.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
material.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
part.data.materials.clear()
part.data.materials.append(material)


def aim(obj, pos):
    obj.location = pos
    obj.rotation_euler = (
        (Vector((0, 0, 0)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )
    scene.collection.objects.link(obj)


def strip(pos, size, watts, col):
    data = bpy.data.lights.new("Strip softbox", "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = watts * 0.17
    data.color = col
    aim(bpy.data.objects.new(data.name, data), pos)


strip((0.2, -2, 2.6), (2.1, 1.3), 135, (0.92, 0.97, 1))
strip((-1.7, 1.0, 1.2), (0.5, 2.3), 188, (0.47, 0.88, 1))
strip((1.6, 0.5, -0.12), (0.7, 2.3), 114, (0.65, 0.87, 1))
strip((-1.3, -1, -0.68), (0.48, 2.45), 105, (0.85, 0.89, 1))
strip((0.5, 1.1, 1.7), (1.8, 0.25), 85, (0.85, 1, 1))
strip((1.6, -1.4, 0.3), (0.22, 1.8), 61, (0.24, 0.66, 1))
camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Lens"))
aim(camera, (3.16, -3.67, 2.96))
camera.data.lens = 96
scene.camera = camera
scene.render.fps = 30
scene.frame_end = 180


# One selected part stands out among identical shapes in different poses.
# 8:5 Cycles beauty pass, shallow focus, with a matte tray for contact shadows.
COVER_SIZE = (1200, 750)
COVER_SAMPLES = 64


def tray():
    scene.frame_set(1)
    scene.render.resolution_x, scene.render.resolution_y = COVER_SIZE
    scene.render.film_transparent = False
    scene.cycles.samples = 8 if args.draft else COVER_SAMPLES
    scene.view_settings.exposure = 0.0
    for lamp in list(scene.objects):
        if lamp.type == "LIGHT":
            bpy.data.objects.remove(lamp, do_unlink=True)
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.77, 0.86, 1, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.33
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, -0.48))
    floor = bpy.context.object
    floor.name = "Bead-blasted tray"
    base = bpy.data.materials.new("Pale steel")
    base.use_nodes = True
    base.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
        0.49,
        0.57,
        0.60,
        1,
    )
    floor.data.materials.append(base)
    for x, y, angle in [
        (-2.02, 0.36, 21),
        (-1.14, -1.56, 133),
        (1.07, 1.83, -112),
        (1.98, -0.42, -45),
        (-0.97, 1.99, 83),
        (0.83, -1.97, 204),
    ]:
        other = part.copy()
        scene.collection.objects.link(other)
        other.location = (x, y, 0)
        other.rotation_euler.z = math.radians(angle)
    part.data = part.data.copy()
    selected = material.copy()
    selected.name = "Blue anodized aluminium"
    surface = selected.node_tree.nodes["Principled BSDF"]
    surface.inputs["Base Color"].default_value = (0.02, 0.154, 0.55, 1)
    surface.inputs["Metallic"].default_value = 0.76
    surface.inputs["Roughness"].default_value = 0.31
    part.data.materials[0] = selected
    part.rotation_euler.z = math.radians(-27)
    camera.location = (0, -4.6, 7.05)
    camera.rotation_euler = (
        (Vector((0, 0, -0.04)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    )
    camera.data.lens = 70
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = camera.location.length
    camera.data.dof.aperture_fstop = 0.38
    strip((-4.5, 0.1, 5.5), (3.5, 3.8), 2200, (1, 0.97, 0.92))
    strip((2.5, -4, 3.4), (2.1, 1.72), 360, (0.9, 0.94, 1))
    strip((2, 2.5, 2.1), (0.84, 3.2), 460, (0.79, 0.89, 1))
    scene.render.filepath = str(args.folder.resolve() / "tray.png")
    bpy.ops.render.render(write_still=True)


if args.cover:
    tray()
else:
    for frame in ([1, 24, 70, 118] if args.draft else range(1, 181)):
        scene.frame_set(frame)
        part.rotation_euler = (0.06, -0.13, (frame - 1) * 2 * pi / 180)
        scene.render.filepath = str(args.folder.resolve() / f"part-{frame:03d}.png")
        bpy.ops.render.render(write_still=True)
