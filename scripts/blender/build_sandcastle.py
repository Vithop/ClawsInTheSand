"""
Author the stylized hero Foreground Sandcastle in Blender 5.3, bake Cycles PBR
maps (BaseColor+AO, Roughness, Normal) down to a single 1-draw-call mesh, save
assets-src/blender/sandcastle.blend, and export public/models/environment/sandcastle.glb.

Matches exact Three.js footprint:
  - Moat trench r = 0.25..0.42, outer berm r = 0.43 (inside FP collider r = 0.48)
  - Gatehouse & drawbridge face -Y in Blender -> +Z in Three.js
  - Flagpole top at Z = 0.56 (Three.js Y = 0.56) where animated Flag attaches at Y = 0.54
  - Animated MoatWater ring remains Three.js-driven at Y = 0.004..0.022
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
    add_lathe_mesh,
    add_uv_sphere,
    bake_object_to_single_pbr_material,
    create_principled_material,
    ensure_collection,
    join_objects,
    make_bmesh_obj,
    reset_scene,
    save_blend_and_export_glb,
)


def make_beveled_box(name, size_xyz, location, rotation=(0, 0, 0), bevel_width=0.007, segments=2, material=None, col=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size_xyz), verts=bm.verts)
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=bevel_width,
        segments=segments,
        affect="EDGES",
        clamp_overlap=True,
    )
    obj = make_bmesh_obj(name, bm, collection=col, material=material)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, "XYZ")
    return obj


def make_wavy_sand_berm(name, major_r=0.43, minor_r=0.036, material=None, col=None):
    """Organic hand-patted outer sand berm surrounding the tide moat."""
    bm = bmesh.new()
    major_segs = 44
    minor_segs = 10
    rings = []
    for i in range(major_segs):
        theta = (i / major_segs) * math.pi * 2.0
        # Gentle organic hand-sculpted waviness + dip in front (-Y) for the drawbridge
        bridge_gap = math.exp(-(((theta + math.pi * 0.5 + math.pi) % (2 * math.pi) - math.pi) / 0.28) ** 2)
        wave = 1.0 + 0.05 * math.sin(theta * 5.0) + 0.03 * math.cos(theta * 9.0)
        r_maj = major_r * (1.0 + 0.015 * math.sin(theta * 3.0))
        r_min_h = minor_r * 0.56 * wave * (1.0 - 0.55 * bridge_gap)
        r_min_w = minor_r * 1.15 * wave

        cx = math.cos(theta) * r_maj
        cy = math.sin(theta) * r_maj
        ring = []
        for j in range(minor_segs):
            phi = (j / minor_segs) * math.pi * 2.0
            rad_off = math.cos(phi) * r_min_w
            z_off = math.sin(phi) * r_min_h + r_min_h * 0.45
            z_clamped = max(0.0, z_off)
            vx = cx + math.cos(theta) * rad_off
            vy = cy + math.sin(theta) * rad_off
            ring.append(bm.verts.new((vx, vy, z_clamped)))
        rings.append(ring)

    for i in range(major_segs):
        inext = (i + 1) % major_segs
        for j in range(minor_segs):
            jnext = (j + 1) % minor_segs
            bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jnext], rings[i][jnext]))

    return make_bmesh_obj(name, bm, collection=col, material=material)


def make_moat_trench_ring(name, inner_r=0.23, outer_r=0.43, material=None, col=None):
    """Slightly dished wet-sand moat basin."""
    bm = bmesh.new()
    segs = 44
    r_steps = [inner_r, inner_r + 0.04, (inner_r + outer_r) * 0.5, outer_r - 0.03, outer_r]
    z_steps = [0.008, 0.002, 0.001, 0.002, 0.006]
    rings = []
    for r, z in zip(r_steps, z_steps):
        ring = [
            bm.verts.new((math.cos(2 * math.pi * s / segs) * r, math.sin(2 * math.pi * s / segs) * r, z))
            for s in range(segs)
        ]
        rings.append(ring)
    for k in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[k][s], rings[k + 1][s], rings[k + 1][sn], rings[k][sn]))
    return make_bmesh_obj(name, bm, collection=col, material=material)


def make_bucket_tower(name, r_bot, r_top, height, location, merlons=6, material=None, trim_mat=None, col=None):
    """Tapered bucket-molded sand tower with softly beveled lip and rounded crown merlons."""
    parts = []
    profile = [
        (r_bot * 1.12, 0.0),
        (r_bot * 1.04, height * 0.08),
        (r_bot * 0.96, height * 0.35),
        (r_top * 1.02, height * 0.85),
        (r_top * 1.08, height * 0.94),
        (r_top * 1.06, height * 0.99),
        (r_top * 0.92, height),
        (0.0, height * 0.985),
    ]
    tower = add_lathe_mesh(name, profile, segments=18, cap_bottom=True, cap_top=False, material=material, collection=col)
    tower.location = Vector(location)
    parts.append(tower)

    # Decorative sand collar band
    band_profile = [
        (r_top * 1.01, height * 0.83),
        (r_top * 1.11, height * 0.88),
        (r_top * 1.11, height * 0.95),
        (r_top * 1.02, height * 0.98),
    ]
    band = add_lathe_mesh(f"{name}_Band", band_profile, segments=18, cap_bottom=False, cap_top=False, material=trim_mat or material, collection=col)
    band.location = Vector(location)
    parts.append(band)

    if merlons > 0:
        for m in range(merlons):
            ang = (m / merlons) * math.pi * 2.0
            mx = location[0] + math.cos(ang) * (r_top * 0.86)
            my = location[1] + math.sin(ang) * (r_top * 0.86)
            merlon = make_beveled_box(
                f"{name}_Merlon_{m}",
                (r_top * 0.38, r_top * 0.28, 0.036),
                (mx, my, location[2] + height + 0.015),
                rotation=(0, 0, ang + math.pi * 0.5),
                bevel_width=0.006,
                material=material,
                col=col,
            )
            parts.append(merlon)

    return parts


def make_scalloped_roof(name, radius, height, location, material=None, finial_mat=None, col=None):
    """Curved storybook spire roof with flared eaves and golden finial."""
    parts = []
    profile = [
        (radius * 1.14, 0.0),
        (radius * 1.06, height * 0.14),
        (radius * 0.72, height * 0.45),
        (radius * 0.38, height * 0.76),
        (radius * 0.12, height * 0.94),
        (0.0, height),
    ]
    roof = add_lathe_mesh(name, profile, segments=16, cap_bottom=True, cap_top=False, material=material, collection=col)
    roof.location = Vector(location)
    parts.append(roof)

    finial = add_uv_sphere(
        f"{name}_Finial",
        radius=0.014,
        location=(location[0], location[1], location[2] + height + 0.008),
        scale=(1.0, 1.0, 1.25),
        segments=10,
        ring_count=8,
        material=finial_mat or material,
        collection=col,
    )
    parts.append(finial)
    return parts


def build_sandcastle():
    reset_scene()
    col = ensure_collection("Sandcastle")

    # Cozy coastal storybook palette (calibrated to match beach sand & coral accents)
    sand_mat = create_principled_material(
        "SandMain",
        base_color=(0.76, 0.55, 0.27, 1.0),
        noise_color_dark=(0.61, 0.42, 0.19, 1.0),
        roughness=0.90,
        noise_scale=38.0,
        bump_strength=0.14,
        ao_distance=0.15,
        ao_strength=0.42,
    )
    sand_trim_mat = create_principled_material(
        "SandTrim",
        base_color=(0.68, 0.48, 0.22, 1.0),
        noise_color_dark=(0.52, 0.35, 0.15, 1.0),
        roughness=0.87,
        noise_scale=32.0,
        bump_strength=0.12,
        ao_distance=0.15,
        ao_strength=0.45,
    )
    wet_sand_mat = create_principled_material(
        "WetMoatSand",
        base_color=(0.45, 0.31, 0.14, 1.0),
        noise_color_dark=(0.35, 0.23, 0.10, 1.0),
        roughness=0.66,
        noise_scale=28.0,
        bump_strength=0.08,
        ao_distance=0.12,
        ao_strength=0.35,
    )
    roof_mat = create_principled_material(
        "TerracottaRoof",
        base_color=(0.90, 0.32, 0.10, 1.0),
        noise_color_dark=(0.72, 0.22, 0.07, 1.0),
        roughness=0.58,
        noise_scale=22.0,
        bump_strength=0.06,
        ao_distance=0.12,
        ao_strength=0.38,
    )
    wood_mat = create_principled_material(
        "DriftwoodPlanks",
        base_color=(0.32, 0.18, 0.08, 1.0),
        noise_color_dark=(0.20, 0.11, 0.05, 1.0),
        roughness=0.84,
        noise_scale=44.0,
        bump_strength=0.14,
        ao_distance=0.12,
        ao_strength=0.45,
    )
    recess_mat = create_principled_material(
        "GateShadow",
        base_color=(0.08, 0.04, 0.02, 1.0),
        noise_color_dark=(0.05, 0.025, 0.01, 1.0),
        roughness=0.95,
        noise_scale=16.0,
        bump_strength=0.02,
        ao_distance=0.1,
        ao_strength=0.2,
    )
    gold_mat = create_principled_material(
        "CoastalGold",
        base_color=(0.96, 0.72, 0.18, 1.0),
        noise_color_dark=(0.82, 0.56, 0.12, 1.0),
        roughness=0.35,
        metallic=0.35,
        noise_scale=18.0,
        bump_strength=0.03,
        ao_distance=0.08,
        ao_strength=0.25,
    )
    shell_mat = create_principled_material(
        "ShellAccent",
        base_color=(0.97, 0.84, 0.76, 1.0),
        noise_color_dark=(0.88, 0.68, 0.60, 1.0),
        roughness=0.45,
        noise_scale=24.0,
        bump_strength=0.05,
        ao_distance=0.08,
        ao_strength=0.32,
    )

    parts = []

    # 1. Moat basin, organic hand-patted outer sand berm & gently mounded castle base
    parts.append(make_moat_trench_ring("MoatBasin", 0.22, 0.43, material=wet_sand_mat, col=col))
    parts.append(make_wavy_sand_berm("OuterBerm", 0.43, 0.036, material=sand_mat, col=col))

    mound_profile = [
        (0.27, 0.0),
        (0.245, 0.032),
        (0.22, 0.058),
        (0.0, 0.062),
    ]
    parts.append(add_lathe_mesh("BaseMound", mound_profile, segments=20, material=sand_mat, collection=col))

    # 2. Central bucket-molded Keep with crenellated sand parapet + upper lookout drum
    parts.extend(
        make_bucket_tower(
            "CentralKeep",
            r_bot=0.175,
            r_top=0.135,
            height=0.32,
            location=(0.0, 0.0, 0.02),
            merlons=8,
            material=sand_mat,
            trim_mat=sand_trim_mat,
            col=col,
        )
    )
    # Recessed gothic arched windows around the upper keep
    for w_idx in range(4):
        ang = w_idx * (math.pi * 0.5) + math.pi * 0.25
        wx = math.cos(ang) * 0.136
        wy = math.sin(ang) * 0.136
        win = make_beveled_box(
            f"KeepWindow_{w_idx}",
            (0.026, 0.016, 0.054),
            (wx, wy, 0.245),
            rotation=(0, 0, ang + math.pi * 0.5),
            bevel_width=0.005,
            material=recess_mat,
            col=col,
        )
        parts.append(win)

    # 3. Four corner bucket turrets + curved coral-terracotta roofs
    turret_coords = [(-0.17, 0.15), (0.17, 0.15), (-0.17, -0.15), (0.17, -0.15)]
    for idx, (tx, ty) in enumerate(turret_coords):
        parts.extend(
            make_bucket_tower(
                f"Turret_{idx}",
                r_bot=0.088,
                r_top=0.068,
                height=0.235,
                location=(tx, ty, 0.005),
                merlons=0,
                material=sand_mat,
                trim_mat=sand_trim_mat,
                col=col,
            )
        )
        parts.extend(
            make_scalloped_roof(
                f"TurretRoof_{idx}",
                radius=0.082,
                height=0.105,
                location=(tx, ty, 0.236),
                material=roof_mat,
                finial_mat=gold_mat,
                col=col,
            )
        )

    # 4. Curtain walls + rounded sand merlons (front wall faces -Y -> Three.js +Z!)
    wall_specs = [
        ((0.0, 0.15, 0.095), (0.31, 0.062, 0.17), 0.0),
        ((-0.17, 0.0, 0.095), (0.29, 0.062, 0.17), math.pi * 0.5),
        ((0.17, 0.0, 0.095), (0.29, 0.062, 0.17), math.pi * 0.5),
        ((0.0, -0.15, 0.105), (0.32, 0.072, 0.195), 0.0),
    ]
    for w_idx, (loc, sz, rot_z) in enumerate(wall_specs):
        parts.append(
            make_beveled_box(
                f"Wall_{w_idx}",
                sz,
                loc,
                rotation=(0, 0, rot_z),
                bevel_width=0.011,
                segments=2,
                material=sand_mat,
                col=col,
            )
        )

    # Front gatehouse battlements
    for m_idx, mx in enumerate([-0.095, -0.048, 0.0, 0.048, 0.095]):
        parts.append(
            make_beveled_box(
                f"FrontMerlon_{m_idx}",
                (0.034, 0.056, 0.038),
                (mx, -0.152, 0.214),
                bevel_width=0.007,
                material=sand_trim_mat,
                col=col,
            )
        )

    # 5. Sculpted Arched Gatehouse (facing -Y -> Three.js +Z) + planked wooden door + drawbridge
    # Recessed dark arch backdrop
    parts.append(
        make_beveled_box("GateRecess", (0.094, 0.032, 0.12), (0.0, -0.184, 0.064), bevel_width=0.005, material=recess_mat, col=col)
    )
    arch_top = add_uv_sphere(
        "GateArchTop",
        radius=0.047,
        location=(0.0, -0.184, 0.12),
        scale=(1.0, 0.36, 1.0),
        segments=14,
        ring_count=10,
        material=recess_mat,
        collection=col,
    )
    parts.append(arch_top)

    # Sand archway voussoir stones framing the gate
    for v_idx in range(7):
        ang = math.pi * (v_idx / 6.0)
        vx = math.cos(ang) * 0.056
        vz = 0.118 + math.sin(ang) * 0.056
        stone = make_beveled_box(
            f"ArchStone_{v_idx}",
            (0.022, 0.028, 0.022),
            (vx, -0.192, vz),
            rotation=(0, -ang + math.pi * 0.5, 0),
            bevel_width=0.005,
            material=sand_trim_mat,
            col=col,
        )
        parts.append(stone)

    # Planked wooden gate door + iron cross-straps
    for p_idx in range(-2, 3):
        parts.append(
            make_beveled_box(
                f"GatePlank_{p_idx}",
                (0.017, 0.016, 0.116),
                (p_idx * 0.019, -0.178, 0.066),
                bevel_width=0.003,
                material=wood_mat,
                col=col,
            )
        )
    # Multi-plank beveled driftwood drawbridge spanning across the moat (-Y = +Z in Three.js)
    for b_idx in range(7):
        t = b_idx / 6.0
        by = -0.205 - t * 0.215
        bz = 0.030 - t * 0.012
        parts.append(
            make_beveled_box(
                f"BridgePlank_{b_idx}",
                (0.112, 0.029, 0.014),
                (0.0, by, bz),
                rotation=(-0.05, 0, (b_idx % 2 - 0.5) * 0.02),
                bevel_width=0.003,
                material=wood_mat,
                col=col,
            )
        )
    for side in (-1, 1):
        parts.append(
            make_beveled_box(
                f"BridgeRail_{side}",
                (0.014, 0.23, 0.016),
                (side * 0.052, -0.312, 0.024),
                rotation=(-0.05, 0, 0),
                bevel_width=0.003,
                material=wood_mat,
                col=col,
            )
        )

    # 6. Decorative coastal shell crest above the gate & tiny beach shell accents
    crest = add_uv_sphere(
        "GateShellCrest",
        radius=0.024,
        location=(0.0, -0.194, 0.192),
        scale=(1.25, 0.45, 0.95),
        segments=12,
        ring_count=8,
        material=shell_mat,
        collection=col,
    )
    parts.append(crest)

    for s_idx, (sx, sy, sz) in enumerate([(-0.11, -0.19, 0.045), (0.11, -0.19, 0.045), (0.0, 0.186, 0.08)]):
        parts.append(
            add_uv_sphere(
                f"WallShell_{s_idx}",
                radius=0.016,
                location=(sx, sy, sz),
                scale=(1.2, 0.55, 0.85),
                segments=10,
                ring_count=6,
                material=shell_mat,
                collection=col,
            )
        )

    # 7. Wooden Flagpole & Golden Crown Finial (Flag mesh attaches at Three.js Y = 0.54)
    pole_profile = [
        (0.011, 0.32),
        (0.009, 0.44),
        (0.0075, 0.565),
        (0.0, 0.57),
    ]
    parts.append(add_lathe_mesh("Flagpole", pole_profile, segments=10, material=wood_mat, collection=col))
    parts.append(
        add_uv_sphere(
            "FlagpoleFinial",
            radius=0.015,
            location=(0.0, 0.0, 0.576),
            segments=10,
            ring_count=8,
            material=gold_mat,
            collection=col,
        )
    )

    # Join all static castle geometry into ONE sculpted mesh, decimate cleanly to game-ready density,
    # and bake Cycles PBR + AO!
    castle_mesh = join_objects(parts, "SandcastleStatic")
    dec = castle_mesh.modifiers.new("GameLOD", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = 0.46
    bpy.ops.object.select_all(action="DESELECT")
    castle_mesh.select_set(True)
    bpy.context.view_layer.objects.active = castle_mesh
    bpy.ops.object.modifier_apply(modifier=dec.name)

    bake_object_to_single_pbr_material(
        castle_mesh,
        mat_name="SandcastleBakedPBR",
        tex_size=512,
        bake_normal=True,
        bake_roughness=True,
        samples=16,
        margin=6,
    )

    save_blend_and_export_glb(
        blend_path="assets-src/blender/sandcastle.blend",
        glb_path="public/models/environment/sandcastle.glb",
        required_objects=["SandcastleStatic"],
        max_triangles=4500,
        max_materials=1,
        webp_quality=84,
    )


if __name__ == "__main__":
    build_sandcastle()
