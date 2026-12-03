"""
Author the hero rigged Blender character: Buster the Golden Beach Pup.
Uses Voxel Remesh + Smooth + Decimate to fuse organic anatomy (body, haunches,
neck, head, cheeks, muzzle, front legs, paws, fluffy curved tail) into a single
continuous storybook mesh, adds sculpted floppy ears, glossy eyes with eyelid
Shape Keys (Blink + HappySquint), curved tongue, and draped cyan beach bandana,
bakes Cycles PBR + AO maps, and binds cleanly to BusterArmature.

Coordinate mapping (Blender Z-up -> Three.js Y-up via export_yup=True):
  Three.js (x, y, z)  <==>  Blender (x, -z, y)
  - Buster faces Three.js +Z  <==>  Blender -Y
  - Ground is Three.js y = 0  <==>  Blender z = 0

Exact pivot matching with DogCharacter (dogCharacter.ts / dogMeshBuilder.ts):
  - Torso root:       Three (0, 0, 0)         -> Blender (0, 0, 0)
  - Neck / Head:      Three (0, 0.74, 0.12)   -> Blender (0, -0.12, 0.74)
  - Jaw pivot:        Three (0, 0.665, 0.24)  -> Blender (0, -0.24, 0.665)
  - Ears L/R:         Three (±0.22, 0.85, 0.12)-> Blender (±0.22, -0.12, 0.85)
  - Tail base:        Three (0, 0.18, -0.26)  -> Blender (0, 0.26, 0.18)
  - Shoulders L/R:    Three (±0.19, 0.40, 0.10)-> Blender (±0.19, -0.10, 0.40)
  - Rest Paws L/R:    Three (±0.21, 0.04, 0.32)-> Blender (±0.21, -0.32, 0.04)
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

from common_utils import (
    add_capsule_limb,
    add_uv_sphere,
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
    """Convert Three.js (x, y, z) local coordinates to Blender (x, -z, y)."""
    return Vector((x, -z, y))


def srgb(r, g, b, a=1.0):
    """Convert 0..1 sRGB color to Blender linear RGB so baked colors stay warm and vivid."""
    def c(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(r), c(g), c(b), a)


def add_ellipsoid(name, three_pos, radii_three, rot_three=(0, 0, 0), segs=20, rings=14, col=None, mat=None):
    """Create a smooth ellipsoid placed via Three.js coordinates & radii."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    obj = make_bmesh_obj(name, bm, collection=col, material=mat)
    # Radii in Three (rx, ry, rz) map to Blender (rx, rz, ry)
    obj.scale = Vector((radii_three[0], radii_three[2], radii_three[1]))
    obj.location = t2b(*three_pos)
    # Approximate rotation conversion (pitch X -> -X, yaw Y -> Z, roll Z -> -Y)
    obj.rotation_euler = Euler((-rot_three[0], -rot_three[2], rot_three[1]), "XYZ")
    return obj


def add_limb_between(name, p0_b, p1_b, r0, r1, segs=16, col=None, mat=None):
    """Build a smoothly capped tapered capsule limb between two Blender-space points."""
    vec = p1_b - p0_b
    length = vec.length
    obj = add_capsule_limb(name, length=length, r_bottom=r0, r_top=r1, segments=segs, rings=6, material=mat, collection=col)
    obj.location = p0_b.copy()
    quat = Vector((0, 0, 1)).rotation_difference(vec.normalized())
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = quat
    obj.rotation_mode = "XYZ"
    return obj


