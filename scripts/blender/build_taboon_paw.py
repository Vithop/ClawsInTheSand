"""
Author Taboon's hero sculpted Spotted-Tabby Cat Paw + curved ivory claws in Blender 5.3.
Shared across Board POV, First-Person Cat Free-Roam viewmodel, and the 3D Sand Menu!

Coordinate mapping (Blender Z-up -> Three.js Y-up via export_yup=True):
  Three.js (x, y, z)  <==>  Blender (x, -z, y)
  - Paw rests cleanly on ground plane Three y = 0  <==>  Blender z = 0
  - Toes point toward Three +Z  <==>  Blender -Y
  - Wrist rises toward Three +Y  <==>  Blender +Z around (0, 0.042, -0.004)
  - 4 curved retractable claws exported as named meshes Claw_1..Claw_4 pivoted at each toe tip
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
from mathutils import Euler, Vector

from common_utils import (
    apply_modifiers_and_transforms,
    bake_object_to_single_pbr_material,
    create_principled_material,
    ensure_collection,
    join_objects,
    make_bmesh_obj,
    reset_scene,
    save_blend_and_export_glb,
    set_smooth_shading,
)


def t2b(x, y, z):
    return Vector((x, -z, y))


def srgb(r, g, b, a=1.0):
    def c(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(r), c(g), c(b), a)


def add_ellipsoid(name, three_pos, radii_three, rot_three=(0, 0, 0), segs=18, rings=12, col=None, mat=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    obj = make_bmesh_obj(name, bm, collection=col, material=mat)
    obj.scale = Vector((radii_three[0], radii_three[2], radii_three[1]))
    obj.location = t2b(*three_pos)
    obj.rotation_euler = Euler((-rot_three[0], -rot_three[2], rot_three[1]), "XYZ")
    return obj


def voxel_fuse_sculpt(objs, name, voxel_size=0.0024, smooth_iters=5, decimate_ratio=0.14, mat=None):
    joined = join_objects(objs, name)
    if mat is not None:
        joined.data.materials.clear()
        joined.data.materials.append(mat)

    remesh = joined.modifiers.new("VoxelRemesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel_size
    remesh.use_smooth_shade = True

    smooth = joined.modifiers.new("OrganicSmooth", "SMOOTH")
    smooth.factor = 0.50
    smooth.iterations = smooth_iters

    dec = joined.modifiers.new("CleanDecimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = decimate_ratio

    apply_modifiers_and_transforms(joined)
    set_smooth_shading(joined)
    return joined


def create_taboon_paw_shader():
    """
    Painterly spotted-tabby wrist transitioning seamlessly into soft velvety cream paw socks,
    with warm dark-espresso wrist tabby bands, soft fur micro-bump, and Cycles AO toe crevices.
    """
    mat = bpy.data.materials.new("TaboonPawFurProcedural")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (960, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (680, 0)
    bsdf.inputs["Metallic"].default_value = 0.01
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-1050, 0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-820, 220)
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])

    # Fine soft fur grain noise
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-820, -200)
    mapping.inputs["Scale"].default_value = (65.0, 35.0, 65.0)
    nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])

    fur_noise = nt.nodes.new("ShaderNodeTexNoise")
    fur_noise.location = (-580, -200)
    fur_noise.inputs["Scale"].default_value = 3.2
    fur_noise.inputs["Detail"].default_value = 7.0
    fur_noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(mapping.outputs["Vector"], fur_noise.inputs["Vector"])

    # Warm cream sock gradient (lower & forward paw = velvety cream; upper wrist z > 0.042 = honey tabby!)
    # Combine height Z and back Y so tabby fur gently dips down the top of the wrist
    sock_factor = nt.nodes.new("ShaderNodeMapRange")
    sock_factor.location = (-540, 280)
    sock_factor.inputs["From Min"].default_value = 0.036
    sock_factor.inputs["From Max"].default_value = 0.056
    sock_factor.inputs["To Min"].default_value = 0.0
    sock_factor.inputs["To Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], sock_factor.inputs["Value"])

    # Tabby wrist band spots on the honey-fur cuff
    spot_noise = nt.nodes.new("ShaderNodeTexNoise")
    spot_noise.location = (-820, 40)
    spot_noise.inputs["Scale"].default_value = 44.0
    spot_noise.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], spot_noise.inputs["Vector"])

    spot_ramp = nt.nodes.new("ShaderNodeMapRange")
    spot_ramp.location = (-540, 40)
    spot_ramp.inputs["From Min"].default_value = 0.56
    spot_ramp.inputs["From Max"].default_value = 0.68
    spot_ramp.inputs["To Min"].default_value = 0.0
    spot_ramp.inputs["To Max"].default_value = 0.72
    nt.links.new(spot_noise.outputs["Fac"], spot_ramp.inputs["Value"])

    # Honey tabby cuff with subtle espresso tabby markings
    mix_tabby = nt.nodes.new("ShaderNodeMix")
    mix_tabby.data_type = "RGBA"
    mix_tabby.location = (-260, 120)
    mix_tabby.inputs["A"].default_value = srgb(0.86, 0.62, 0.35)  # Taboon warm honey-tabby
    mix_tabby.inputs["B"].default_value = srgb(0.36, 0.18, 0.08)  # Espresso tabby spots
    nt.links.new(spot_ramp.outputs["Result"], mix_tabby.inputs["Factor"])

    # Soft velvety cream paw mitten variation
    mix_cream = nt.nodes.new("ShaderNodeMix")
    mix_cream.data_type = "RGBA"
    mix_cream.location = (-260, 340)
    mix_cream.inputs["A"].default_value = srgb(0.93, 0.87, 0.76)  # warm ivory underside
    mix_cream.inputs["B"].default_value = srgb(0.99, 0.96, 0.90)  # bright cream fur top
    nt.links.new(fur_noise.outputs["Fac"], mix_cream.inputs["Factor"])

    # Blend cream mitten -> honey spotted tabby wrist
    mix_coat = nt.nodes.new("ShaderNodeMix")
    mix_coat.data_type = "RGBA"
    mix_coat.location = (60, 240)
    nt.links.new(sock_factor.outputs["Result"], mix_coat.inputs["Factor"])
    nt.links.new(mix_cream.outputs["Result"], mix_coat.inputs["A"])
    nt.links.new(mix_tabby.outputs["Result"], mix_coat.inputs["B"])

    # Cycles AO for deep cute clefts between the 4 plump toes!
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.032
    ao.location = (60, 0)

    ao_range = nt.nodes.new("ShaderNodeMapRange")
    ao_range.location = (250, 0)
    ao_range.inputs["From Min"].default_value = 0.0
    ao_range.inputs["From Max"].default_value = 1.0
    ao_range.inputs["To Min"].default_value = 0.68
    ao_range.inputs["To Max"].default_value = 1.0
    nt.links.new(ao.outputs["AO"], ao_range.inputs["Value"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.location = (440, 220)
    mix_ao.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_coat.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao_range.outputs["Result"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.location = (320, -180)
    rough.inputs["From Min"].default_value = 0.2
    rough.inputs["From Max"].default_value = 0.8
    rough.inputs["To Min"].default_value = 0.78
    rough.inputs["To Max"].default_value = 0.90
    nt.links.new(fur_noise.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (380, -340)
    bump.inputs["Strength"].default_value = 0.11
    bump.inputs["Distance"].default_value = 0.0025
    nt.links.new(fur_noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def make_curved_cat_claw(name, col, mat):
    """Sculpt a sleek sickle-curved retractable feline claw pivoted at its base (0, 0, 0)."""
    bm = bmesh.new()
    # Curved claw sweeping forward (-Y in Blender = +Z in Three.js) and slightly downward (-Z)
    # 7 cross-section rings from thick sheath base -> razor-curved tip
    steps = [
        (0.000, 0.000, 0.0046, 0.0052),
        (-0.005, 0.0020, 0.0042, 0.0048),
        (-0.011, 0.0028, 0.0035, 0.0040),
        (-0.017, 0.0020, 0.0026, 0.0030),
        (-0.022, -0.0004, 0.0016, 0.0019),
        (-0.026, -0.0038, 0.0007, 0.0009),
        (-0.0285, -0.0068, 0.0000, 0.0000),
    ]
    segs = 10
    rings = []
    for y, z, rx, rz in steps:
        if rx <= 1e-5:
            rings.append([bm.verts.new((0.0, y, z))])
        else:
            ring = []
            for s in range(segs):
                a = 2 * math.pi * s / segs
                ring.append(bm.verts.new((math.cos(a) * rx, y, z + math.sin(a) * rz)))
            rings.append(ring)

    # Cap base
    base_c = bm.verts.new((0.0, 0.002, 0.0))
    for s in range(segs):
        bm.faces.new((base_c, rings[0][(s + 1) % segs], rings[0][s]))

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        if len(r1) == 1:
            for s in range(segs):
                bm.faces.new((r0[s], r0[(s + 1) % segs], r1[0]))
        else:
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    claw = make_bmesh_obj(name, bm, collection=col, material=mat)
    set_smooth_shading(claw)
    return claw


def build_taboon_paw():
    reset_scene()
    col = ensure_collection("TaboonPaw")

    fur_mat = create_taboon_paw_shader()
    pad_mat = create_principled_material(
        "TaboonPinkBeans",
        base_color=srgb(0.95, 0.56, 0.68),
        noise_color_dark=srgb(0.82, 0.40, 0.54),
        roughness=0.46,
        noise_scale=90.0,
        bump_strength=0.05,
        ao_distance=0.025,
        ao_strength=0.30,
    )
    claw_mat = bpy.data.materials.new("TaboonIvoryClaw")
    claw_mat.use_nodes = True
    cbsdf = claw_mat.node_tree.nodes.get("Principled BSDF")
    cbsdf.inputs["Base Color"].default_value = srgb(0.98, 0.95, 0.87)
    cbsdf.inputs["Roughness"].default_value = 0.22
    cbsdf.inputs["Metallic"].default_value = 0.04
    if "Coat Weight" in cbsdf.inputs:
        cbsdf.inputs["Coat Weight"].default_value = 0.55

    # 1. Sculpt plush cat paw clay (wrist cuff + arched paw bridge + 4 soft feline toes!)
    clay = []
    # Tapered feline wrist rising to y = 0.056 (joins smoothly with forearm segment!)
    clay.append(add_ellipsoid("WristCuff", (0.0, 0.040, -0.005), (0.036, 0.026, 0.036), col=col))
    clay.append(add_ellipsoid("PawBridge", (0.0, 0.024, 0.015), (0.046, 0.027, 0.048), col=col))
    clay.append(add_ellipsoid("KnuckleArch", (0.0, 0.024, 0.034), (0.044, 0.020, 0.024), col=col))

    # 4 sculpted plump feline toes (inner two slightly longer & higher arched)
    toe_specs = [
        (-0.0285, 0.0165, 0.044, 0.0140, 0.0145, 0.0205, 0.14),
        (-0.0102, 0.0175, 0.052, 0.0142, 0.0150, 0.0220, 0.05),
        (0.0102, 0.0175, 0.052, 0.0142, 0.0150, 0.0220, -0.05),
        (0.0285, 0.0165, 0.044, 0.0140, 0.0145, 0.0205, -0.14),
    ]
    for idx, (tx, ty, tz, rx, ry, rz, yaw) in enumerate(toe_specs):
        clay.append(
            add_ellipsoid(
                f"Toe_{idx+1}",
                (tx, ty, tz),
                (rx, ry, rz),
                rot_three=(0.06, yaw, 0.0),
                segs=16,
                rings=10,
                col=col,
            )
        )

    paw_sculpt = voxel_fuse_sculpt(
        clay,
        name="TaboonPawSculpt",
        voxel_size=0.0022,
        smooth_iters=4,
        decimate_ratio=0.14,
        mat=fur_mat,
    )

    # 2. Plush pink metacarpal palm pad (3-lobed heart shape!) + 4 rosy oval toe beans underneath
    pad_parts = [paw_sculpt]
    pad_parts.append(add_ellipsoid("PalmCenter", (0.0, 0.0055, 0.013), (0.017, 0.0065, 0.016), col=col, mat=pad_mat))
    for side in (-1, 1):
        pad_parts.append(
            add_ellipsoid(f"PalmLobe_{side}", (side * 0.012, 0.005, 0.005), (0.012, 0.006, 0.012), col=col, mat=pad_mat)
        )
    for idx, (tx, _, tz, _, _, _, _) in enumerate(toe_specs):
        pad_parts.append(
            add_ellipsoid(
                f"ToeBean_{idx+1}",
                (tx, 0.0055, tz + 0.002),
                (0.0092, 0.0052, 0.0115),
                segs=12,
                rings=8,
                col=col,
                mat=pad_mat,
            )
        )

    paw_body = join_objects(pad_parts, "TaboonPawBody")
    bake_object_to_single_pbr_material(
        paw_body,
        mat_name="TaboonPawBakedPBR",
        tex_size=512,
        bake_normal=True,
        bake_roughness=True,
        samples=16,
        margin=6,
    )

    # 3. Four sculpted sickle-curved ivory claws placed cleanly at each toe tip!
    # Keep each claw centered at local origin (0,0,0) with object location at toe tip so
    # scaling each Claw_1..4 node smoothly extends/retracts it right out of the plush toe sheath!
    for idx, (tx, ty, tz, _, _, _, yaw) in enumerate(toe_specs):
        claw = make_curved_cat_claw(f"Claw_{idx+1}", col, claw_mat)
        claw.location = t2b(tx, ty + 0.001, tz + 0.006)
        claw.rotation_euler = Euler((0.0, 0.0, yaw), "XYZ")

    save_blend_and_export_glb(
        blend_path="assets-src/blender/taboon_paw.blend",
        glb_path="public/models/characters/taboon_paw.glb",
        required_objects=["TaboonPawBody", "Claw_1", "Claw_2", "Claw_3", "Claw_4"],
        max_triangles=5000,
        max_materials=2,
        webp_quality=85,
    )


if __name__ == "__main__":
    build_taboon_paw()
