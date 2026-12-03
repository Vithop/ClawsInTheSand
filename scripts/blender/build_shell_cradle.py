"""
Author the hero Fluted Scallop Shell Cradle (`shell_cradle.glb`) in Blender 5.3.
Replaces the 11-mesh procedural bowl + ribs + cushion with a single organically fluted,
Cycles-baked pearlescent scallop shell and plush buttoned velvet cushion (1 draw call!).

Matches exact Three.js footprint of buildShellCradle() in kittenSouvenirBuilder.ts:
  - Centered at (0, 0, 0), radius ~0.31 X, ~0.30 Z, bowl floor at Y ~ 0.01, rim at Y ~ 0.08
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import bpy
import bmesh
from mathutils import Vector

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


def srgb(r, g, b, a=1.0):
    def c(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(r), c(g), c(b), a)


def build_fluted_scallop_shell(col, shell_mat):
    """Build a true radially fluted scalloped seashell bowl with hinge wings & rolled rim."""
    bm = bmesh.new()
    radial_segs = 30
    ring_steps = 5
    ribs = 11

    rings = []
    # Center vertex at bottom interior of shell bowl
    center_v = bm.verts.new((0.0, 0.04, 0.008))

    for r_idx in range(1, ring_steps + 1):
        u = r_idx / ring_steps  # 0 -> 1 from hinge/center to scalloped rim
        ring = []
        for s in range(radial_segs):
            # Fan angle around full bowl, deeper scalloped ridges along front/sides (-Y = Three +Z)
            theta = (s / radial_segs) * math.pi * 2.0
            # Emphasize scallop fan ribs away from back hinge (+Y)
            fan_angle = math.atan2(math.cos(theta), -math.sin(theta))  # 0 at front (-Y), +-pi at back (+Y)
            front_mask = max(0.0, math.cos(fan_angle * 0.55))
            flute = math.cos(fan_angle * ribs) * 0.022 * (u ** 1.1) * (0.35 + 0.65 * front_mask)
            scallop_edge = math.cos(fan_angle * ribs) * 0.024 * (u ** 1.8) * front_mask

            rx = (0.315 * u + scallop_edge) * (1.0 + 0.05 * front_mask)
            ry = (0.305 * u + scallop_edge)

            x = math.cos(theta) * rx
            y = math.sin(theta) * ry

            # Bowl cup curvature: gentle rise to rim, dipped slightly in front for kitten paws!
            front_dip = 0.024 * (max(0.0, -math.sin(theta)) ** 2) * (u ** 1.5)
            back_lift = 0.056 * (max(0.0, math.sin(theta)) ** 1.6) * (u ** 1.4)
            z = 0.006 + (u ** 1.85) * 0.095 + back_lift - front_dip + flute
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    # Inner center fan
    for s in range(radial_segs):
        sn = (s + 1) % radial_segs
        bm.faces.new((center_v, rings[0][s], rings[0][sn]))

    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for s in range(radial_segs):
            sn = (s + 1) % radial_segs
            bm.faces.new((r0[s], r1[s], r1[sn], r0[sn]))

    shell = make_bmesh_obj("ScallopBowl", bm, collection=col, material=shell_mat)

    # Give the shell realistic porcelain thickness & softly rounded edges
    sol = shell.modifiers.new("ShellThickness", "SOLIDIFY")
    sol.thickness = 0.018
    sol.offset = -1.0
    sol.use_rim = True

    sub = shell.modifiers.new("SmoothShell", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    apply_modifiers_and_transforms(shell)
    set_smooth_shading(shell)
    return shell


def build_plush_cushion(col, cushion_mat, piping_mat):
    """Plump quilted seashell bed cushion nestled snugly inside the bowl."""
    parts = []
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1.0)
    for v in bm.verts:
        # Soft pillow tuft puckering around the edge
        ang = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        tuft = 1.0 + 0.04 * math.cos(ang * 8.0) * r
        dimple = -0.18 * math.exp(-(r * r) / 0.14) if v.co.z > 0 else 0.0
        v.co.x *= 0.210 * tuft
        v.co.y *= 0.192 * tuft
        v.co.z = (v.co.z * 0.054 + dimple * 0.054) + 0.056
    cushion = make_bmesh_obj("VelvetCushion", bm, collection=col, material=cushion_mat)
    parts.append(cushion)

    # Soft decorative pearl piping cord rimming the cushion cleanly above the shell interior
    bm_pipe = bmesh.new()
    maj_segs = 32
    min_segs = 8
    rings = []
    for i in range(maj_segs):
        theta = 2 * math.pi * i / maj_segs
        cx = math.cos(theta) * 0.208
        cy = math.sin(theta) * 0.190
        cz = 0.064 + 0.004 * math.cos(theta * 8.0)
        ring = []
        for j in range(min_segs):
            phi = 2 * math.pi * j / min_segs
            r_p = 0.011
            ring.append(
                bm_pipe.verts.new((
                    cx + math.cos(theta) * math.cos(phi) * r_p,
                    cy + math.sin(theta) * math.cos(phi) * r_p,
                    cz + math.sin(phi) * r_p,
                ))
            )
        rings.append(ring)
    for i in range(maj_segs):
        inext = (i + 1) % maj_segs
        for j in range(min_segs):
            jn = (j + 1) % min_segs
            bm_pipe.faces.new((rings[i][j], rings[inext][j], rings[inext][jn], rings[i][jn]))
    parts.append(make_bmesh_obj("CushionPiping", bm_pipe, collection=col, material=piping_mat))
    return parts


def build_shell_cradle():
    reset_scene()
    col = ensure_collection("ShellCradle")

    shell_mat = create_principled_material(
        "PearlescentShell",
        base_color=srgb(0.99, 0.88, 0.75),
        noise_color_dark=srgb(0.92, 0.68, 0.50),
        roughness=0.34,
        metallic=0.08,
        noise_scale=28.0,
        bump_strength=0.06,
        ao_distance=0.18,
        ao_strength=0.46,
    )
    cushion_mat = create_principled_material(
        "RoseVelvetCushion",
        base_color=srgb(0.99, 0.72, 0.78),
        noise_color_dark=srgb(0.91, 0.56, 0.65),
        roughness=0.84,
        noise_scale=54.0,
        bump_strength=0.08,
        ao_distance=0.12,
        ao_strength=0.38,
    )
    piping_mat = create_principled_material(
        "CreamPiping",
        base_color=srgb(0.99, 0.96, 0.88),
        noise_color_dark=srgb(0.92, 0.86, 0.76),
        roughness=0.68,
        noise_scale=36.0,
        bump_strength=0.04,
        ao_distance=0.08,
        ao_strength=0.30,
    )

    parts = [build_fluted_scallop_shell(col, shell_mat)]
    parts.extend(build_plush_cushion(col, cushion_mat, piping_mat))

    cradle = join_objects(parts, "ShellCradleStatic")
    bake_object_to_single_pbr_material(
        cradle,
        mat_name="ShellCradleBakedPBR",
        tex_size=512,
        bake_normal=True,
        bake_roughness=True,
        samples=16,
        margin=6,
    )

    save_blend_and_export_glb(
        blend_path="assets-src/blender/shell_cradle.blend",
        glb_path="public/models/souvenirs/shell_cradle.glb",
        required_objects=["ShellCradleStatic"],
        max_triangles=7500,
        max_materials=1,
        webp_quality=85,
    )


if __name__ == "__main__":
    build_shell_cradle()