def voxel_fuse_sculpt(objs, name, voxel_size=0.014, smooth_iters=5, decimate_ratio=0.38, mat=None):
    """Fuse overlapping organic forms into one continuous smooth sculpted mesh."""
    joined = join_objects(objs, name)
    if mat is not None:
        joined.data.materials.clear()
        joined.data.materials.append(mat)

    remesh = joined.modifiers.new("VoxelRemesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel_size
    remesh.use_smooth_shade = True

    smooth = joined.modifiers.new("OrganicSmooth", "SMOOTH")
    smooth.factor = 0.52
    smooth.iterations = smooth_iters

    dec = joined.modifiers.new("CleanDecimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = decimate_ratio

    apply_modifiers_and_transforms(joined)
    set_smooth_shading(joined)
    return joined


def create_buster_coat_shader():
    """
    Rich spatial procedural shader for Buster's continuous coat:
    warm golden honey fur with soft feathered cream chest, creamy muzzle/cheeks,
    cream belly/paws, warm cinnamon ear tint, creamy tail tip, directional fur grain,
    and Cycles Ambient Occlusion crevices.
    """
    mat = bpy.data.materials.new("BusterFurProcedural")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (1100, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (800, 0)
    bsdf.inputs["Metallic"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-1200, 0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-980, 260)
    nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])

    # Fine fur strand noise (stretched vertically for soft coat direction)
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-980, -220)
    mapping.inputs["Scale"].default_value = (14.0, 14.0, 7.5)
    nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])

    fur_noise = nt.nodes.new("ShaderNodeTexNoise")
    fur_noise.location = (-740, -220)
    fur_noise.inputs["Scale"].default_value = 4.2
    fur_noise.inputs["Detail"].default_value = 8.0
    fur_noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(mapping.outputs["Vector"], fur_noise.inputs["Vector"])

    # Base rich golden-retriever coat variation (proper linear sRGB!)
    mix_golden = nt.nodes.new("ShaderNodeMix")
    mix_golden.data_type = "RGBA"
    mix_golden.location = (-460, 420)
    mix_golden.inputs["A"].default_value = srgb(0.68, 0.40, 0.16)  # warm caramel golden
    mix_golden.inputs["B"].default_value = srgb(0.84, 0.56, 0.25)  # sunlit golden pup
    nt.links.new(fur_noise.outputs["Fac"], mix_golden.inputs["Factor"])

    # Soft cream chest mask (front side: Blender Y < -0.22)
    chest_dist = nt.nodes.new("ShaderNodeVectorMath")
    chest_dist.operation = "DISTANCE"
    chest_dist.location = (-740, 220)
    chest_dist.inputs[1].default_value = (0.0, -0.34, 0.36)
    nt.links.new(tc.outputs["Object"], chest_dist.inputs[0])

    chest_mask = nt.nodes.new("ShaderNodeMapRange")
    chest_mask.location = (-500, 220)
    chest_mask.inputs["From Min"].default_value = 0.13
    chest_mask.inputs["From Max"].default_value = 0.24
    chest_mask.inputs["To Min"].default_value = 1.0
    chest_mask.inputs["To Max"].default_value = 0.0
    nt.links.new(chest_dist.outputs["Value"], chest_mask.inputs["Value"])

    # Cream muzzle & chin mask (Blender (0, -0.36, 0.69))
    muzzle_dist = nt.nodes.new("ShaderNodeVectorMath")
    muzzle_dist.operation = "DISTANCE"
    muzzle_dist.location = (-740, 20)
    muzzle_dist.inputs[1].default_value = (0.0, -0.37, 0.69)
    nt.links.new(tc.outputs["Object"], muzzle_dist.inputs[0])

    muzzle_mask = nt.nodes.new("ShaderNodeMapRange")
    muzzle_mask.location = (-500, 20)
    muzzle_mask.inputs["From Min"].default_value = 0.08
    muzzle_mask.inputs["From Max"].default_value = 0.165
    muzzle_mask.inputs["To Min"].default_value = 1.0
    muzzle_mask.inputs["To Max"].default_value = 0.0
    nt.links.new(muzzle_dist.outputs["Value"], muzzle_mask.inputs["Value"])

    # Cream tail tip mask (Blender Y > 0.44, Z > 0.34)
    tail_dist = nt.nodes.new("ShaderNodeVectorMath")
    tail_dist.operation = "DISTANCE"
    tail_dist.location = (-740, -440)
    tail_dist.inputs[1].default_value = (0.0, 0.52, 0.44)
    nt.links.new(tc.outputs["Object"], tail_dist.inputs[0])

    tail_mask = nt.nodes.new("ShaderNodeMapRange")
    tail_mask.location = (-500, -440)
    tail_mask.inputs["From Min"].default_value = 0.07
    tail_mask.inputs["From Max"].default_value = 0.16
    tail_mask.inputs["To Min"].default_value = 1.0
    tail_mask.inputs["To Max"].default_value = 0.0
    nt.links.new(tail_dist.outputs["Value"], tail_mask.inputs["Value"])

    # Soft buttercream paw tips (Z < 0.075)
    paw_mask_z = nt.nodes.new("ShaderNodeMapRange")
    paw_mask_z.location = (-740, 440)
    paw_mask_z.inputs["From Min"].default_value = 0.048
    paw_mask_z.inputs["From Max"].default_value = 0.092
    paw_mask_z.inputs["To Min"].default_value = 0.78
    paw_mask_z.inputs["To Max"].default_value = 0.0
    nt.links.new(sep.outputs["Z"], paw_mask_z.inputs["Value"])

    # Combine cream masks (max)
    max1 = nt.nodes.new("ShaderNodeMath")
    max1.operation = "MAXIMUM"
    max1.location = (-260, 180)
    nt.links.new(chest_mask.outputs["Result"], max1.inputs[0])
    nt.links.new(muzzle_mask.outputs["Result"], max1.inputs[1])

    max2 = nt.nodes.new("ShaderNodeMath")
    max2.operation = "MAXIMUM"
    max2.location = (-100, 120)
    nt.links.new(max1.outputs["Value"], max2.inputs[0])
    nt.links.new(tail_mask.outputs["Result"], max2.inputs[1])

    max3 = nt.nodes.new("ShaderNodeMath")
    max3.operation = "MAXIMUM"
    max3.location = (60, 120)
    nt.links.new(max2.outputs["Value"], max3.inputs[0])
    nt.links.new(paw_mask_z.outputs["Result"], max3.inputs[1])

    # Blend warm buttercream into golden fur
    mix_cream = nt.nodes.new("ShaderNodeMix")
    mix_cream.data_type = "RGBA"
    mix_cream.location = (260, 280)
    mix_cream.inputs["B"].default_value = srgb(0.99, 0.92, 0.72)  # warm sunlit cream
    nt.links.new(max3.outputs["Value"], mix_cream.inputs["Factor"])
    nt.links.new(mix_golden.outputs["Result"], mix_cream.inputs["A"])

    # Warm Cycles Ambient Occlusion crevice shading
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.20
    ao.location = (240, 20)

    ao_range = nt.nodes.new("ShaderNodeMapRange")
    ao_range.location = (430, 20)
    ao_range.inputs["From Min"].default_value = 0.0
    ao_range.inputs["From Max"].default_value = 1.0
    ao_range.inputs["To Min"].default_value = 0.68
    ao_range.inputs["To Max"].default_value = 1.0
    nt.links.new(ao.outputs["AO"], ao_range.inputs["Value"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.location = (580, 240)
    mix_ao.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_cream.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao_range.outputs["Result"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    # Soft plush roughness & fur normal bump
    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.location = (440, -180)
    rough.inputs["From Min"].default_value = 0.2
    rough.inputs["From Max"].default_value = 0.8
    rough.inputs["To Min"].default_value = 0.78
    rough.inputs["To Max"].default_value = 0.92
    nt.links.new(fur_noise.outputs["Fac"], rough.inputs["Value"])
    nt.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (480, -340)
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.007
    nt.links.new(fur_noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def build_ear_mesh(side, col, mat):
    """Sculpt a plush, curved floppy golden-retriever ear framing Buster's cheeks."""
    bm = bmesh.new()
    profile = [
        (0.00, 0.000, 0.000, 0.048, 0.072),
        (-0.04, 0.024, 0.012, 0.056, 0.096),
        (-0.11, 0.044, 0.022, 0.050, 0.106),
        (-0.18, 0.055, 0.028, 0.042, 0.098),
        (-0.24, 0.056, 0.030, 0.030, 0.076),
        (-0.285, 0.048, 0.028, 0.018, 0.044),
        (-0.305, 0.042, 0.026, 0.000, 0.000),
    ]
    segs = 14
    root = t2b(side * 0.215, 0.855, 0.11)
    rings = []
    for dz, dx_out, dy_fwd, rx, ry in profile:
        cx = root.x + side * dx_out
        cy = root.y - dy_fwd
        cz = root.z + dz
        if rx <= 1e-5:
            rings.append([bm.verts.new((cx, cy, cz))])
        else:
            ring = []
            for s in range(segs):
                a = 2 * math.pi * s / segs
                vx = cx + math.cos(a) * rx
                vy = cy + math.sin(a) * ry
                ring.append(bm.verts.new((vx, vy, cz)))
            rings.append(ring)

    # Cap top
    top_center = bm.verts.new((root.x, root.y, root.z + 0.018))
    for s in range(segs):
        bm.faces.new((top_center, rings[0][s], rings[0][(s + 1) % segs]))

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        if len(r1) == 1:
            for s in range(segs):
                bm.faces.new((r0[s], r0[(s + 1) % segs], r1[0]))
        else:
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    ear = make_bmesh_obj(f"Ear_{'R' if side > 0 else 'L'}", bm, collection=col, material=mat)
    sub = ear.modifiers.new("Sub", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    apply_modifiers_and_transforms(ear)
    set_smooth_shading(ear)
    return ear


def build_bandana_meshes(col, bandana_mat, stripe_mat, tag_mat):
    """Draped coastal cyan kerchief bandana with folded collar ring, front triangle bib & gold tag."""
    parts = []

    # Sculpted cloth collar ring with slight organic folds
    bm = bmesh.new()
    major_segs = 28
    minor_segs = 10
    center = t2b(0.0, 0.56, 0.085)
    rings = []
    for i in range(major_segs):
        theta = 2 * math.pi * i / major_segs
        # Slightly lower in front (-Y -> theta around -pi/2)
        front_dip = -0.025 * max(0.0, -math.sin(theta))
        fold = 0.006 * math.sin(theta * 5.0)
        r_maj_x = 0.215
        r_maj_y = 0.205
        cx = center.x + math.cos(theta) * r_maj_x
        cy = center.y + math.sin(theta) * r_maj_y
        cz = center.z + front_dip + fold
        ring = []
        for j in range(minor_segs):
            phi = 2 * math.pi * j / minor_segs
            rad = 0.032 * (1.0 + 0.15 * math.cos(theta * 3.0))
            vx = cx + math.cos(theta) * math.cos(phi) * rad
            vy = cy + math.sin(theta) * math.cos(phi) * rad
            vz = cz + math.sin(phi) * rad * 1.15
            ring.append(bm.verts.new((vx, vy, vz)))
        rings.append(ring)
    for i in range(major_segs):
        inext = (i + 1) % major_segs
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jn], rings[i][jn]))
    collar = make_bmesh_obj("BandanaCollar", bm, collection=col, material=bandana_mat)
    parts.append(collar)

    # Draped triangular kerchief bib curving proudly OVER Buster's plump chest!
    bm_bib = bmesh.new()
    rows = 7
    cols = 7
    grid = []
    for r in range(rows):
        v = r / (rows - 1)  # 0 at collar -> 1 at bottom tip
        width = 0.175 * (1.0 - v * 0.90)
        z = 0.545 - v * 0.235
        # Chest front peaks near Blender y = -0.355 at z ~ 0.38; drape cleanly in front at -0.385
        y_surf = -0.295 - math.sin(v * math.pi * 0.88) * 0.095 - v * 0.018
        row_verts = []
        for c in range(cols):
            u = (c / (cols - 1)) * 2.0 - 1.0  # -1..1
            x = u * width
            y = y_surf + (u * u) * 0.062 + math.sin(u * 3.14) * 0.006 * (1 - v)
            row_verts.append(bm_bib.verts.new((x, y, z)))
        grid.append(row_verts)
    for r in range(rows - 1):
        for c in range(cols - 1):
            bm_bib.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    bib = make_bmesh_obj("BandanaBib", bm_bib, collection=col, material=bandana_mat)
    sol = bib.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.015
    sol.offset = 0.0
    sub = bib.modifiers.new("Sub", "SUBSURF")
    sub.levels = 1
    apply_modifiers_and_transforms(bib)
    set_smooth_shading(bib)
    parts.append(bib)

    # Little cloth bandana knot tucked at the back of the neck
    for side in (-1, 1):
        tail = add_ellipsoid(
            f"BandanaKnotTail_{side}",
            (side * 0.045, 0.53, -0.14),
            (0.028, 0.055, 0.018),
            rot_three=(0.4, 0, side * 0.45),
            segs=10,
            rings=8,
            col=col,
            mat=bandana_mat,
        )
        parts.append(tail)

    # Golden paw-coin collar charm hanging prominently below the collar
    tag = add_ellipsoid(
        "CollarGoldTag",
        (0.0, 0.518, 0.348),
        (0.036, 0.036, 0.016),
        segs=16,
        rings=10,
        col=col,
        mat=tag_mat,
    )
    parts.append(tag)

    return parts


def build_eyes_and_eyelids(col, fur_mat):
    """
    Build Buster's glossy dark puppy eyes with bright specular highlights AND
    sculpted upper eyelids with real Shape Keys ('Blink' and 'HappySquint')!
    """
    eye_mat = bpy.data.materials.new("BusterGlossyDark")
    eye_mat.use_nodes = True
    bsdf = eye_mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.025, 0.018, 0.014, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.10
    bsdf.inputs["Metallic"].default_value = 0.05
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.85

    glint_mat = bpy.data.materials.new("BusterEyeGlint")
    glint_mat.use_nodes = True
    gbsdf = glint_mat.node_tree.nodes.get("Principled BSDF")
    gbsdf.inputs["Base Color"].default_value = (1.0, 0.99, 0.96, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.05
    gbsdf.inputs["Emission Color"].default_value = (1.0, 0.99, 0.96, 1.0)
    gbsdf.inputs["Emission Strength"].default_value = 0.75

    gloss_parts = []
    # Glossy dark eyes + wet sculpted nose
    for side in (-1, 1):
        ex = side * 0.094
        eye = add_ellipsoid(
            f"Eye_{'R' if side > 0 else 'L'}",
            (ex, 0.808, 0.342),
            (0.044, 0.048, 0.038),
            segs=16,
            rings=12,
            col=col,
            mat=eye_mat,
        )
        gloss_parts.append(eye)

        # Primary eye catchlight
        glint1 = add_ellipsoid(
            f"EyeGlint1_{side}",
            (ex + 0.015, 0.828, 0.376),
            (0.014, 0.014, 0.008),
            segs=10,
            rings=8,
            col=col,
            mat=glint_mat,
        )
        gloss_parts.append(glint1)

        # Tiny secondary warm sparkle
        glint2 = add_ellipsoid(
            f"EyeGlint2_{side}",
            (ex - 0.014, 0.792, 0.374),
            (0.007, 0.007, 0.005),
            segs=8,
            rings=6,
            col=col,
            mat=glint_mat,
        )
        gloss_parts.append(glint2)

    # Sculpted puppy button nose (slightly heart-shaped!)
    nose_main = add_ellipsoid(
        "DogNoseMain",
        (0.0, 0.732, 0.456),
        (0.058, 0.042, 0.042),
        segs=16,
        rings=12,
        col=col,
        mat=eye_mat,
    )
    gloss_parts.append(nose_main)
    nose_glint = add_ellipsoid(
        "DogNoseGlint",
        (0.018, 0.748, 0.493),
        (0.013, 0.008, 0.006),
        segs=8,
        rings=6,
        col=col,
        mat=glint_mat,
    )
    gloss_parts.append(nose_glint)

    # Sculpted eyelid shells: tucked cleanly into the upper socket in Basis (100% bright wide-open eyes!),
    # smoothly enveloping the eyeball in 'Blink', and rising into happy crescents in 'HappySquint'.
    lid_parts = []
    for side in (-1, 1):
        ex = side * 0.096
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
        # Keep front hemisphere shell (y <= 0.1)
        del_verts = [v for v in bm.verts if v.co.y > 0.15]
        if del_verts:
            bmesh.ops.delete(bm, geom=del_verts, context="VERTS")
        lid = make_bmesh_obj(f"UpperLid_{side}", bm, collection=col, material=fur_mat)
        lid.scale = Vector((0.048, 0.042, 0.052))
        lid.location = t2b(ex, 0.808, 0.342)
        lid_parts.append(lid)

    eyelids = join_objects(lid_parts, "BusterEyelids")

    # Save full-closed eyelid coords before tucking Basis open into upper brow!
    closed_coords = [v.co.copy() for v in eyelids.data.vertices]
    eye_centers = {
        -1: t2b(-0.096, 0.808, 0.342),
        1: t2b(0.096, 0.808, 0.342),
    }

    # Tuck Basis vertices neatly inside the skull behind the eye so 100% of glossy eyes sparkle open!
    for i, v in enumerate(eyelids.data.vertices):
        side = -1 if v.co.x < 0 else 1
        c = eye_centers[side]
        rel = closed_coords[i] - c
        v.co = Vector((c.x + rel.x * 0.72, c.y + 0.032, c.z + 0.034 + rel.z * 0.12))

    eyelids.shape_key_add(name="Basis", from_mix=False)
    sk_blink = eyelids.shape_key_add(name="Blink", from_mix=False)
    sk_blink.value = 0.0
    sk_happy = eyelids.shape_key_add(name="HappySquint", from_mix=False)
    sk_happy.value = 0.0

    for i, closed_co in enumerate(closed_coords):
        side = -1 if closed_co.x < 0 else 1
        c = eye_centers[side]
        rel = closed_co - c
        sk_blink.data[i].co = closed_co.copy()
        # HappySquint: warm playful lower-cheek crescent puff rising from underneath the eye
        sk_happy.data[i].co = Vector((
            c.x + rel.x * 1.05,
            c.y + rel.y * 1.02,
            c.z - 0.018 + rel.z * 0.52,
        ))

    gloss_mesh = join_objects(gloss_parts, "BusterEyesAndNose")
    return gloss_mesh, eyelids


def build_armature(col):
    """Build BusterArmature matching DogCharacter's exact world pivots."""
    arm_data = bpy.data.armatures.new("BusterArmatureData")
    arm_obj = bpy.data.objects.new("BusterArmature", arm_data)
    link_obj(arm_obj, col)

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name, head_t, tail_t, parent_name=None, connected=False):
        b = eb.new(name)
        b.head = t2b(*head_t)
        b.tail = t2b(*tail_t)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    # Core spine & head hierarchy
    add_bone("Torso", (0.0, 0.0, 0.0), (0.0, 0.56, 0.08))
    add_bone("Neck", (0.0, 0.56, 0.08), (0.0, 0.74, 0.12), "Torso")
    add_bone("Head", (0.0, 0.74, 0.12), (0.0, 0.96, 0.16), "Neck")
    add_bone("Jaw", (0.0, 0.665, 0.24), (0.0, 0.65, 0.42), "Head")
    add_bone("Tongue", (0.0, 0.668, 0.34), (0.0, 0.60, 0.45), "Jaw")
    add_bone("Ear_L", (-0.21, 0.84, 0.10), (-0.25, 0.56, 0.12), "Head")
    add_bone("Ear_R", (0.21, 0.84, 0.10), (0.25, 0.56, 0.12), "Head")

    # 3-segment wagging fluffy tail matching DogCharacter tailBase/Mid/Tip
    add_bone("Tail_01", (0.0, 0.18, -0.26), (0.0, 0.28, -0.39), "Torso")
    add_bone("Tail_02", (0.0, 0.28, -0.39), (0.0, 0.38, -0.49), "Tail_01", connected=True)
    add_bone("Tail_03", (0.0, 0.38, -0.49), (0.0, 0.47, -0.56), "Tail_02", connected=True)

    # 2-bone IK front arms matching exact sitting rest pose!
    # Shoulder (±0.19, 0.40, 0.10), Elbow (±0.21, 0.23, 0.17), Wrist (±0.21, 0.09, 0.36), Paw tip (±0.21, 0.04, 0.48)
    for side, suf in ((-1, "L"), (1, "R")):
        add_bone(f"UpperArm_{suf}", (side * 0.19, 0.40, 0.10), (side * 0.205, 0.22, 0.16), "Torso")
        add_bone(f"Forearm_{suf}", (side * 0.205, 0.22, 0.16), (side * 0.21, 0.09, 0.35), f"UpperArm_{suf}", connected=True)
        add_bone(f"Paw_{suf}", (side * 0.21, 0.09, 0.35), (side * 0.21, 0.04, 0.48), f"Forearm_{suf}", connected=True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_smooth_buster_weights(body_obj, arm_obj, head_only=False):
    """
    Assign silky-smooth analytic vertex weights to BusterArmature bones so every joint
    (head, jaw, tongue, floppy ears, 3-segment tail, 2-bone IK front legs & paws)
    deforms seamlessly without Bone Heat failures or bleed artifacts.
    """
    for b in arm_obj.data.bones:
        if b.name not in body_obj.vertex_groups:
            body_obj.vertex_groups.new(name=b.name)

    def pt_seg_dist(p, a, b):
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-6)))
        return (p - (a + ab * t)).length, t

    # Key anatomical reference points in Blender space
    p_jaw = t2b(0.0, 0.655, 0.34)
    p_tongue_a, p_tongue_b = t2b(0.0, 0.668, 0.34), t2b(0.0, 0.59, 0.44)
    p_ear_l_a, p_ear_l_b = t2b(-0.21, 0.84, 0.10), t2b(-0.25, 0.55, 0.12)
    p_ear_r_a, p_ear_r_b = t2b(0.21, 0.84, 0.10), t2b(0.25, 0.55, 0.12)
    p_t1_a, p_t1_b = t2b(0.0, 0.18, -0.26), t2b(0.0, 0.28, -0.39)
    p_t2_b = t2b(0.0, 0.38, -0.49)
    p_t3_b = t2b(0.0, 0.47, -0.56)

    arms = {
        "L": (t2b(-0.19, 0.40, 0.10), t2b(-0.205, 0.22, 0.16), t2b(-0.21, 0.09, 0.35), t2b(-0.21, 0.04, 0.48)),
        "R": (t2b(0.19, 0.40, 0.10), t2b(0.205, 0.22, 0.16), t2b(0.21, 0.09, 0.35), t2b(0.21, 0.04, 0.48)),
    }

    for v in body_obj.data.vertices:
        idx = v.index
        p = v.co
        # Convert back to Three.js coords (tx, ty, tz) for intuitive anatomical zones
        tx, ty, tz = p.x, p.z, -p.y

        if head_only:
            body_obj.vertex_groups["Head"].add([idx], 1.0, "REPLACE")
            continue

        weights = {}

        # 1. Tongue (pink protruding tongue below jaw)
        dtong, _ = pt_seg_dist(p, p_tongue_a, p_tongue_b)
        if dtong < 0.055 and ty < 0.675 and tz > 0.33 and abs(tx) < 0.065:
            weights["Tongue"] = 1.0

        # 2. Lower Jaw (chin & lower muzzle under mouth opening)
        elif ty < 0.688 and ty > 0.585 and tz > 0.22 and abs(tx) < 0.135:
            jaw_w = min(1.0, max(0.0, (0.692 - ty) / 0.045))
            weights["Jaw"] = jaw_w
            if jaw_w < 1.0:
                weights["Head"] = 1.0 - jaw_w

        # 3. Floppy Ears (left/right side cushions outside skull radius)
        elif abs(tx) > 0.185 and ty > 0.51 and ty < 0.89 and tz > -0.04 and tz < 0.24:
            if tx < 0:
                d_ear, t_ear = pt_seg_dist(p, p_ear_l_a, p_ear_l_b)
                if d_ear < 0.115:
                    w_e = min(1.0, max(0.0, (abs(tx) - 0.185) / 0.035))
                    weights["Ear_L"] = w_e
                    if w_e < 1.0:
                        weights["Head"] = 1.0 - w_e
            else:
                d_ear, t_ear = pt_seg_dist(p, p_ear_r_a, p_ear_r_b)
                if d_ear < 0.115:
                    w_e = min(1.0, max(0.0, (abs(tx) - 0.185) / 0.035))
                    weights["Ear_R"] = w_e
                    if w_e < 1.0:
                        weights["Head"] = 1.0 - w_e

        # 4. Tail (3 smooth overlapping segments behind z < -0.22)
        if not weights and tz < -0.23 and abs(tx) < 0.13:
            d1, t1 = pt_seg_dist(p, p_t1_a, p_t1_b)
            d2, t2 = pt_seg_dist(p, p_t1_b, p_t2_b)
            d3, t3 = pt_seg_dist(p, p_t2_b, p_t3_b)
            min_d = min(d1, d2, d3)
            if min_d < 0.11:
                # Smooth linear progression along tail length
                tail_prog = max(0.0, min(1.0, (-0.24 - tz) / 0.34))
                if tail_prog < 0.35:
                    w = tail_prog / 0.35
                    weights["Torso"] = (1.0 - w) * 0.4
                    weights["Tail_01"] = 0.6 + w * 0.4
                elif tail_prog < 0.70:
                    w = (tail_prog - 0.35) / 0.35
                    weights["Tail_01"] = 1.0 - w
                    weights["Tail_02"] = w
                else:
                    w = (tail_prog - 0.70) / 0.30
                    weights["Tail_02"] = 1.0 - w
                    weights["Tail_03"] = w

        # 5. Front 2-Bone IK Arms & Paws
        if not weights and abs(tx) > 0.11 and tz > 0.06 and ty < 0.46:
            suf = "L" if tx < 0 else "R"
            sh, el, wr, tip = arms[suf]
            du, tu = pt_seg_dist(p, sh, el)
            df, tf = pt_seg_dist(p, el, wr)
            dp, tp = pt_seg_dist(p, wr, tip)

            # Check if vertex belongs to front arm/paw (versus tucked hind paw at |x|>0.22, z<0.18)
            is_front_arm = (tz > 0.20) or (ty > 0.15 and tz > 0.06 and min(du, df) < 0.105)
            if is_front_arm and min(du, df, dp) < 0.14:
                if dp <= df and tz > 0.25 and ty < 0.13:
                    w_paw = min(1.0, max(0.0, (tz - 0.25) / 0.06))
                    weights[f"Paw_{suf}"] = w_paw
                    if w_paw < 1.0:
                        weights[f"Forearm_{suf}"] = 1.0 - w_paw
                elif df < du:
                    blend_el = max(0.0, min(1.0, (tf - 0.0) / 0.25))
                    weights[f"Forearm_{suf}"] = 0.5 + 0.5 * blend_el
                    if blend_el < 1.0:
                        weights[f"UpperArm_{suf}"] = 0.5 * (1.0 - blend_el)
                else:
                    # Smooth shoulder blend into Torso at top of upper arm
                    w_arm = min(1.0, max(0.0, (tu - 0.05) / 0.32))
                    weights[f"UpperArm_{suf}"] = w_arm
                    if w_arm < 1.0:
                        weights["Torso"] = 1.0 - w_arm

        # 6. Head & Neck smooth transition (above collar at ty ~ 0.58..0.64)
        if not weights:
            if ty >= 0.64:
                weights["Head"] = 1.0
            elif ty >= 0.57:
                w_h = (ty - 0.57) / 0.07
                weights["Head"] = w_h
                weights["Torso"] = 1.0 - w_h
            else:
                weights["Torso"] = 1.0

        # Normalize & assign
        total = sum(weights.values()) or 1.0
        for bname, wval in weights.items():
            if wval > 1e-4:
                body_obj.vertex_groups[bname].add([idx], wval / total, "REPLACE")

    # Bind object to armature modifier
    body_obj.parent = arm_obj
    mod = body_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj


