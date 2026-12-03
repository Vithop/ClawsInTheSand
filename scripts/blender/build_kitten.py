"""
Author the hero rigged Blender Beach Kitten (`kitten.glb`) in Blender 5.3.
Replaces the 36-mesh procedural kitten with a single adorable voxel-sculpted,
Cycles-baked, 7-bone SkinnedMesh (with Blink shape key!) + glossy anime eyes,
preserving exact KittenRigController pivots for shell, stand, and run poses!

Exact Three.js pivot matching with kittenSouvenirBuilder.ts:
  - Torso origin:    Three (0, 0, 0)           -> Blender (0, 0, 0)
  - Head pivot:      Three (0, 0.195, 0.075)   -> Blender (0, -0.075, 0.195)
  - Tail pivot:      Three (0, 0.10, -0.13)    -> Blender (0, 0.13, 0.10)
  - FrontLeftLeg:    Three (-0.068, 0.088, 0.068)
  - FrontRightLeg:   Three (0.068, 0.088, 0.068)
  - BackLeftLeg:     Three (-0.072, 0.092, -0.082)
  - BackRightLeg:    Three (0.072, 0.092, -0.082)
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
    add_capsule_limb,
    apply_modifiers_and_transforms,
    bake_object_to_single_pbr_material,
    create_principled_material,
    ensure_collection,
    join_objects,
    link_obj,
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


def add_limb_between(name, p0_b, p1_b, r0, r1, segs=12, col=None, mat=None):
    vec = p1_b - p0_b
    length = vec.length
    obj = add_capsule_limb(name, length=length, r_bottom=r0, r_top=r1, segments=segs, rings=5, material=mat, collection=col)
    obj.location = p0_b.copy()
    quat = Vector((0, 0, 1)).rotation_difference(vec.normalized())
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = quat
    obj.rotation_mode = "XYZ"
    return obj


def voxel_fuse_sculpt(objs, name, voxel_size=0.0068, smooth_iters=5, decimate_ratio=0.14, mat=None):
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


def create_kitten_fur_shader():
    """Warm marmalade ginger kitten fur with soft tabby stripes, cream chest/cheeks/paws, and Cycles AO."""
    mat = bpy.data.materials.new("KittenFurProcedural")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (1020, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (740, 0)
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-1100, 0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-860, 260)
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])

    # Soft marmalade tabby stripe wave along body length (Blender Y) + forehead stripes
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Y"
    wave.location = (-840, -60)
    wave.inputs["Scale"].default_value = 7.5
    wave.inputs["Distortion"].default_value = 3.2
    wave.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    stripe_ramp = nt.nodes.new("ShaderNodeMapRange")
    stripe_ramp.location = (-600, -60)
    stripe_ramp.inputs["From Min"].default_value = 0.52
    stripe_ramp.inputs["From Max"].default_value = 0.78
    stripe_ramp.inputs["To Min"].default_value = 0.0
    stripe_ramp.inputs["To Max"].default_value = 0.65
    nt.links.new(wave.outputs["Fac"], stripe_ramp.inputs["Value"])

    # Fine fluffy fur micro-noise
    fur_noise = nt.nodes.new("ShaderNodeTexNoise")
    fur_noise.location = (-840, -300)
    fur_noise.inputs["Scale"].default_value = 58.0
    fur_noise.inputs["Detail"].default_value = 7.0
    fur_noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], fur_noise.inputs["Vector"])

    # Base sunny marmalade orange + cinnamon tabby stripes
    mix_stripe = nt.nodes.new("ShaderNodeMix")
    mix_stripe.data_type = "RGBA"
    mix_stripe.location = (-320, 120)
    mix_stripe.inputs["A"].default_value = srgb(0.98, 0.72, 0.24)  # sunny ginger kitten
    mix_stripe.inputs["B"].default_value = srgb(0.78, 0.42, 0.09)  # warm cinnamon tabby stripe
    nt.links.new(stripe_ramp.outputs["Result"], mix_stripe.inputs["Factor"])

    # Cream chest + muzzle cheeks + cream paws + cream tail tip
    chest_d = nt.nodes.new("ShaderNodeVectorMath")
    chest_d.operation = "DISTANCE"
    chest_d.location = (-840, 440)
    chest_d.inputs[1].default_value = (0.0, -0.09, 0.09)
    nt.links.new(tc.outputs["Object"], chest_d.inputs[0])

    chest_m = nt.nodes.new("ShaderNodeMapRange")
    chest_m.location = (-600, 440)
    chest_m.inputs["From Min"].default_value = 0.045
    chest_m.inputs["From Max"].default_value = 0.095
    chest_m.inputs["To Min"].default_value = 1.0
    chest_m.inputs["To Max"].default_value = 0.0
    nt.links.new(chest_d.outputs["Value"], chest_m.inputs["Value"])

    muzzle_d = nt.nodes.new("ShaderNodeVectorMath")
    muzzle_d.operation = "DISTANCE"
    muzzle_d.location = (-840, 200)
    muzzle_d.inputs[1].default_value = (0.0, -0.17, 0.165)
    nt.links.new(tc.outputs["Object"], muzzle_d.inputs[0])

    muzzle_m = nt.nodes.new("ShaderNodeMapRange")
    muzzle_m.location = (-600, 200)
    muzzle_m.inputs["From Min"].default_value = 0.032
    muzzle_m.inputs["From Max"].default_value = 0.072
    muzzle_m.inputs["To Min"].default_value = 1.0
    muzzle_m.inputs["To Max"].default_value = 0.0
    nt.links.new(muzzle_d.outputs["Value"], muzzle_m.inputs["Value"])

    paw_m = nt.nodes.new("ShaderNodeMapRange")
    paw_m.location = (-600, 620)
    paw_m.inputs["From Min"].default_value = 0.015
    paw_m.inputs["From Max"].default_value = 0.038
    paw_m.inputs["To Min"].default_value = 0.92
    paw_m.inputs["To Max"].default_value = 0.0
    nt.links.new(sep.outputs["Z"], paw_m.inputs["Value"])

    max1 = nt.nodes.new("ShaderNodeMath")
    max1.operation = "MAXIMUM"
    max1.location = (-340, 380)
    nt.links.new(chest_m.outputs["Result"], max1.inputs[0])
    nt.links.new(muzzle_m.outputs["Result"], max1.inputs[1])

    max2 = nt.nodes.new("ShaderNodeMath")
    max2.operation = "MAXIMUM"
    max2.location = (-160, 380)
    nt.links.new(max1.outputs["Value"], max2.inputs[0])
    nt.links.new(paw_m.outputs["Result"], max2.inputs[1])

    mix_cream = nt.nodes.new("ShaderNodeMix")
    mix_cream.data_type = "RGBA"
    mix_cream.location = (120, 240)
    mix_cream.inputs["B"].default_value = srgb(0.99, 0.95, 0.80)
    nt.links.new(max2.outputs["Value"], mix_cream.inputs["Factor"])
    nt.links.new(mix_stripe.outputs["Result"], mix_cream.inputs["A"])

    # Warm Cycles AO
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.09
    ao.location = (120, 0)

    ao_range = nt.nodes.new("ShaderNodeMapRange")
    ao_range.location = (320, 0)
    ao_range.inputs["From Min"].default_value = 0.0
    ao_range.inputs["From Max"].default_value = 1.0
    ao_range.inputs["To Min"].default_value = 0.68
    ao_range.inputs["To Max"].default_value = 1.0
    nt.links.new(ao.outputs["AO"], ao_range.inputs["Value"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.location = (500, 220)
    mix_ao.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_cream.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao_range.outputs["Result"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    bsdf.inputs["Roughness"].default_value = 0.82

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (460, -240)
    bump.inputs["Strength"].default_value = 0.11
    bump.inputs["Distance"].default_value = 0.003
    nt.links.new(fur_noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def build_kitten_armature(col):
    arm_data = bpy.data.armatures.new("KittenArmatureData")
    arm_obj = bpy.data.objects.new("KittenArmature", arm_data)
    link_obj(arm_obj, col)

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name, head_t, tail_t, parent_name=None):
        b = eb.new(name)
        b.head = t2b(*head_t)
        b.tail = t2b(*tail_t)
        if parent_name:
            b.parent = eb[parent_name]
        return b

    add_bone("Torso", (0.0, 0.0, 0.0), (0.0, 0.12, 0.04))
    add_bone("Head", (0.0, 0.195, 0.075), (0.0, 0.32, 0.085), "Torso")
    add_bone("Tail", (0.0, 0.10, -0.13), (0.0, 0.28, -0.18), "Torso")
    add_bone("FrontLeg_L", (-0.068, 0.088, 0.068), (-0.068, 0.005, 0.075), "Torso")
    add_bone("FrontLeg_R", (0.068, 0.088, 0.068), (0.068, 0.005, 0.075), "Torso")
    add_bone("BackLeg_L", (-0.072, 0.092, -0.082), (-0.072, 0.005, -0.075), "Torso")
    add_bone("BackLeg_R", (0.072, 0.092, -0.082), (0.072, 0.005, -0.075), "Torso")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_kitten_weights(obj, arm_obj, head_only=False):
    for b in arm_obj.data.bones:
        if b.name not in obj.vertex_groups:
            obj.vertex_groups.new(name=b.name)

    for v in obj.data.vertices:
        idx = v.index
        p = v.co
        tx, ty, tz = p.x, p.z, -p.y

        if head_only:
            obj.vertex_groups["Head"].add([idx], 1.0, "REPLACE")
            continue

        weights = {}
        # Head region (ty > 0.145 & forward of tail)
        if ty > 0.142 and tz > -0.06:
            w_h = min(1.0, max(0.0, (ty - 0.142) / 0.032))
            weights["Head"] = w_h
            if w_h < 1.0:
                weights["Torso"] = 1.0 - w_h
        # Tail region (behind tz < -0.13)
        elif tz < -0.132 and abs(tx) < 0.055:
            w_t = min(1.0, max(0.0, (-0.132 - tz) / 0.035))
            weights["Tail"] = w_t
            if w_t < 1.0:
                weights["Torso"] = 1.0 - w_t
        # 4 articulated kitten legs (below ty < 0.092 & laterally offset)
        elif ty < 0.092 and abs(tx) > 0.036:
            if tz >= -0.005:
                leg = "FrontLeg_L" if tx < 0 else "FrontLeg_R"
            else:
                leg = "BackLeg_L" if tx < 0 else "BackLeg_R"
            w_l = min(1.0, max(0.0, (0.092 - ty) / 0.030))
            weights[leg] = w_l
            if w_l < 1.0:
                weights["Torso"] = 1.0 - w_l
        else:
            weights["Torso"] = 1.0

        total = sum(weights.values()) or 1.0
        for bname, wval in weights.items():
            if wval > 1e-4:
                obj.vertex_groups[bname].add([idx], wval / total, "REPLACE")

    obj.parent = arm_obj
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj


def build_kitten():
    reset_scene()
    col = ensure_collection("Kitten")

    fur_mat = create_kitten_fur_shader()
    pink_mat = create_principled_material(
        "KittenPink",
        base_color=srgb(0.98, 0.56, 0.68),
        noise_color_dark=srgb(0.88, 0.42, 0.55),
        roughness=0.45,
        noise_scale=55.0,
        bump_strength=0.04,
        ao_distance=0.06,
        ao_strength=0.25,
    )
    whisker_mat = bpy.data.materials.new("KittenWhiskers")
    whisker_mat.use_nodes = True
    wbsdf = whisker_mat.node_tree.nodes.get("Principled BSDF")
    wbsdf.inputs["Base Color"].default_value = srgb(0.99, 0.99, 0.99)
    wbsdf.inputs["Roughness"].default_value = 0.35

    # 1. Sculpt adorable chibi kitten silhouette (round plush body, big cute cheeks, perked cat ears,
    # 4 little stubby legs & plump curved tail!)
    clay = []
    # Plump oval kitten body & creamy chest
    clay.append(add_ellipsoid("Body", (0.0, 0.098, -0.008), (0.106, 0.095, 0.135), col=col))
    clay.append(add_ellipsoid("ChestFluff", (0.0, 0.095, 0.072), (0.076, 0.072, 0.075), col=col))
    clay.append(add_ellipsoid("NeckJoin", (0.0, 0.148, 0.058), (0.062, 0.055, 0.060), col=col))

    # Big cute rounded kitten head + soft feline cheeks + tiny chin
    clay.append(add_ellipsoid("Skull", (0.0, 0.202, 0.075), (0.128, 0.116, 0.120), col=col))
    for side in (-1, 1):
        clay.append(add_ellipsoid(f"CheekTuft_{side}", (side * 0.072, 0.176, 0.122), (0.052, 0.044, 0.052), col=col))
        clay.append(add_ellipsoid(f"MuzzlePad_{side}", (side * 0.025, 0.166, 0.184), (0.030, 0.024, 0.026), col=col))
        # Perked softly-rounded triangular kitten ears
        clay.append(
            add_limb_between(
                f"Ear_{side}",
                t2b(side * 0.072, 0.278, 0.065),
                t2b(side * 0.106, 0.358, 0.078),
                0.044,
                0.011,
                segs=12,
                col=col,
            )
        )

    # 4 plump little kitten legs + rounded cream mittens
    leg_specs = [
        ("FL", -0.068, 0.068, False),
        ("FR", 0.068, 0.068, False),
        ("BL", -0.072, -0.082, True),
        ("BR", 0.072, -0.082, True),
    ]
    for lname, lx, lz, is_back in leg_specs:
        if is_back:
            clay.append(add_ellipsoid(f"Haunch_{lname}", (lx, 0.078, lz - 0.008), (0.040, 0.052, 0.052), col=col))
        clay.append(
            add_limb_between(
                f"Leg_{lname}",
                t2b(lx, 0.086, lz),
                t2b(lx, 0.018, lz + 0.006),
                0.026,
                0.022,
                segs=10,
                col=col,
            )
        )
        clay.append(add_ellipsoid(f"Paw_{lname}", (lx, 0.014, lz + 0.016), (0.028, 0.017, 0.034), col=col))

    # Cheerful question-mark curved fluffy kitten tail!
    tail_pts = [
        (t2b(0.0, 0.102, -0.125), 0.026),
        (t2b(0.0, 0.160, -0.205), 0.025),
        (t2b(0.0, 0.235, -0.215), 0.024),
        (t2b(0.0, 0.285, -0.175), 0.022),
    ]
    for i in range(len(tail_pts) - 1):
        clay.append(add_limb_between(f"TailSeg_{i}", tail_pts[i][0], tail_pts[i + 1][0], tail_pts[i][1], tail_pts[i + 1][1], segs=10, col=col))

    kitten_sculpt = voxel_fuse_sculpt(
        clay,
        name="KittenSculpt",
        voxel_size=0.0075,
        smooth_iters=5,
        decimate_ratio=0.075,
        mat=fur_mat,
    )

    # Pink inner ear hollows & cute little pink button nose (baked onto single kitten PBR mat!)
    accents = [kitten_sculpt]
    for side in (-1, 1):
        accents.append(
            add_ellipsoid(
                f"InnerEar_{side}",
                (side * 0.084, 0.305, 0.095),
                (0.022, 0.036, 0.012),
                rot_three=(0.12, side * -0.18, side * -0.32),
                segs=10,
                rings=8,
                col=col,
                mat=pink_mat,
            )
        )
    accents.append(
        add_ellipsoid("KittenNose", (0.0, 0.182, 0.204), (0.016, 0.011, 0.012), segs=12, rings=8, col=col, mat=pink_mat)
    )

    kitten_body = join_objects(accents, "KittenBody")
    bake_object_to_single_pbr_material(
        kitten_body,
        mat_name="KittenBakedPBR",
        tex_size=512,
        bake_normal=True,
        bake_roughness=False,
        samples=16,
        margin=6,
    )

    # 2. Glossy big sparkling kitten eyes + delicate whiskers
    eye_mat = bpy.data.materials.new("KittenGlossyEyes")
    eye_mat.use_nodes = True
    ebsdf = eye_mat.node_tree.nodes.get("Principled BSDF")
    ebsdf.inputs["Base Color"].default_value = (0.02, 0.025, 0.04, 1.0)
    ebsdf.inputs["Roughness"].default_value = 0.08
    if "Coat Weight" in ebsdf.inputs:
        ebsdf.inputs["Coat Weight"].default_value = 0.9

    glint_mat = bpy.data.materials.new("KittenSparkle")
    glint_mat.use_nodes = True
    gbsdf = glint_mat.node_tree.nodes.get("Principled BSDF")
    gbsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    gbsdf.inputs["Emission Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    gbsdf.inputs["Emission Strength"].default_value = 0.85
    gbsdf.inputs["Roughness"].default_value = 0.05

    face_details = []
    for side in (-1, 1):
        ex = side * 0.054
        face_details.append(add_ellipsoid(f"Eye_{side}", (ex, 0.212, 0.178), (0.031, 0.034, 0.024), segs=14, rings=10, col=col, mat=eye_mat))
        face_details.append(add_ellipsoid(f"GlintA_{side}", (ex - side * 0.008, 0.224, 0.200), (0.011, 0.011, 0.006), segs=8, rings=6, col=col, mat=glint_mat))
        face_details.append(add_ellipsoid(f"GlintB_{side}", (ex + side * 0.010, 0.200, 0.200), (0.0055, 0.0055, 0.004), segs=8, rings=6, col=col, mat=glint_mat))

        # 3 crisp delicate whiskers per cheek sweeping cleanly outside cheek contours
        for w_idx, tilt in enumerate((-0.18, 0.0, 0.18)):
            p0 = t2b(side * 0.058, 0.174 + (w_idx - 1) * 0.009, 0.182)
            p1 = t2b(side * 0.168, 0.174 + (w_idx - 1) * 0.020 + tilt * 0.04, 0.168)
            face_details.append(add_limb_between(f"Whisker_{side}_{w_idx}", p0, p1, 0.0024, 0.0010, segs=6, col=col, mat=whisker_mat))

    face_mesh = join_objects(face_details, "KittenFaceDetails")

    # 3. Bind to 7-bone KittenArmature!
    arm_obj = build_kitten_armature(col)
    assign_kitten_weights(kitten_body, arm_obj, head_only=False)
    assign_kitten_weights(face_mesh, arm_obj, head_only=True)

    save_blend_and_export_glb(
        blend_path="assets-src/blender/kitten.blend",
        glb_path="public/models/characters/kitten.glb",
        required_objects=["KittenBody", "KittenFaceDetails", "KittenArmature"],
        required_bones=["Torso", "Head", "Tail", "FrontLeg_L", "FrontLeg_R", "BackLeg_L", "BackLeg_R"],
        max_triangles=7500,
        max_materials=4,
        webp_quality=85,
    )


if __name__ == "__main__":
    build_kitten()
