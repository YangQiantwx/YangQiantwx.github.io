"""Create the K1 cue loop from the public Booster mesh in a clean Blender process.

blender -b --factory-startup -P scripts/robot.py -- model.glb frames [--cover] [--draft]
The arm positions are illustrations of the hand task. No session traces are used.
"""

import argparse
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

WIDTH, HEIGHT, FPS, FRAMES = 1440, 1040, 30, 180
SAMPLES, VIEW = 16, "AgX"
COVER_SIZE, COVER_SAMPLES = (1200, 750), 48
pi = math.pi
parser = argparse.ArgumentParser()
parser.add_argument("mesh", type=Path)
parser.add_argument("folder", type=Path)
parser.add_argument("--cover", action="store_true")
parser.add_argument("--draft", action="store_true")
parser.add_argument("--cpu", action="store_true")
parser.add_argument("--first", type=int, default=1)
parser.add_argument("--last", type=int, default=FRAMES)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
args.folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, FRAMES
scene.render.resolution_x = WIDTH
scene.render.resolution_y = HEIGHT
scene.render.resolution_percentage = 50 if args.draft else 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.image_settings.compression = 12
scene.render.use_persistent_data = True
scene.view_settings.view_transform = VIEW
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.03
scene.cycles.use_denoising = True
scene.cycles.samples = 4 if args.draft else SAMPLES
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.use_adaptive_sampling = False
scene.cycles.device = "CPU"
if sys.platform == "darwin" and not args.cpu:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
        if device.use:
            scene.cycles.device = "GPU"
world = bpy.data.worlds.new("Softbox studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.64, 0.75, 1, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.14
scene.world = world
bpy.ops.import_scene.gltf(filepath=str(args.mesh.resolve()))
for root in bpy.context.scene.objects:
    if root.parent is None:
        root.rotation_mode = "XYZ"
        root.rotation_euler[0] = -pi / 2


def material(name, color, metal, rough, coat=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    for socket, val in {
        "Base Color": (*color, 1),
        "Metallic": metal,
        "Roughness": rough,
        "Coat Weight": coat,
        "Coat Roughness": 0.18,
    }.items():
        shader.inputs[socket].default_value = val
    return mat


pearl = material("Ceramic white", (0.79, 0.84, 0.93), 0.32, 0.29, 0.20)
graphite = material("Graphite", (0.022, 0.032, 0.056), 0.39, 0.32, 0.18)
visor = material("Smoked polymer", (0.005, 0.010, 0.021), 0.27, 0.20, 0.6)
rubber = material("Soft grip", (0.021, 0.026, 0.038), 0.08, 0.45)
for o in bpy.context.scene.objects:
    if o.type != "MESH":
        continue
    mat = graphite
    if "Head_2" in o.name:
        mat = visor
    elif "hand_link" in o.name:
        mat = rubber
    elif "Trunk_shell_0" in o.name or "Shank" in o.name or "Hip_Yaw" in o.name:
        mat = pearl
    o.data.materials.clear()
    o.data.materials.append(mat)
    # The GLB splits coincident vertices at shading seams. Weld them before
    # subdivision, keeping hard edges on the mechanical joints and visor.
    for face in o.data.polygons:
        face.use_smooth = True
    mesh = bmesh.new()
    mesh.from_mesh(o.data)
    bmesh.ops.remove_doubles(mesh, verts=mesh.verts[:], dist=1e-6)
    mesh.normal_update()
    mesh.to_mesh(o.data)
    mesh.free()
    o.data.update()
    o.data.set_sharp_from_angle(angle=math.radians(36))
    smooth = o.modifiers.new("Continuous shell", "SUBSURF")
    smooth.render_levels = 2
    weight = o.data.attributes.get("crease_edge") or o.data.attributes.new(
        "crease_edge", "FLOAT", "EDGE"
    )
    for e in o.data.edges:
        if e.use_edge_sharp:
            weight.data[e.index].value = 1.0


def point(obj, xyz):
    obj.rotation_euler = (
        (Vector(xyz) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


def area(name, location, shape, watts, color):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.energy = watts
    data.color = color
    data.size, data.size_y = shape
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    point(obj, (0, 0, 0.18))


area("Silk key", (1.3, -1.2, 1.65), (1.25, 0.75), 62, (1, 0.97, 0.93))
area("Vertical bounce", (1.1, 1.45, 0.5), (0.42, 1.6), 34, (0.69, 0.85, 1))
area("Right edge", (-0.64, 0.88, 1.04), (0.25, 1.65), 98, (0.30, 0.57, 1))
area("Shoulder edge", (-0.5, -1.12, 0.62), (0.2, 1.35), 66, (0.52, 0.75, 1))
area("Eye reflection", (0.95, -0.08, 1.2), (1.4, 0.09), 11, (0.94, 0.96, 1))
camera = bpy.data.objects.new("Cue portrait", bpy.data.cameras.new("K1 74 mm"))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.lens = 74
camera.data.sensor_width = 36
arm = bpy.data.objects["Right_Arm_2"]
arm.rotation_mode = "XYZ"


def ease(x):
    u = min(1.0, max(x, 0.0))
    return u**3 * (10 - 15 * u + 6 * u**2)


def draw(frame):
    scene.frame_set(frame)
    t = (frame - 1) / FRAMES
    # Smooth, symmetric excursions about a level arm, with a hold at each cue.
    angle = -1 + 2 * ease((t - 0.12) / 0.26) - 2 * ease((t - 0.62) / 0.26)
    arm.rotation_euler.x = angle * pi / 4
    azimuth = math.radians(25 + 13 * math.sin(t * 2 * pi + 0.64))
    camera.location = (2.41 * math.cos(azimuth), 2.41 * math.sin(azimuth), 0.28)
    point(camera, (0, 0.025, 0.084))
    scene.render.filepath = str(args.folder.resolve() / f"k1-{frame:03}.png")
    bpy.ops.render.render(write_still=True)


# The cover is a closer, eye-level study of the raised hand and the visor.
# Use a single 8:5 Cycles beauty pass, with extra samples for the small reflections.
def portrait():
    scene.render.resolution_x, scene.render.resolution_y = COVER_SIZE
    scene.cycles.samples = 6 if args.draft else COVER_SAMPLES
    scene.frame_set(1)
    arm.rotation_euler.x = -pi / 4
    bpy.context.view_layer.update()
    camera.location = (1.05, -0.72, 0.33)
    camera.data.lens = 59
    point(camera, (0, -0.117, 0.28))
    scene.render.filepath = str(args.folder.resolve() / "portrait.png")
    bpy.ops.render.render(write_still=True)


if args.cover:
    portrait()
else:
    for number in ([1, 46, 91] if args.draft else range(args.first, args.last + 1)):
        draw(number)