def build_buster():
    reset_scene()
    col = ensure_collection("BusterDog")

    fur_mat = create_buster_coat_shader()
    ear_mat = create_principled_material(
        "BusterEarFur",
        base_color=srgb(0.54, 0.28, 0.09),
        noise_color_dark=srgb(0.40, 0.19, 0.05),
        roughness=0.86,
        noise_scale=28.0,
        bump_strength=0.10,
        ao_distance=0.18,
        ao_strength=0.38,
    )
    bandana_mat = create_principled_material(
        "BusterBandana",
        base_color=srgb(0.04, 0.72, 0.84),
        noise_color_dark=srgb(0.02, 0.56, 0.68),
        roughness=0.72,
        noise_scale=52.0,
        bump_strength=0.10,
        ao_distance=0.14,
        ao_strength=0.35,
    )
    stripe_mat = create_principled_material(
        "BusterBandanaStripe",
        base_color=srgb(0.97, 0.99, 1.0),
        noise_color_dark=srgb(0.88, 0.93, 0.96),
        roughness=0.68,
        noise_scale=36.0,
        bump_strength=0.04,
        ao_distance=0.1,
        ao_strength=0.25,
    )
    tag_mat = create_principled_material(
        "BusterGoldTag",
        base_color=srgb(0.99, 0.80, 0.18),
        noise_color_dark=srgb(0.88, 0.64, 0.10),
        roughness=0.28,
        metallic=0.50,
        noise_scale=20.0,
        bump_strength=0.03,
        ao_distance=0.08,
        ao_strength=0.22,
    )
    tongue_mat = create_principled_material(
        "BusterTongue",
        base_color=srgb(0.96, 0.34, 0.48),
        noise_color_dark=srgb(0.84, 0.22, 0.34),
        roughness=0.34,
        noise_scale=26.0,
        bump_strength=0.05,
        ao_distance=0.08,
        ao_strength=0.24,
    )
    claw_mat = create_principled_material(
        "BusterClaws",
        base_color=srgb(0.22, 0.15, 0.10),
        noise_color_dark=srgb(0.14, 0.09, 0.06),
        roughness=0.45,
        noise_scale=24.0,
        bump_strength=0.04,
        ao_distance=0.06,
        ao_strength=0.25,
    )

    # 1. Organic continuous body clay primitives (fused via Voxel Remesh -> Smooth -> Decimate!)
    clay_parts = []

    # Pear-shaped sitting torso + plump chest + soft neck column
    clay_parts.append(add_ellipsoid("TorsoLower", (0.0, 0.26, -0.02), (0.31, 0.26, 0.30), col=col))
    clay_parts.append(add_ellipsoid("TorsoUpper", (0.0, 0.44, 0.05), (0.26, 0.24, 0.24), col=col))
    clay_parts.append(add_ellipsoid("ChestPuff", (0.0, 0.38, 0.20), (0.19, 0.21, 0.16), col=col))
    clay_parts.append(add_ellipsoid("NeckBridge", (0.0, 0.59, 0.09), (0.155, 0.15, 0.15), col=col))

    # Tucked sitting haunches + hind paws with sculpted rounded toes
    for side in (-1, 1):
        clay_parts.append(add_ellipsoid(f"Haunch_{side}", (side * 0.24, 0.19, -0.04), (0.135, 0.17, 0.18), col=col))
        clay_parts.append(add_ellipsoid(f"HindPaw_{side}", (side * 0.255, 0.052, 0.125), (0.095, 0.054, 0.125), col=col))
        for toe_off in (-0.038, 0.0, 0.038):
            clay_parts.append(
                add_ellipsoid(
                    f"HindToe_{side}_{toe_off:.2f}",
                    (side * 0.255 + toe_off, 0.038, 0.22),
                    (0.028, 0.028, 0.036),
                    col=col,
                )
            )

    # Sculpted Puppy Head: broad cheerful rounded cranium + puffy cheeks + soft brow tufts + cute muzzle
    clay_parts.append(add_ellipsoid("Cranium", (0.0, 0.78, 0.125), (0.262, 0.222, 0.242), col=col))
    clay_parts.append(add_ellipsoid("ForeheadRound", (0.0, 0.87, 0.165), (0.205, 0.115, 0.175), col=col))
    for side in (-1, 1):
        clay_parts.append(add_ellipsoid(f"Cheek_{side}", (side * 0.155, 0.72, 0.225), (0.122, 0.098, 0.115), col=col))
        clay_parts.append(add_ellipsoid(f"Brow_{side}", (side * 0.095, 0.885, 0.305), (0.058, 0.032, 0.044), col=col))
    clay_parts.append(add_ellipsoid("SnoutBridge", (0.0, 0.745, 0.32), (0.100, 0.072, 0.122), col=col))
    clay_parts.append(add_ellipsoid("UpperMuzzle", (0.0, 0.715, 0.355), (0.140, 0.068, 0.130), col=col))
    # Cute puffed whisker pads creating a gentle puppy smile line
    for side in (-1, 1):
        clay_parts.append(add_ellipsoid(f"WhiskerPad_{side}", (side * 0.064, 0.702, 0.412), (0.068, 0.050, 0.058), col=col))
    # Lower jaw & soft chin slightly below smile so happy tongue hangs cleanly over chin
    clay_parts.append(add_ellipsoid("LowerJaw", (0.0, 0.625, 0.325), (0.096, 0.040, 0.108), col=col))

    # Fluffy curving 3-segment tail (curved upward behind Buster)
    tail_pts = [
        (t2b(0.0, 0.18, -0.24), 0.068),
        (t2b(0.0, 0.26, -0.37), 0.062),
        (t2b(0.0, 0.37, -0.48), 0.058),
        (t2b(0.0, 0.47, -0.55), 0.042),
    ]
    for i in range(len(tail_pts) - 1):
        clay_parts.append(
            add_limb_between(
                f"TailSeg_{i}",
                tail_pts[i][0],
                tail_pts[i + 1][0],
                tail_pts[i][1],
                tail_pts[i + 1][1],
                segs=14,
                col=col,
            )
        )

    # Organic 2-bone IK front arms & sculpted 4-toed mittens (matching exact sitting rest pose!)
    for side in (-1, 1):
        p_sh = t2b(side * 0.19, 0.40, 0.10)
        p_el = t2b(side * 0.205, 0.22, 0.16)
        p_wr = t2b(side * 0.21, 0.09, 0.35)
        clay_parts.append(add_limb_between(f"ArmUpper_{side}", p_sh, p_el, 0.088, 0.072, segs=14, col=col))
        clay_parts.append(add_limb_between(f"ArmLower_{side}", p_el, p_wr, 0.070, 0.064, segs=14, col=col))
        # Plump paw mitten + 4 sculpted rounded dog toes
        clay_parts.append(add_ellipsoid(f"FrontPaw_{side}", (side * 0.21, 0.056, 0.375), (0.108, 0.062, 0.118), col=col))
        for t_idx, tx_off in enumerate((-0.062, -0.021, 0.021, 0.062)):
            z_push = 0.015 if t_idx in (1, 2) else 0.0
            clay_parts.append(
                add_ellipsoid(
                    f"FrontToe_{side}_{t_idx}",
                    (side * 0.21 + tx_off, 0.040, 0.465 + z_push),
                    (0.031, 0.032, 0.042),
                    col=col,
                )
            )

    # Fuse all continuous body clay into ONE silky-smooth sculpted dog silhouette!
    body_sculpt = voxel_fuse_sculpt(
        clay_parts,
        name="BusterBodySculpt",
        voxel_size=0.016,
        smooth_iters=6,
        decimate_ratio=0.095,
        mat=fur_mat,
    )

    # 2. Separate sculpted accent parts that join into BusterBody BEFORE Cycles PBR bake
    accent_parts = [body_sculpt]
    accent_parts.append(build_ear_mesh(-1, col, ear_mat))
    accent_parts.append(build_ear_mesh(1, col, ear_mat))
    accent_parts.extend(build_bandana_meshes(col, bandana_mat, stripe_mat, tag_mat))

    # Happy lolling curved pink puppy tongue hanging cheerfully out of his smile!
    tongue = add_ellipsoid(
        "DogTongue",
        (0.0, 0.642, 0.422),
        (0.044, 0.017, 0.074),
        rot_three=(0.72, 0, 0),
        segs=14,
        rings=10,
        col=col,
        mat=tongue_mat,
    )
    accent_parts.append(tongue)

    # Little sculpted dark paw claw tips on both front paws
    for side in (-1, 1):
        for t_idx, tx_off in enumerate((-0.062, -0.021, 0.021, 0.062)):
            z_push = 0.015 if t_idx in (1, 2) else 0.0
            claw = add_ellipsoid(
                f"Claw_{side}_{t_idx}",
                (side * 0.21 + tx_off, 0.022, 0.502 + z_push),
                (0.014, 0.014, 0.024),
                rot_three=(0.35, 0, 0),
                segs=8,
                rings=6,
                col=col,
                mat=claw_mat,
            )
            accent_parts.append(claw)

    buster_body = join_objects(accent_parts, "BusterBody")

    # Bake ALL fur, ears, bandana, tag, tongue & claws + Cycles AO into 1 single PBR material!
    baked_body_mat = bake_object_to_single_pbr_material(
        buster_body,
        mat_name="BusterBakedPBR",
        tex_size=512,
        bake_normal=True,
        bake_roughness=True,
        samples=16,
        margin=6,
    )

    # 3. Build glossy eyes, wet nose, and Shape-Keyed Eyelids (Blink + HappySquint)
    lid_fur_mat = bpy.data.materials.new("BusterEyelidFur")
    lid_fur_mat.use_nodes = True
    lbsdf = lid_fur_mat.node_tree.nodes.get("Principled BSDF")
    lbsdf.inputs["Base Color"].default_value = srgb(0.76, 0.48, 0.21)
    lbsdf.inputs["Roughness"].default_value = 0.85

    gloss_mesh, eyelids_mesh = build_eyes_and_eyelids(col, lid_fur_mat)

    # 4. Build Armature and bind all 3 meshes cleanly!
    arm_obj = build_armature(col)
    assign_smooth_buster_weights(buster_body, arm_obj, head_only=False)
    assign_smooth_buster_weights(gloss_mesh, arm_obj, head_only=True)
    assign_smooth_buster_weights(eyelids_mesh, arm_obj, head_only=True)

    # 5. Export Mouth Anchor empty parented to Head bone
    mouth_anchor = bpy.data.objects.new("Anchor_Mouth", None)
    link_obj(mouth_anchor, col)
    mouth_anchor.location = t2b(0.0, 0.72, 0.40)
    mouth_anchor.parent = arm_obj
    mouth_anchor.parent_type = "BONE"
    mouth_anchor.parent_bone = "Head"

    # Keep materials clean (BusterBakedPBR + BusterGlossyDark + BusterEyeGlint + BusterEyelidFur = 4)
    # Merge lid material onto baked mat or keep 4 tiny materials (total draw calls = 3-4 meshes!)
    save_blend_and_export_glb(
        blend_path="assets-src/blender/buster.blend",
        glb_path="public/models/characters/buster.glb",
        required_objects=["BusterBody", "BusterEyesAndNose", "BusterEyelids", "BusterArmature", "Anchor_Mouth"],
        required_bones=[
            "Torso", "Neck", "Head", "Jaw", "Tongue", "Ear_L", "Ear_R",
            "Tail_01", "Tail_02", "Tail_03",
            "UpperArm_L", "Forearm_L", "Paw_L",
            "UpperArm_R", "Forearm_R", "Paw_R",
        ],
        max_triangles=9500,
        max_materials=4,
        webp_quality=84,
    )


if __name__ == "__main__":
    build_buster()
